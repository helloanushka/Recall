
import hashlib
import hmac
import os
import secrets
import uuid
from pathlib import Path
from datetime import date

import boto3
import psycopg
from dotenv import load_dotenv
from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File,
    Form,
    Depends,
    Header,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from botocore.exceptions import ClientError


# Load settings from backend/.env
load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="Recall API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_PHOTOS = 5
MAX_PHOTO_SIZE = 10 * 1024 * 1024  # 10 MB per photo

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/heic": ".heic",
    "image/heif": ".heif",
}


# PostgreSQL connection
def get_connection():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
    )


# AWS S3 connection
def get_s3_client():
    region = os.getenv("AWS_REGION")

    if not region:
        raise RuntimeError("AWS_REGION is missing from backend/.env")

    if not os.getenv("AWS_ACCESS_KEY_ID"):
        raise RuntimeError("AWS_ACCESS_KEY_ID is missing from backend/.env")

    if not os.getenv("AWS_SECRET_ACCESS_KEY"):
        raise RuntimeError("AWS_SECRET_ACCESS_KEY is missing from backend/.env")

    if not os.getenv("AWS_S3_BUCKET"):
        raise RuntimeError("AWS_S3_BUCKET is missing from backend/.env")

    return boto3.client("s3", region_name=region)


def get_bucket_name():
    bucket = os.getenv("AWS_S3_BUCKET")

    if not bucket:
        raise RuntimeError("AWS_S3_BUCKET is missing from backend/.env")

    return bucket


# Authentication
SCRYPT_N = 2 ** 14
SCRYPT_R = 8
SCRYPT_P = 1


def hash_password(password):
    salt = secrets.token_bytes(16)

    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        dklen=64,
    )

    return (
        f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}"
        f"${salt.hex()}${digest.hex()}"
    )


def verify_password(password, stored):
    try:
        scheme, n, r, p, salt_hex, digest_hex = stored.split("$")

        if scheme != "scrypt":
            return False

        expected = bytes.fromhex(digest_hex)

        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=int(n),
            r=int(r),
            p=int(p),
            dklen=len(expected),
        )

        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_current_user(authorization: str | None = Header(default=None)):
    """Resolve the bearer token to a user. Raises 401 when invalid."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=401,
            detail="Please sign in.",
        )

    token = authorization[7:].strip()

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Please sign in.",
        )

    token_hash = hash_token(token)

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT u.id, u.email, u.name
                    FROM auth_sessions s
                    JOIN users u ON u.id = s.user_id
                    WHERE s.token_hash = %s
                    """,
                    (token_hash,),
                )

                row = cursor.fetchone()

    except Exception as error:
        print("AUTH LOOKUP ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not verify your session."
        )

    if row is None:
        raise HTTPException(
            status_code=401,
            detail="Your session has expired. Please sign in again."
        )

    return {
        "id": row[0],
        "email": row[1],
        "name": row[2],
        "token_hash": token_hash,
    }


def create_session(cursor, user_id):
    token = secrets.token_urlsafe(32)

    cursor.execute(
        """
        INSERT INTO auth_sessions (user_id, token_hash)
        VALUES (%s, %s)
        """,
        (user_id, hash_token(token)),
    )

    return token


def user_to_response(user_row):
    return {
        "id": user_row[0],
        "email": user_row[1],
        "name": user_row[2],
    }


# Presigned photo URLs
# Photos stay private in S3. The app receives short-lived signed URLs instead.
try:
    PRESIGNED_URL_EXPIRY_SECONDS = int(
        os.getenv("PRESIGNED_URL_EXPIRY_SECONDS", "900")
    )
except ValueError:
    PRESIGNED_URL_EXPIRY_SECONDS = 900


def presign_photo_url(s3_client, bucket, s3_key):
    """Return a short-lived URL for a private photo, or None if signing fails."""
    if s3_client is None or not bucket or not s3_key:
        return None

    try:
        return s3_client.generate_presigned_url(
            "get_object",
            Params={"Bucket": bucket, "Key": s3_key},
            ExpiresIn=PRESIGNED_URL_EXPIRY_SECONDS,
        )
    except Exception as error:
        print("PRESIGN PHOTO URL ERROR:", repr(error))
        return None


def photo_to_response(
    photo_id,
    s3_key,
    file_name,
    content_type,
    sort_order,
    s3_client,
    bucket,
):
    """Build the public photo shape. The raw S3 key is never sent to clients."""
    return {
        "id": photo_id,
        "url": presign_photo_url(s3_client, bucket, s3_key),
        "file_name": file_name,
        "content_type": content_type,
        "sort_order": sort_order,
    }


