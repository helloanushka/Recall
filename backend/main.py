import os
from pathlib import Path
from datetime import date

import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

# Load database settings from backend/.env
load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="Recall API")


# PostgreSQL connection
def get_connection():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
    )


# Request data structure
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


# 3. Create a new memory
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


# 4. Retrieve all memories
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
