"""Private photo storage for Recall.

Tigris is the primary store and is S3-compatible. AWS S3 stays configured as:

* a read fallback for objects that have not been copied to Tigris yet;
* an upload fallback when Tigris is temporarily unavailable.

Only object keys are stored in the database and returned by the API. Credentials
live in backend/.env and are never logged. Error messages are reduced to a code
and HTTP status so a failed request cannot echo request details.

Set ``PHOTO_STORAGE_PROVIDER=s3`` in backend/.env to force the old AWS path.
"""

import os
import threading

import boto3
from botocore.config import Config

import db_config  # noqa: F401  loads backend/.env by absolute path

TIGRIS_VARIABLES = (
    "TIGRIS_ENDPOINT_URL",
    "TIGRIS_REGION",
    "TIGRIS_BUCKET_NAME",
    "TIGRIS_ACCESS_KEY_ID",
    "TIGRIS_SECRET_ACCESS_KEY",
)

AWS_VARIABLES = (
    "AWS_REGION",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_S3_BUCKET",
)

MAX_CACHED_KEYS = 5000

_lock = threading.Lock()
_tigris_client = None
_aws_client = None
_verified_keys = set()
_provenance = {}
_head_warning_shown = False


def _value(name):
    return (os.getenv(name) or "").strip()


def _missing(names):
    return [name for name in names if not _value(name)]


def tigris_configured():
    return not _missing(TIGRIS_VARIABLES)


def missing_tigris_settings():
    return _missing(TIGRIS_VARIABLES)


def aws_configured():
    return not _missing(AWS_VARIABLES)


def tigris_bucket():
    return _value("TIGRIS_BUCKET_NAME")


def aws_bucket():
    return _value("AWS_S3_BUCKET")


def _client_config():
    return Config(
        signature_version="s3v4",
        s3={"addressing_style": "virtual"},
        connect_timeout=5,
        read_timeout=25,
        retries={"max_attempts": 1},
    )


def get_tigris_client():
    global _tigris_client

    with _lock:
        if _tigris_client is None:
            missing = _missing(TIGRIS_VARIABLES)

            if missing:
                raise RuntimeError(
                    "Missing Tigris settings in backend/.env: "
                    + ", ".join(missing)
                )

            _tigris_client = boto3.client(
                "s3",
                endpoint_url=_value("TIGRIS_ENDPOINT_URL"),
                region_name=_value("TIGRIS_REGION"),
                aws_access_key_id=_value("TIGRIS_ACCESS_KEY_ID"),
                aws_secret_access_key=_value("TIGRIS_SECRET_ACCESS_KEY"),
                config=_client_config(),
            )

        return _tigris_client


def get_aws_client():
    """Return an AWS S3 client, or None when AWS is not configured."""
    global _aws_client

    with _lock:
        if _aws_client is None:
            if _missing(AWS_VARIABLES):
                return None

            _aws_client = boto3.client(
                "s3",
                region_name=_value("AWS_REGION"),
                config=Config(
                    signature_version="s3v4",
                    connect_timeout=5,
                    read_timeout=25,
                    retries={"max_attempts": 1},
                ),
            )

        return _aws_client


def describe_error(error):
    """Return a short, secret-free description of a boto error."""
    response = getattr(error, "response", None) or {}
    code = (response.get("Error") or {}).get("Code") or type(error).__name__
    status = (response.get("ResponseMetadata") or {}).get("HTTPStatusCode")

    return f"{code} (HTTP {status})" if status else str(code)


def presign_expiry_seconds():
    try:
        return int(_value("PRESIGNED_URL_EXPIRY_SECONDS") or "900")
    except ValueError:
        return 900


def _provider_setting():
    return (_value("PHOTO_STORAGE_PROVIDER") or "tigris").lower()


def get_upload_target():
    """Return (provider, client, bucket) for new uploads."""
    if _provider_setting() == "s3":
        client = get_aws_client()

        if client is not None:
            return "s3", client, aws_bucket()

        raise RuntimeError(
            "PHOTO_STORAGE_PROVIDER=s3 but the AWS_* settings are incomplete."
        )

    if tigris_configured():
        return "tigris", get_tigris_client(), tigris_bucket()

    # Tigris is the target, but never break uploads while it is unavailable.
    client = get_aws_client()

    if client is not None:
        return "s3", client, aws_bucket()

    raise RuntimeError(
        "No photo storage is configured. Add the TIGRIS_* settings to "
        "backend/.env."
    )