def get_signing_context():
    """Return (s3_client, bucket) or (None, None) without breaking the request."""
    try:
        return get_s3_client(), get_bucket_name()
    except Exception as error:
        print("S3 CLIENT ERROR (photo URLs will be null):", repr(error))
        return None, None


def prune_unused_labels(cursor, user_id):
    """Delete people and tags that no memory references any more."""
    cursor.execute(
        """
        DELETE FROM people p
        WHERE p.user_id = %s
          AND NOT EXISTS (
              SELECT 1 FROM memory_people mp WHERE mp.person_id = p.id
          )
        """,
        (user_id,),
    )
    cursor.execute(
        """
        DELETE FROM tags t
        WHERE t.user_id = %s
          AND NOT EXISTS (
              SELECT 1 FROM memory_tags mt WHERE mt.tag_id = t.id
          )
        """,
        (user_id,),
    )


def fetch_memory_row(cursor, memory_id, user_id):
    cursor.execute(
        """
        SELECT id, title, story, memory_date, location, is_saved
        FROM memories
        WHERE id = %s AND user_id = %s
        """,
        (memory_id, user_id),
    )

    return cursor.fetchone()


def fetch_photo_rows(cursor, memory_id):
    cursor.execute(
        """
        SELECT id, s3_key, file_name, content_type, sort_order
        FROM memory_photos
        WHERE memory_id = %s
        ORDER BY sort_order ASC, id ASC
        """,
        (memory_id,),
    )

    return cursor.fetchall()


def labels_to_response(people, feelings, tags):
    return {
        "people": [{"id": row[0], "name": row[1]} for row in people],
        "feelings": [{"id": row[0], "name": row[1]} for row in feelings],
        "tags": [{"id": row[0], "name": row[1]} for row in tags],
    }


def build_memory_response(
    memory_row,
    photo_rows,
    people=None,
    feelings=None,
    tags=None,
):
    s3, bucket = get_signing_context()

    return {
        "id": memory_row[0],
        "title": memory_row[1],
        "story": memory_row[2],
        "memory_date": memory_row[3],
        "location": memory_row[4],
        "is_saved": memory_row[5],
        "photos": [
            photo_to_response(
                row[0],
                row[1],
                row[2],
                row[3],
                row[4],
                s3,
                bucket,
            )
            for row in photo_rows
        ],
        **labels_to_response(people or [], feelings or [], tags or []),
    }


def validate_photo(photo):
    if photo.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported photo type: {photo.content_type}"
        )


def store_photo(s3, bucket, memory_id, photo, sort_order, cursor, uploaded_keys):
    """Upload one photo to S3 and record it. Raises HTTPException on bad input."""
    image_bytes = photo.file.read(MAX_PHOTO_SIZE + 1)

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="One of the selected photos is empty."
        )

    if len(image_bytes) > MAX_PHOTO_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Each photo must be 10 MB or smaller."
        )

    extension = ALLOWED_IMAGE_TYPES[photo.content_type]
    s3_key = f"memories/{memory_id}/{uuid.uuid4().hex}{extension}"

    s3.put_object(
        Bucket=bucket,
        Key=s3_key,
        Body=image_bytes,
        ContentType=photo.content_type,
    )

    # Record the key before the insert so cleanup can remove it if the insert fails.
    uploaded_keys.append(s3_key)

    cursor.execute(
        """
        INSERT INTO memory_photos
        (memory_id, s3_key, file_name, content_type, sort_order)
        VALUES (%s, %s, %s, %s, %s)
        RETURNING id, s3_key, file_name, content_type, sort_order
        """,
        (
            memory_id,
            s3_key,
            photo.filename,
            photo.content_type,
            sort_order,
        ),
    )

    return cursor.fetchone()


def delete_uploaded_keys(keys):
    """Best-effort S3 cleanup. Never raises."""
    if not keys:
        return

    try:
        s3 = get_s3_client()
        bucket = get_bucket_name()

        for key in keys:
            try:
                s3.delete_object(Bucket=bucket, Key=key)
            except Exception as error:
                print("S3 DELETE ERROR:", repr(error))
    except Exception as error:
        print("S3 CLIENT ERROR (cleanup skipped):", repr(error))


