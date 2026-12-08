
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.connection import get_db, SessionLocal
from app.models import CrawlJob, Page, Link, PageRankResult
from app.schemas.graph import GraphResponse

from app.schemas.crawl import (
    CrawlStartRequest,
    CrawlJobResponse
)
from app.schemas.pagerank import PageRankResponse

from app.services.crawler import crawl_website
from app.services.pagerank import calculate_pagerank


router = APIRouter()


def run_crawl_background(job_id: int):
    """
    Menjalankan crawler menggunakan session database sendiri.
    """
    db = SessionLocal()

    try:
        crawl_website(db, job_id)
    finally:
        db.close()


@router.post("/start", response_model=CrawlJobResponse)
def start_crawling(
    payload: CrawlStartRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    job = CrawlJob(
        seed_url=str(payload.seed_url),
        max_depth=payload.max_depth,
        max_pages=payload.max_pages,
        status="pending"
    )

    db.add(job)
    db.commit()
    db.refresh(job)

    background_tasks.add_task(
        run_crawl_background,
        job.id
    )

    return job


@router.get("/{job_id}", response_model=CrawlJobResponse)
def get_crawl_status(
    job_id: int,
    db: Session = Depends(get_db)
):
    job = db.query(CrawlJob).filter(
        CrawlJob.id == job_id
    ).first()

    if not job:
        raise HTTPException(
            status_code=404,
            detail="Crawl job tidak ditemukan"
        )

    return job


@router.post(
    "/{job_id}/pagerank",
    response_model=PageRankResponse
)
def run_pagerank(
    job_id: int,
    db: Session = Depends(get_db)
):
    try:
        # Menghitung PageRank
        calculate_pagerank(db, job_id)

        # Mengambil hasil PageRank dari database
        results = (
            db.query(PageRankResult, Page)
            .join(
                Page,
                PageRankResult.page_id == Page.id
            )
            .filter(
                PageRankResult.crawl_job_id == job_id
            )
            .order_by(
                PageRankResult.rank_position.asc()
            )
            .all()
        )

        # Mengembalikan hasil ke frontend
        return {
            "crawl_job_id": job_id,
            "damping_factor": 0.85,
            "total_pages": len(results),
            "results": [
                {
                    "page_id": page.id,
                    "url": page.url,
                    "title": page.title,
                    "score": result.score,
                    "rank_position": result.rank_position
                }
                for result, page in results
            ]
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"PageRank gagal dihitung: {str(error)}"
        )

@router.get(
    "/{job_id}/graph",
    response_model=GraphResponse
)
def get_crawl_graph(
    job_id: int,
    db: Session = Depends(get_db)
):
    # 1. Pastikan crawl job tersedia
    job = db.query(CrawlJob).filter(
        CrawlJob.id == job_id
    ).first()

    if not job:
        raise HTTPException(
            status_code=404,
            detail="Crawl job tidak ditemukan."
        )

    # 2. Ambil seluruh halaman dari job
    pages = db.query(Page).filter(
        Page.crawl_job_id == job_id
    ).all()

    page_ids = {page.id for page in pages}

    # 3. Ambil hasil PageRank jika sudah pernah dihitung
    pagerank_results = db.query(PageRankResult).filter(
        PageRankResult.crawl_job_id == job_id
    ).all()

    pagerank_map = {
        result.page_id: {
            "score": float(result.score),
            "rank": result.rank_position
        }
        for result in pagerank_results
    }

    # 4. Bentuk data nodes
    nodes = []

    for page in pages:
        rank_data = pagerank_map.get(page.id, {})

        nodes.append({
            "id": str(page.id),
            "url": page.url,
            "title": page.title,
            "depth": page.depth,
            "pagerank": rank_data.get("score"),
            "rank": rank_data.get("rank")
        })

    # 5. Ambil hubungan link antarhalaman
    links = db.query(Link).filter(
        Link.source_page_id.in_(page_ids),
        Link.target_page_id.in_(page_ids)
    ).all() if page_ids else []

    # 6. Bentuk data edges tanpa pasangan duplikat
    edge_set = set()

    for link in links:
        edge_set.add((
            str(link.source_page_id),
            str(link.target_page_id)
        ))

    edges = [
        {
            "source": source,
            "target": target
        }
        for source, target in sorted(edge_set)
    ]

    # 7. Kembalikan data graph
    return {
        "crawl_job_id": job_id,
        "total_nodes": len(nodes),
        "total_edges": len(edges),
        "nodes": nodes,
        "edges": edges
    }