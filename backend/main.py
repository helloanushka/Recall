
from fastapi import FastAPI

app = FastAPI(title="Recall API")


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "project": "Recall",
        "message": "Backend is running!"
    }
