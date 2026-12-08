
from sqlalchemy import (
    Column,
    BigInteger,
    Integer,
    Double,
    DateTime,
    ForeignKey,
    func
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


class PageRankResult(Base):
    __tablename__ = "pagerank_results"

    id = Column(BigInteger, primary_key=True, autoincrement=True)

    crawl_job_id = Column(
        BigInteger,
        ForeignKey("crawl_jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    page_id = Column(
        BigInteger,
        ForeignKey("pages.id", ondelete="CASCADE"),
        nullable=False
    )

    score = Column(Double, nullable=False, default=0)

    rank_position = Column(Integer, nullable=False)

    damping_factor = Column(Double, nullable=False, default=0.85)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp()
    )

    crawl_job = relationship(
        "CrawlJob",
        back_populates="pagerank_results"
    )

    page = relationship(
        "Page",
        back_populates="pagerank_results"
    )