def clean_names(values):
    """Trim, drop blanks and remove case-insensitive duplicates, keeping order."""
    cleaned = []
    seen = set()

    for value in values or []:
        name = (value or "").strip()

        if not name:
            continue

        key = name.lower()

        if key in seen:
            continue

        seen.add(key)
        cleaned.append(name)

    return cleaned


def get_or_create_person(cursor, name, user_id):
    cursor.execute(
        """
        INSERT INTO people (name, user_id)
        VALUES (%s, %s)
        ON CONFLICT DO NOTHING
        """,
        (name, user_id),
    )
    cursor.execute(
        """
        SELECT id FROM people
        WHERE user_id = %s AND lower(name) = lower(%s)
        """,
        (user_id, name),
    )

    return cursor.fetchone()[0]


def get_or_create_tag(cursor, name, kind, user_id):
    cursor.execute(
        """
        INSERT INTO tags (name, kind, user_id)
        VALUES (%s, %s, %s)
        ON CONFLICT DO NOTHING
        """,
        (name, kind, user_id),
    )
    cursor.execute(
        """
        SELECT id FROM tags
        WHERE user_id = %s AND kind = %s AND lower(name) = lower(%s)
        """,
        (user_id, kind, name),
    )

    return cursor.fetchone()[0]


def replace_memory_people(cursor, memory_id, names, user_id):
    cursor.execute(
        "DELETE FROM memory_people WHERE memory_id = %s",
        (memory_id,),
    )

    for name in clean_names(names):
        person_id = get_or_create_person(cursor, name, user_id)

        cursor.execute(
            """
            INSERT INTO memory_people (memory_id, person_id)
            VALUES (%s, %s)
            ON CONFLICT DO NOTHING
            """,
            (memory_id, person_id),
        )


def replace_memory_tags(cursor, memory_id, names, kind, user_id):
    cursor.execute(
        """
        DELETE FROM memory_tags
        WHERE memory_id = %s
          AND tag_id IN (
              SELECT id FROM tags WHERE kind = %s AND user_id = %s
          )
        """,
        (memory_id, kind, user_id),
    )

    for name in clean_names(names):
        tag_id = get_or_create_tag(cursor, name, kind, user_id)

        cursor.execute(
            """
            INSERT INTO memory_tags (memory_id, tag_id)
            VALUES (%s, %s)
            ON CONFLICT DO NOTHING
            """,
            (memory_id, tag_id),
        )


def fetch_memory_people(cursor, memory_id):
    cursor.execute(
        """
        SELECT p.id, p.name
        FROM memory_people mp
        JOIN people p ON p.id = mp.person_id
        WHERE mp.memory_id = %s
        ORDER BY lower(p.name)
        """,
        (memory_id,),
    )

    return cursor.fetchall()


def fetch_memory_tags(cursor, memory_id, kind):
    cursor.execute(
        """
        SELECT t.id, t.name
        FROM memory_tags mt
        JOIN tags t ON t.id = mt.tag_id
        WHERE mt.memory_id = %s AND t.kind = %s
        ORDER BY lower(t.name)
        """,
        (memory_id, kind),
    )

    return cursor.fetchall()


def fetch_labels(cursor, memory_id):
    return (
        fetch_memory_people(cursor, memory_id),
        fetch_memory_tags(cursor, memory_id, "feeling"),
        fetch_memory_tags(cursor, memory_id, "tag"),
    )


def fetch_people_by_memory(cursor, memory_ids):
    if not memory_ids:
        return {}

    cursor.execute(
        """
        SELECT mp.memory_id, p.id, p.name
        FROM memory_people mp
        JOIN people p ON p.id = mp.person_id
        WHERE mp.memory_id = ANY(%s)
        ORDER BY lower(p.name)
        """,
        (memory_ids,),
    )

    grouped = {}

    for memory_id, person_id, name in cursor.fetchall():
        grouped.setdefault(memory_id, []).append(
            {"id": person_id, "name": name}
        )

    return grouped


def fetch_tags_by_memory(cursor, memory_ids):
    if not memory_ids:
        return {}

    cursor.execute(
        """
        SELECT mt.memory_id, t.id, t.name, t.kind
        FROM memory_tags mt
        JOIN tags t ON t.id = mt.tag_id
        WHERE mt.memory_id = ANY(%s)
        ORDER BY lower(t.name)
        """,
        (memory_ids,),
    )

    grouped = {}

    for memory_id, tag_id, name, kind in cursor.fetchall():
        bucket = grouped.setdefault(
            memory_id, {"feelings": [], "tags": []}
        )
        key = "feelings" if kind == "feeling" else "tags"
        bucket[key].append({"id": tag_id, "name": name})

    return grouped


