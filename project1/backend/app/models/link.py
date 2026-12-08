
from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    func
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


class Link(Base):
    __tablename__ = "links"

    id = Column(BigInteger, primary_key=True, autoincrement=True)

    source_page_id = Column(
        BigInteger,
        ForeignKey("pages.id", ondelete="CASCADE"),
        nullable=False
    )

    target_page_id = Column(
        BigInteger,
        ForeignKey("pages.id", ondelete="SET NULL"),
        nullable=True
    )

    target_url = Column(String(2048), nullable=False)

    anchor_text = Column(String(1000), nullable=True)

    is_internal = Column(Boolean, nullable=False, default=True)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp()
    )

    source_page = relationship(
        "Page",
        foreign_keys=[source_page_id],
        back_populates="outgoing_links"
    )

    target_page = relationship(
        "Page",
        foreign_keys=[target_page_id],
        back_populates="incoming_links"
    )
