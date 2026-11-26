
import os
from pathlib import Path

import boto3
from dotenv import load_dotenv
from botocore.exceptions import ClientError

# Load the .env file directly from the backend folder
env_path = Path(__file__).with_name(".env")
load_dotenv(dotenv_path=env_path, override=True)

region = os.getenv("AWS_REGION")
bucket = os.getenv("AWS_S3_BUCKET")

if not os.getenv("AWS_ACCESS_KEY_ID") or not os.getenv("AWS_SECRET_ACCESS_KEY"):
    print("ERROR: AWS credentials are missing from backend/.env")
    raise SystemExit(1)

session = boto3.Session(region_name=region)

try:
    # Identify which AWS account and IAM user Python is using
    sts = session.client("sts")
    identity = sts.get_caller_identity()

    print("AWS identity:", identity["Arn"])
    print("AWS account:", identity["Account"])
    print("Bucket:", bucket)
    print("Region:", region)

    # Test access to the Recall bucket
    s3 = session.client("s3")
    s3.head_bucket(Bucket=bucket)

    print("\nSUCCESS: Recall can access its S3 bucket!")

except ClientError as error:
    details = error.response.get("Error", {})
    print("\nAWS ERROR:", details.get("Code"))
    print("Message:", details.get("Message"))

except Exception as error:
    print("\nERROR:", type(error).__name__)
    print("Message:", str(error))

