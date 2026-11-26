"""Apply SQL migrations from backend/migrations in filename order.

Usage (from the backend folder, with the virtualenv active):

    python migrate.py

Safe to run repeatedly: files already recorded in the schema_migrations
table are skipped.
"""

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
MIGRATIONS_DIR = BASE_DIR / "migrations"

load_dotenv(BASE_DIR / ".env")


def get_connection():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
    )


def main():
    migration_files = sorted(MIGRATIONS_DIR.glob("*.sql"))

    if not migration_files:
        print("No migration files found in", MIGRATIONS_DIR)
        return

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                    filename text PRIMARY KEY,
                    applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            connection.commit()

            cursor.execute("SELECT filename FROM schema_migrations")
            applied = {row[0] for row in cursor.fetchall()}

            applied_count = 0

            for migration_file in migration_files:
                if migration_file.name in applied:
                    print("SKIP  ", migration_file.name, "(already applied)")
                    continue

                sql = migration_file.read_text(encoding="utf-8")
                cursor.execute(sql)
                cursor.execute(
                    "INSERT INTO schema_migrations (filename) VALUES (%s)",
                    (migration_file.name,),
                )
                connection.commit()
                applied_count += 1
                print("APPLY ", migration_file.name)

    print(f"Done. {applied_count} migration(s) applied.")


if __name__ == "__main__":
    main()