# Request data structure for the existing JSON endpoint
class MemoryCreate(BaseModel):
    title: str
    story: str | None = None
    memory_date: date
    location: str | None = None
    people: list[str] = Field(default_factory=list)
    feelings: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)


class MemoryUpdate(BaseModel):
    title: str | None = None
    story: str | None = None
    memory_date: date | None = None
    location: str | None = None
    is_saved: bool | None = None
    people: list[str] | None = None
    feelings: list[str] | None = None
    tags: list[str] | None = None


class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str | None = None


class LoginRequest(BaseModel):
    email: str
    password: str


# 1. Basic API health check
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "project": "Recall"
    }


# 2. Database health check
@app.get("/db-health")
def database_health_check():
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                result = cursor.fetchone()

        return {
            "status": "healthy",
            "database": "connected",
            "test_query": result[0]
        }

    except Exception as error:
        print("DATABASE ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Database connection failed"
        )


# 2b. Authentication
def normalize_email(value):
    return (value or "").strip().lower()


def validate_credentials(email, password):
    if not email or "@" not in email or len(email) > 254:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid email address."
        )

    if len(password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 8 characters."
        )


@app.post("/auth/register")
def register(payload: RegisterRequest):
    email = normalize_email(payload.email)
    validate_credentials(email, payload.password)

    name = (payload.name or "").strip() or None

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT id FROM users WHERE lower(email) = %s",
                    (email,),
                )

                if cursor.fetchone() is not None:
                    raise HTTPException(
                        status_code=409,
                        detail="An account with this email already exists."
                    )

                cursor.execute(
                    """
                    INSERT INTO users (email, name, password_hash)
                    VALUES (%s, %s, %s)
                    RETURNING id, email, name
                    """,
                    (email, name, hash_password(payload.password)),
                )

                user = cursor.fetchone()

                cursor.execute(
                    "UPDATE memories SET user_id = %s WHERE user_id IS NULL",
                    (user[0],),
                )
                cursor.execute(
                    "UPDATE people SET user_id = %s WHERE user_id IS NULL",
                    (user[0],),
                )
                cursor.execute(
                    "UPDATE tags SET user_id = %s WHERE user_id IS NULL",
                    (user[0],),
                )

                token = create_session(cursor, user[0])

        return {
            "token": token,
            "user": user_to_response(user),
        }

    except HTTPException:
        raise

    except Exception as error:
        if getattr(error, "sqlstate", None) == "23505":
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists."
            )

        print("REGISTER ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not create your account."
        )


@app.post("/auth/login")
def login(payload: LoginRequest):
    email = normalize_email(payload.email)

    if not email or not payload.password:
        raise HTTPException(
            status_code=400,
            detail="Enter your email and password."
        )

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT id, email, name, password_hash
                    FROM users
                    WHERE lower(email) = %s
                    """,
                    (email,),
                )

                row = cursor.fetchone()

                if row is None or not verify_password(
                    payload.password, row[3]
                ):
                    raise HTTPException(
                        status_code=401,
                        detail="Email or password is incorrect."
                    )

                token = create_session(cursor, row[0])

        return {
            "token": token,
            "user": user_to_response(row),
        }

    except HTTPException:
        raise

    except Exception as error:
        print("LOGIN ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not sign you in."
        )


@app.get("/auth/me")
def auth_me(current_user: dict = Depends(get_current_user)):
    return {
        "id": current_user["id"],
        "email": current_user["email"],
        "name": current_user["name"],
    }


@app.post("/auth/logout")
def auth_logout(current_user: dict = Depends(get_current_user)):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    "DELETE FROM auth_sessions WHERE token_hash = %s",
                    (current_user["token_hash"],),
                )

        return {"message": "Signed out."}

    except Exception as error:
        print("LOGOUT ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not sign you out."
        )


# 3. Create a new memory using the existing JSON endpoint
@app.post("/memories")
def create_memory(
    memory: MemoryCreate,
    current_user: dict = Depends(get_current_user),
):
    if not memory.title.strip():
        raise HTTPException(
            status_code=400,
            detail="Memory title cannot be empty."
        )

    user_id = current_user["id"]

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO memories
                    (title, story, memory_date, location, user_id)
                    VALUES (%s, %s, %s, %s, %s)
                    RETURNING id, title, story, memory_date, location, is_saved
                    """,
                    (
                        memory.title.strip(),
                        memory.story.strip() if memory.story else None,
                        memory.memory_date,
                        memory.location.strip() if memory.location else None,
                        user_id,
                    ),
                )

                saved_memory = cursor.fetchone()
                memory_id = saved_memory[0]

                replace_memory_people(
                    cursor, memory_id, memory.people, user_id
                )
                replace_memory_tags(
                    cursor, memory_id, memory.feelings, "feeling", user_id
                )
                replace_memory_tags(
                    cursor, memory_id, memory.tags, "tag", user_id
                )

                people, feelings, tags = fetch_labels(cursor, memory_id)

        return build_memory_response(
            saved_memory,
            [],
            people,
            feelings,
            tags,
        )

    except HTTPException:
        raise

    except Exception as error:
        print("CREATE MEMORY ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not save memory"
        )


