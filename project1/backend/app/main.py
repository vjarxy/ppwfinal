
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.routers.crawl import router as crawl_router


app = FastAPI(
    title="Web Crawling & PageRank API",
    description="API untuk Web Crawling dan Analisis PageRank",
    version="1.0.0"
)


# Router Crawling
app.include_router(
    crawl_router,
    prefix="/crawl",
    tags=["Crawling"]
)


@app.get("/")
def home():
    return {
        "message": "Web Crawling & PageRank API is running",
        "status": "success"
    }


@app.get("/health/db")
def check_database(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))

        return {
            "database": "MySQL",
            "status": "connected",
            "message": "Database connection successful"
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Database connection failed: {str(error)}"
        )


@app.get("/health")
def health():
    return {
        "status": "success",
        "message": "Backend berhasil dihubungkan dengan frontend"
    }