def _remember(key, provider):
    with _lock:
        if len(_provenance) < MAX_CACHED_KEYS:
            _provenance[key] = provider


def _forget(key):
    with _lock:
        _provenance.pop(key, None)
        _verified_keys.discard(key)


def put_object(key, body, content_type):
    """Upload bytes to the active provider. Returns the provider used."""
    provider, client, bucket = get_upload_target()

    try:
        client.put_object(
            Bucket=bucket,
            Key=key,
            Body=body,
            ContentType=content_type,
        )
    except Exception as error:
        if provider != "tigris":
            raise

        aws = get_aws_client()

        if aws is None:
            raise

        print(
            "TIGRIS UPLOAD FAILED, using AWS S3 fallback:",
            describe_error(error),
        )

        aws.put_object(
            Bucket=aws_bucket(),
            Key=key,
            Body=body,
            ContentType=content_type,
        )

        provider = "s3"

    _remember(key, provider)
    return provider


def _warn_head_failure(error):
    global _head_warning_shown

    if _head_warning_shown:
        return

    _head_warning_shown = True
    print("TIGRIS HEAD FAILED, using AWS S3 fallback:", describe_error(error))


def tigris_has_object(key):
    """Return True when the key exists in Tigris. Positive results are cached."""
    if not key or not tigris_configured():
        return False

    with _lock:
        if key in _verified_keys:
            return True

    try:
        get_tigris_client().head_object(
            Bucket=tigris_bucket(),
            Key=key,
        )
    except Exception as error:
        code = describe_error(error)

        if not code.startswith(("404", "NoSuchKey", "NotFound")):
            _warn_head_failure(error)

        return False

    with _lock:
        if len(_verified_keys) < MAX_CACHED_KEYS:
            _verified_keys.add(key)

    return True


def _presign(client, bucket, key):
    try:
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": bucket, "Key": key},
            ExpiresIn=presign_expiry_seconds(),
        )
    except Exception as error:
        print("PRESIGN PHOTO URL ERROR:", describe_error(error))
        return None


def _presign_tigris(key):
    if not tigris_configured():
        return None

    return _presign(get_tigris_client(), tigris_bucket(), key)


def _presign_aws(key):
    client = get_aws_client()

    if client is None:
        return None

    return _presign(client, aws_bucket(), key)


def presign_read(key):
    """Return a short-lived URL, preferring Tigris once the object is there."""
    if not key:
        return None

    if _provider_setting() == "s3":
        return _presign_aws(key) or _presign_tigris(key)

    if tigris_has_object(key):
        return _presign_tigris(key)

    return _presign_aws(key) or _presign_tigris(key)


def _delete_from(provider, key):
    try:
        if provider == "tigris":
            if not tigris_configured():
                return
            get_tigris_client().delete_object(
                Bucket=tigris_bucket(),
                Key=key,
            )
        else:
            client = get_aws_client()

            if client is None:
                return

            client.delete_object(Bucket=aws_bucket(), Key=key)
    except Exception as error:
        print("PHOTO DELETE ERROR:", describe_error(error))


def delete_objects(keys):
    """Delete objects for rows the app has removed.

    Pre-migration keys were copied to Tigris, so they are deleted there. Keys
    uploaded through the AWS fallback during this process are deleted from AWS.
    AWS objects for pre-existing photos are intentionally left untouched.
    """
    for key in keys or []:
        with _lock:
            provider = _provenance.get(key, "tigris")

        _delete_from(provider, key)
        _forget(key)


def cleanup_uploaded(keys):
    """Remove objects after a failed create. Tries both providers."""
    for key in keys or []:
        with _lock:
            provider = _provenance.get(key)

        if provider:
            _delete_from(provider, key)
        else:
            _delete_from("tigris", key)
            _delete_from("s3", key)

        _forget(key)