# 4. Create a memory and upload its photos to private S3
@app.post("/memories/with-photos")
def create_memory_with_photos(
    title: str = Form(...),
    story: str | None = Form(default=None),
    memory_date: date = Form(...),
    location: str | None = Form(default=None),
    people: list[str] = Form(default=[]),
    feelings: list[str] = Form(default=[]),
    tags: list[str] = Form(default=[]),
    photos: list[UploadFile] = File(default=[]),
    current_user: dict = Depends(get_current_user),
):
    if not title.strip():
        raise HTTPException(
            status_code=400,
            detail="Memory title cannot be empty."
        )

    user_id = current_user["id"]

    if len(photos) > MAX_PHOTOS:
        raise HTTPException(
            status_code=400,
            detail=f"You can upload a maximum of {MAX_PHOTOS} photos."
        )

    # Validate file types before creating the memory
    for photo in photos:
        validate_photo(photo)

    uploaded_keys = []
    memory_id = None

    try:
        s3 = get_s3_client()
        bucket = get_bucket_name()

        with get_connection() as connection:
            with connection.cursor() as cursor:

                # Save the memory first
                cursor.execute(
                    """
                    INSERT INTO memories
                    (title, story, memory_date, location, user_id)
                    VALUES (%s, %s, %s, %s, %s)
                    RETURNING id, title, story, memory_date, location, is_saved
                    """,
                    (
                        title.strip(),
                        story.strip() if story else None,
                        memory_date,
                        location.strip() if location else None,
                        user_id,
                    ),
                )

                saved_memory = cursor.fetchone()
                memory_id = saved_memory[0]

                replace_memory_people(cursor, memory_id, people, user_id)
                replace_memory_tags(
                    cursor, memory_id, feelings, "feeling", user_id
                )
                replace_memory_tags(
                    cursor, memory_id, tags, "tag", user_id
                )

                saved_photos = []

                # Upload each selected photo to S3
                for index, photo in enumerate(photos):
                    saved_photo = store_photo(
                        s3,
                        bucket,
                        memory_id,
                        photo,
                        index,
                        cursor,
                        uploaded_keys,
                    )

                    saved_photos.append(
                        photo_to_response(
                            saved_photo[0],
                            saved_photo[1],
                            saved_photo[2],
                            saved_photo[3],
                            saved_photo[4],
                            s3,
                            bucket,
                        )
                    )

                people_rows, feeling_rows, tag_rows = fetch_labels(
                    cursor, memory_id
                )

        return {
            "message": "Memory and photos saved successfully.",
            "memory": {
                "id": saved_memory[0],
                "title": saved_memory[1],
                "story": saved_memory[2],
                "memory_date": saved_memory[3],
                "location": saved_memory[4],
                "is_saved": saved_memory[5],
                **labels_to_response(
                    people_rows, feeling_rows, tag_rows
                ),
            },
            "photos": saved_photos,
        }

    except HTTPException:
        # Remove uploaded files if validation or another HTTP error occurs
        delete_uploaded_keys(uploaded_keys)
        raise

    except Exception as error:
        print("CREATE MEMORY WITH PHOTOS ERROR:", repr(error))

        # Remove uploaded files if the database operation fails
        delete_uploaded_keys(uploaded_keys)

        raise HTTPException(
            status_code=500,
            detail="Could not save memory and photos."
        )


