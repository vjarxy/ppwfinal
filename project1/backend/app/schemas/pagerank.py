
from pydantic import BaseModel


class PageRankItem(BaseModel):
    page_id: int
    url: str
    title: str | None = None
    score: float
    rank_position: int


class PageRankResponse(BaseModel):
    crawl_job_id: int
    damping_factor: float
    total_pages: int
    results: list[PageRankItem]
