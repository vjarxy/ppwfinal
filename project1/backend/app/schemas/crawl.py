
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class CrawlStartRequest(BaseModel):
    seed_url: HttpUrl
    max_depth: int = Field(default=2, ge=0, le=10)
    max_pages: int = Field(default=50, ge=1, le=200)


class CrawlJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seed_url: str
    max_depth: int
    max_pages: int
    status: str
    total_pages: int
    total_links: int
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None