# 5. Retrieve memories, optionally filtered by text, person or saved state
def build_memories_filter(q, person_id, saved, user_id):
    clauses = ["m.user_id = %s"]
    params = [user_id]

    if saved is not None:
        clauses.append("m.is_saved = %s")
        params.append(saved)

    if person_id is not None:
        clauses.append(
            """
            EXISTS (
                SELECT 1 FROM memory_people mpe
                JOIN people pe ON pe.id = mpe.person_id
                WHERE mpe.memory_id = m.id
                  AND mpe.person_id = %s
                  AND pe.user_id = %s
            )
            """
        )
        params.extend([person_id, user_id])

    if q and q.strip():
        term = (
            "%"
            + q.strip()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
            + "%"
        )

        clauses.append(
            """
            (
                m.title ILIKE %s
                OR COALESCE(m.story, '') ILIKE %s
                OR COALESCE(m.location, '') ILIKE %s
                OR EXISTS (
                    SELECT 1 FROM memory_people mpq
                    JOIN people pq ON pq.id = mpq.person_id
                    WHERE mpq.memory_id = m.id
                      AND pq.name ILIKE %s
                      AND pq.user_id = %s
                )
                OR EXISTS (
                    SELECT 1 FROM memory_tags mtq
                    JOIN tags tq ON tq.id = mtq.tag_id
                    WHERE mtq.memory_id = m.id
                      AND tq.name ILIKE %s
                      AND tq.user_id = %s
                )
            )
            """
        )
        params.extend([term, term, term, term, user_id, term, user_id])

    where_sql = ""
    if clauses:
        where_sql = "WHERE " + " AND ".join(clauses)

    return where_sql, params


@app.get("/memories")
def get_memories(
    q: str | None = None,
    person_id: int | None = None,
    saved: bool | None = None,
    current_user: dict = Depends(get_current_user),
):
    try:
        where_sql, params = build_memories_filter(
            q, person_id, saved, current_user["id"]
        )

        with get_connection() as connection:
            with connection.cursor() as cursor:
                # One query for every memory and its photos (avoids N+1).
                cursor.execute(
                    f"""
                    SELECT
                        m.id,
                        m.title,
                        m.story,
                        m.memory_date,
                        m.location,
                        m.is_saved,
                        p.id,
                        p.s3_key,
                        p.file_name,
                        p.content_type,
                        p.sort_order
                    FROM memories m
                    LEFT JOIN memory_photos p ON p.memory_id = m.id
                    {where_sql}
                    ORDER BY
                        m.memory_date DESC,
                        m.id DESC,
                        p.sort_order ASC,
                        p.id ASC
                    """,
                    params,
                )

                rows = cursor.fetchall()

                memory_ids = []

                for row in rows:
                    if row[0] not in memory_ids:
                        memory_ids.append(row[0])

                people_by_memory = fetch_people_by_memory(cursor, memory_ids)
                tags_by_memory = fetch_tags_by_memory(cursor, memory_ids)

        s3, bucket = get_signing_context()

        memories = {}
        memory_order = []

        for row in rows:
            memory_id = row[0]

            if memory_id not in memories:
                labels = tags_by_memory.get(memory_id, {})

                memories[memory_id] = {
                    "id": memory_id,
                    "title": row[1],
                    "story": row[2],
                    "memory_date": row[3],
                    "location": row[4],
                    "is_saved": row[5],
                    "photos": [],
                    "people": people_by_memory.get(memory_id, []),
                    "feelings": labels.get("feelings", []),
                    "tags": labels.get("tags", []),
                }
                memory_order.append(memory_id)

            # LEFT JOIN means row[6] is None when a memory has no photos.
            if row[6] is not None:
                memories[memory_id]["photos"].append(
                    photo_to_response(
                        row[6],
                        row[7],
                        row[8],
                        row[9],
                        row[10],
                        s3,
                        bucket,
                    )
                )

        return [memories[memory_id] for memory_id in memory_order]

    except Exception as error:
        print("GET MEMORIES ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve memories"
        )


