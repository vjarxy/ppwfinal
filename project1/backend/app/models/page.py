
from sqlalchemy import (
    Column,
    BigInteger,
    Integer,
    String,
    DateTime,
    ForeignKey,
    Text,
    func
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


class Page(Base):
    __tablename__ = "pages"

    id = Column(BigInteger, primary_key=True, autoincrement=True)

    crawl_job_id = Column(
        BigInteger,
        ForeignKey("crawl_jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    url = Column(String(2048), nullable=False)

    title = Column(String(1000), nullable=True)

    depth = Column(Integer, nullable=False, default=0)

    status_code = Column(Integer, nullable=True)

    content_type = Column(String(255), nullable=True)

    crawled_at = Column(DateTime, nullable=True)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp()
    )

    crawl_job = relationship(
        "CrawlJob",
        back_populates="pages"
    )

    outgoing_links = relationship(
        "Link",
        foreign_keys="Link.source_page_id",
        back_populates="source_page",
        cascade="all, delete-orphan"
    )

    incoming_links = relationship(
        "Link",
        foreign_keys="Link.target_page_id",
        back_populates="target_page"
    )

    pagerank_results = relationship(
        "PageRankResult",
        back_populates="page",
        cascade="all, delete-orphan"
    )
