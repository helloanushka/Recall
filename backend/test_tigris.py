"""Safe, non-destructive Tigris connectivity test.

Exercises the same storage helpers the API uses: upload, HEAD, presigned GET,
download and delete. Prints only status information. Object URLs, credentials
and object contents are never printed.

Usage (from the backend folder, with the virtualenv active):

    python test_tigris.py
"""

import urllib.error
import urllib.request
import uuid

import storage


def http_get(url, timeout=25):
    """GET a presigned URL. Returns (status, body, error_name)."""
    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            return response.status, response.read(), None
    except urllib.error.HTTPError as error:
        return error.code, b"", type(error).__name__
    except Exception as error:
        return None, b"", type(error).__name__


def main():
    missing = storage.missing_tigris_settings()

    if missing:
        print("MISSING Tigris settings in backend/.env:", ", ".join(missing))
        print("Add the names above to backend/.env. Values stay secret.")
        return 1

    bucket = storage.tigris_bucket()
    key = f"_healthcheck/{uuid.uuid4().hex}.txt"
    payload = b"recall tigris health check"
    failures = []

    print("endpoint:", storage._value("TIGRIS_ENDPOINT_URL"))
    print("region:", storage._value("TIGRIS_REGION"))
    print("bucket:", bucket)
    print()

    client = storage.get_tigris_client()

    try:
        response = client.list_objects_v2(Bucket=bucket, MaxKeys=1)
        print("bucket list: OK | objects on first page:",
              response.get("KeyCount", 0))
    except Exception as error:
        print("bucket list: FAILED |", storage.describe_error(error))
        failures.append("bucket list")

    try:
        provider = storage.put_object(key, payload, "text/plain")
        print("upload: OK | provider:", provider, "| bytes:", len(payload))

        if provider != "tigris":
            print("upload: WARNING - fell back to AWS, so Tigris is not usable")
            failures.append("upload used fallback")
    except Exception as error:
        print("upload: FAILED |", storage.describe_error(error))
        failures.append("upload")

    try:
        head = client.head_object(Bucket=bucket, Key=key)
        print("head: OK | bytes:", head["ContentLength"],
              "| content-type:", head.get("ContentType"))
    except Exception as error:
        print("head: FAILED |", storage.describe_error(error))
        failures.append("head")

    try:
        body = client.get_object(Bucket=bucket, Key=key)["Body"].read()
        matches = body == payload
        print("download via boto3:", "OK" if matches else "MISMATCH",
              "| bytes:", len(body))

        if not matches:
            failures.append("download mismatch")
    except Exception as error:
        print("download via boto3: FAILED |", storage.describe_error(error))
        failures.append("download")

    url = storage.presign_read(key)
    host = None

    if url:
        from urllib.parse import urlsplit
        host = urlsplit(url).hostname

    status, body, error_name = http_get(url) if url else (None, b"", "no URL")
    print("presigned GET:", f"HTTP {status}" if status else f"FAILED ({error_name})",
          "| host:", host,
          "| bytes:", len(body),
          "| content matches:", body == payload if status == 200 else "n/a")

    if status != 200 or body != payload:
        failures.append("presigned GET")

    try:
        storage.delete_objects([key])
        print("delete: OK")
    except Exception as error:
        print("delete: FAILED |", storage.describe_error(error))
        failures.append("delete")

    try:
        client.head_object(Bucket=bucket, Key=key)
        print("verify deleted: STILL PRESENT")
        failures.append("object still present")
    except Exception:
        print("verify deleted: OK (not found)")

    print()
    print("RESULT:", "PASS" if not failures else "FAIL", "|", ", ".join(failures) or "all checks passed")
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