# 5b. People in your story, with memory counts and a cover photo
@app.get("/people")
def get_people(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT p.id, p.name, COUNT(DISTINCT mp.memory_id)
                    FROM people p
                    JOIN memory_people mp ON mp.person_id = p.id
                    JOIN memories m ON m.id = mp.memory_id
                    WHERE p.user_id = %s AND m.user_id = %s
                    GROUP BY p.id, p.name
                    ORDER BY lower(p.name)
                    """,
                    (user_id, user_id),
                )

                rows = cursor.fetchall()

                cursor.execute(
                    """
                    SELECT DISTINCT ON (mp.person_id)
                        mp.person_id,
                        ph.s3_key
                    FROM memory_people mp
                    JOIN memories m ON m.id = mp.memory_id
                    JOIN people p ON p.id = mp.person_id
                    JOIN memory_photos ph ON ph.memory_id = m.id
                    WHERE m.user_id = %s AND p.user_id = %s
                    ORDER BY
                        mp.person_id,
                        m.memory_date DESC,
                        m.id DESC,
                        ph.sort_order ASC,
                        ph.id ASC
                    """,
                    (user_id, user_id),
                )

                covers = {row[0]: row[1] for row in cursor.fetchall()}

        s3, bucket = get_signing_context()

        return [
            {
                "id": row[0],
                "name": row[1],
                "memory_count": row[2],
                "cover_url": presign_photo_url(
                    s3, bucket, covers.get(row[0])
                ),
            }
            for row in rows
        ]

    except Exception as error:
        print("GET PEOPLE ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve people"
        )


# 6. Retrieve a single memory with its photos
@app.get("/memories/{memory_id}")
def get_memory(
    memory_id: int,
    current_user: dict = Depends(get_current_user),
):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                memory = fetch_memory_row(
                    cursor, memory_id, current_user["id"]
                )

                if memory is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Memory not found"
                    )

                photos = fetch_photo_rows(cursor, memory_id)
                people, feelings, tags = fetch_labels(cursor, memory_id)

        return build_memory_response(
            memory,
            photos,
            people,
            feelings,
            tags,
        )

    except HTTPException:
        raise

    except Exception as error:
        print("GET MEMORY ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve memory"
        )


# 7. Update a memory's text fields
ALLOWED_UPDATE_FIELDS = {
    "title",
    "story",
    "memory_date",
    "location",
    "is_saved",
}


@app.patch("/memories/{memory_id}")
def update_memory(
    memory_id: int,
    updates: MemoryUpdate,
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["id"]
    provided = updates.model_dump(exclude_unset=True)

    fields = {
        name: value
        for name, value in provided.items()
        if name in ALLOWED_UPDATE_FIELDS
    }

    label_updates = {
        name: provided[name]
        for name in ("people", "feelings", "tags")
        if name in provided
    }

    if not fields and not label_updates:
        raise HTTPException(
            status_code=400,
            detail="No changes were provided."
        )

    if "title" in fields:
        if fields["title"] is None or not fields["title"].strip():
            raise HTTPException(
                status_code=400,
                detail="Memory title cannot be empty."
            )
        fields["title"] = fields["title"].strip()

    if "memory_date" in fields and fields["memory_date"] is None:
        raise HTTPException(
            status_code=400,
            detail="Memory date cannot be empty."
        )

    if "is_saved" in fields and fields["is_saved"] is None:
        raise HTTPException(
            status_code=400,
            detail="Saved state must be true or false."
        )

    if fields.get("story") is not None:
        fields["story"] = fields["story"].strip() or None

    if fields.get("location") is not None:
        fields["location"] = fields["location"].strip() or None

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                if fields:
                    assignments = ", ".join(
                        f"{name} = %s" for name in fields
                    )
                    values = list(fields.values())

                    cursor.execute(
                        f"""
                        UPDATE memories
                        SET {assignments}, updated_at = CURRENT_TIMESTAMP
                        WHERE id = %s AND user_id = %s
                        """,
                        (*values, memory_id, user_id),
                    )

                memory = fetch_memory_row(cursor, memory_id, user_id)

                if memory is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Memory not found"
                    )

                if "people" in label_updates:
                    replace_memory_people(
                        cursor,
                        memory_id,
                        label_updates["people"],
                        user_id,
                    )

                if "feelings" in label_updates:
                    replace_memory_tags(
                        cursor,
                        memory_id,
                        label_updates["feelings"],
                        "feeling",
                        user_id,
                    )

                if "tags" in label_updates:
                    replace_memory_tags(
                        cursor,
                        memory_id,
                        label_updates["tags"],
                        "tag",
                        user_id,
                    )

                if label_updates:
                    prune_unused_labels(cursor, user_id)

                photos = fetch_photo_rows(cursor, memory_id)
                people, feelings, tags = fetch_labels(cursor, memory_id)

        return build_memory_response(
            memory,
            photos,
            people,
            feelings,
            tags,
        )

    except HTTPException:
        raise

    except Exception as error:
        print("UPDATE MEMORY ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not update memory"
        )


# 8. Add photos to an existing memory
@app.post("/memories/{memory_id}/photos")
def add_memory_photos(
    memory_id: int,
    photos: list[UploadFile] = File(default=[]),
    current_user: dict = Depends(get_current_user),
):
    if not photos:
        raise HTTPException(
            status_code=400,
            detail="Choose at least one photo to add."
        )

    if len(photos) > MAX_PHOTOS:
        raise HTTPException(
            status_code=400,
            detail=f"You can upload a maximum of {MAX_PHOTOS} photos at once."
        )

    for photo in photos:
        validate_photo(photo)

    uploaded_keys = []

    try:
        s3 = get_s3_client()
        bucket = get_bucket_name()

        with get_connection() as connection:
            with connection.cursor() as cursor:
                memory = fetch_memory_row(cursor, memory_id, current_user["id"])

                if memory is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Memory not found"
                    )

                cursor.execute(
                    "SELECT COUNT(*) FROM memory_photos WHERE memory_id = %s",
                    (memory_id,),
                )
                existing_count = cursor.fetchone()[0]

                if existing_count + len(photos) > MAX_PHOTOS:
                    raise HTTPException(
                        status_code=400,
                        detail=(
                            f"This memory already has {existing_count} photo(s). "
                            f"A memory can hold up to {MAX_PHOTOS}."
                        )
                    )

                cursor.execute(
                    """
                    SELECT COALESCE(MAX(sort_order), -1)
                    FROM memory_photos
                    WHERE memory_id = %s
                    """,
                    (memory_id,),
                )
                next_sort_order = cursor.fetchone()[0] + 1

                for offset, photo in enumerate(photos):
                    store_photo(
                        s3,
                        bucket,
                        memory_id,
                        photo,
                        next_sort_order + offset,
                        cursor,
                        uploaded_keys,
                    )

                photos_after = fetch_photo_rows(cursor, memory_id)
                people, feelings, tags = fetch_labels(cursor, memory_id)

        return build_memory_response(
            memory,
            photos_after,
            people,
            feelings,
            tags,
        )

    except HTTPException:
        delete_uploaded_keys(uploaded_keys)
        raise

    except Exception as error:
        print("ADD MEMORY PHOTOS ERROR:", repr(error))
        delete_uploaded_keys(uploaded_keys)
        raise HTTPException(
            status_code=500,
            detail="Could not add photos to this memory."
        )


# 9. Remove one photo from a memory
@app.delete("/memories/{memory_id}/photos/{photo_id}")
def delete_memory_photo(
    memory_id: int,
    photo_id: int,
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["id"]

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                memory = fetch_memory_row(cursor, memory_id, user_id)

                if memory is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Memory not found"
                    )

                cursor.execute(
                    """
                    SELECT s3_key
                    FROM memory_photos
                    WHERE id = %s AND memory_id = %s
                    """,
                    (photo_id, memory_id),
                )

                photo = cursor.fetchone()

                if photo is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Photo not found on this memory"
                    )

                s3_key = photo[0]

                cursor.execute(
                    "DELETE FROM memory_photos WHERE id = %s",
                    (photo_id,),
                )

                memory = fetch_memory_row(cursor, memory_id, user_id)
                photos = fetch_photo_rows(cursor, memory_id)
                people, feelings, tags = fetch_labels(cursor, memory_id)

        # The database is committed; remove the object afterwards.
        delete_uploaded_keys([s3_key])

        return build_memory_response(
            memory,
            photos,
            people,
            feelings,
            tags,
        )

    except HTTPException:
        raise

    except Exception as error:
        print("DELETE MEMORY PHOTO ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not remove this photo"
        )


# 10. Delete a memory and its photos
@app.delete("/memories/{memory_id}")
def delete_memory(
    memory_id: int,
    current_user: dict = Depends(get_current_user),
):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                memory = fetch_memory_row(
                    cursor, memory_id, current_user["id"]
                )

                if memory is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Memory not found"
                    )

                cursor.execute(
                    "SELECT s3_key FROM memory_photos WHERE memory_id = %s",
                    (memory_id,),
                )
                s3_keys = [row[0] for row in cursor.fetchall()]

                # ON DELETE CASCADE removes the memory_photos rows.
                cursor.execute(
                    "DELETE FROM memories WHERE id = %s AND user_id = %s",
                    (memory_id, current_user["id"]),
                )

                prune_unused_labels(cursor, current_user["id"])

        # The database is committed; remove the objects afterwards.
        delete_uploaded_keys(s3_keys)

        return {
            "message": "Memory deleted.",
            "deleted_photos": len(s3_keys),
        }

    except HTTPException:
        raise

    except Exception as error:
        print("DELETE MEMORY ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not delete this memory"
        )
