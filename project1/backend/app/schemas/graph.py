from pydantic import BaseModel


class GraphNode(BaseModel):
    id: str
    url: str
    title: str | None = None
    depth: int | None = None
    pagerank: float | None = None
    rank: int | None = None


class GraphEdge(BaseModel):
    source: str
    target: str


class GraphResponse(BaseModel):
    crawl_job_id: int
    total_nodes: int
    total_edges: int
    nodes: list[GraphNode]
    edges: list[GraphEdge]