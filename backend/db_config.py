import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().with_name(".env")

REQUIRED_SETTINGS = (
    "DB_HOST",
    "DB_PORT",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
)

load_dotenv(ENV_PATH, override=True)


def get_db_settings():
    missing = [name for name in REQUIRED_SETTINGS if not os.getenv(name)]

    if missing:
        raise RuntimeError(
            "Missing database settings in backend/.env: "
            + ", ".join(missing)
        )

    return {
        "host": os.getenv("DB_HOST"),
        "port": os.getenv("DB_PORT"),
        "dbname": os.getenv("DB_NAME"),
        "user": os.getenv("DB_USER"),
        "password": os.getenv("DB_PASSWORD"),
    }


def get_sslmode():
    return os.getenv("DB_SSLMODE", "prefer")


def get_connection():
    return psycopg.connect(
        **get_db_settings(),
        sslmode=get_sslmode(),
    )
