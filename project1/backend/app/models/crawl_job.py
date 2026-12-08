from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Integer,
    Enum,
    DateTime,
    func
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


class CrawlJob(Base):
    __tablename__ = "crawl_jobs"

    id = Column(BigInteger, primary_key=True, autoincrement=True)

    seed_url = Column(String(2048), nullable=False)

    max_depth = Column(Integer, nullable=False, default=2)

    max_pages = Column(Integer, nullable=False, default=50)

    status = Column(
        Enum(
            "pending",
            "running",
            "completed",
            "failed",
            "cancelled"
        ),
        nullable=False,
        default="pending"
    )

    total_pages = Column(Integer, nullable=False, default=0)

    total_links = Column(Integer, nullable=False, default=0)

    started_at = Column(DateTime, nullable=True)

    finished_at = Column(DateTime, nullable=True)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp()
    )

    # Relasi ke tabel pages
    pages = relationship(
        "Page",
        back_populates="crawl_job",
        cascade="all, delete-orphan"
    )

    # Relasi ke tabel crawl_logs
    logs = relationship(
        "CrawlLog",
        back_populates="crawl_job",
        cascade="all, delete-orphan"
    )

    # Relasi ke tabel pagerank_results
    pagerank_results = relationship(
        "PageRankResult",
        back_populates="crawl_job",
        cascade="all, delete-orphan"
    )
