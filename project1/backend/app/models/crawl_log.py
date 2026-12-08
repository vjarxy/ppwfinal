
from sqlalchemy import (
    Column,
    BigInteger,
    Enum,
    Text,
    DateTime,
    ForeignKey,
    func
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


class CrawlLog(Base):
    __tablename__ = "crawl_logs"

    id = Column(BigInteger, primary_key=True, autoincrement=True)

    crawl_job_id = Column(
        BigInteger,
        ForeignKey("crawl_jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    level = Column(
        Enum("INFO", "WARNING", "ERROR"),
        nullable=False,
        default="INFO"
    )

    message = Column(Text, nullable=False)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp()
    )

    crawl_job = relationship(
        "CrawlJob",
        back_populates="logs"
    )
