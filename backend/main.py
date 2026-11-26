
import os
import uuid
from pathlib import Path
from datetime import date

import boto3
import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from botocore.exceptions import ClientError


# Load settings from backend/.env
load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="Recall API")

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


# Request data structure for the existing JSON endpoint
class MemoryCreate(BaseModel):
    title: str
    story: str | None = None
    memory_date: date
    location: str | None = None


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


# 3. Create a new memory using the existing JSON endpoint
@app.post("/memories")
def create_memory(memory: MemoryCreate):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO memories
                    (title, story, memory_date, location)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id, title, story, memory_date, location
                    """,
                    (
                        memory.title,
                        memory.story,
                        memory.memory_date,
                        memory.location,
                    ),
                )

                saved_memory = cursor.fetchone()

        return {
            "id": saved_memory[0],
            "title": saved_memory[1],
            "story": saved_memory[2],
            "memory_date": saved_memory[3],
            "location": saved_memory[4],
        }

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
    photos: list[UploadFile] = File(default=[]),
):
    if not title.strip():
        raise HTTPException(
            status_code=400,
            detail="Memory title cannot be empty."
        )

    if len(photos) > MAX_PHOTOS:
        raise HTTPException(
            status_code=400,
            detail=f"You can upload a maximum of {MAX_PHOTOS} photos."
        )

    # Validate file types before creating the memory
    for photo in photos:
        if photo.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported photo type: {photo.content_type}"
            )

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
                    (title, story, memory_date, location)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id, title, story, memory_date, location
                    """,
                    (
                        title.strip(),
                        story.strip() if story else None,
                        memory_date,
                        location.strip() if location else None,
                    ),
                )

                saved_memory = cursor.fetchone()
                memory_id = saved_memory[0]

                saved_photos = []

                # Upload each selected photo to S3
                for index, photo in enumerate(photos):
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
                    unique_name = f"{uuid.uuid4().hex}{extension}"
                    s3_key = f"memories/{memory_id}/{unique_name}"

                    s3.put_object(
                        Bucket=bucket,
                        Key=s3_key,
                        Body=image_bytes,
                        ContentType=photo.content_type,
                    )

                    uploaded_keys.append(s3_key)

                    # Save the S3 reference in PostgreSQL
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
                            index,
                        ),
                    )

                    saved_photo = cursor.fetchone()

                    saved_photos.append({
                        "id": saved_photo[0],
                        "s3_key": saved_photo[1],
                        "file_name": saved_photo[2],
                        "content_type": saved_photo[3],
                        "sort_order": saved_photo[4],
                    })

        return {
            "message": "Memory and photos saved successfully.",
            "memory": {
                "id": saved_memory[0],
                "title": saved_memory[1],
                "story": saved_memory[2],
                "memory_date": saved_memory[3],
                "location": saved_memory[4],
            },
            "photos": saved_photos,
        }

    except HTTPException:
        # Remove uploaded files if validation or another HTTP error occurs
        if uploaded_keys:
            try:
                s3 = get_s3_client()
                bucket = get_bucket_name()

                for key in uploaded_keys:
                    s3.delete_object(Bucket=bucket, Key=key)
            except Exception as cleanup_error:
                print("S3 CLEANUP ERROR:", repr(cleanup_error))

        raise

    except Exception as error:
        print("CREATE MEMORY WITH PHOTOS ERROR:", repr(error))

        # Remove uploaded files if the database operation fails
        if uploaded_keys:
            try:
                s3 = get_s3_client()
                bucket = get_bucket_name()

                for key in uploaded_keys:
                    s3.delete_object(Bucket=bucket, Key=key)
            except Exception as cleanup_error:
                print("S3 CLEANUP ERROR:", repr(cleanup_error))

        raise HTTPException(
            status_code=500,
            detail="Could not save memory and photos."
        )


# 5. Retrieve all memories
@app.get("/memories")
def get_memories():
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT id, title, story, memory_date, location
                    FROM memories
                    ORDER BY memory_date DESC, id DESC
                    """
                )

                memories = cursor.fetchall()

        return [
            {
                "id": row[0],
                "title": row[1],
                "story": row[2],
                "memory_date": row[3],
                "location": row[4],
            }
            for row in memories
        ]

    except Exception as error:
        print("GET MEMORIES ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve memories"
        )
