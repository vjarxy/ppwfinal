
import networkx as nx

from app.models import Page, Link, PageRankResult, CrawlJob


def calculate_pagerank(db, job_id: int, damping_factor: float = 0.85):
    """
    Menghitung PageRank berdasarkan graph hasil crawling
    dan menyimpan hasilnya ke database.
    """

    # 1. Pastikan job tersedia dan sudah selesai
    job = db.query(CrawlJob).filter(
        CrawlJob.id == job_id
    ).first()

    if not job:
        raise ValueError("Crawl job tidak ditemukan.")

    if job.status != "completed":
        raise ValueError("Crawling harus selesai sebelum analisis PageRank.")

    # 2. Ambil semua halaman dari job
    pages = db.query(Page).filter(
        Page.crawl_job_id == job_id
    ).all()

    if not pages:
        raise ValueError("Tidak ada halaman untuk dianalisis.")

    # 3. Bangun directed graph
    graph = nx.DiGraph()

    # Setiap halaman menjadi node
    for page in pages:
        graph.add_node(page.id)

    # 4. Ambil hubungan tautan antarhalaman
    page_ids = {page.id for page in pages}

    links = (
        db.query(Link)
        .join(Page, Link.source_page_id == Page.id)
        .filter(Page.crawl_job_id == job_id)
        .all()
    )

    for link in links:
        if (
            link.target_page_id is not None
            and link.source_page_id in page_ids
            and link.target_page_id in page_ids
        ):
            graph.add_edge(
                link.source_page_id,
                link.target_page_id
            )

    # 5. Hitung PageRank
    scores = nx.pagerank(
        graph,
        alpha=damping_factor
    )

    print("\n===== DEBUG PAGERANK =====")
    print("Jumlah node:", graph.number_of_nodes())
    print("Jumlah edge:", graph.number_of_edges())

    for node, score in scores.items():
        print(f"Page ID {node}: {score:.10f}")

    print("Total skor:", sum(scores.values()))
    print("==========================\n")

    # 6. Urutkan berdasarkan skor tertinggi
    sorted_scores = sorted(
        scores.items(),
        key=lambda item: item[1],
        reverse=True
    )

    # 7. Hapus hasil analisis lama untuk job yang sama
    db.query(PageRankResult).filter(
        PageRankResult.crawl_job_id == job_id
    ).delete(synchronize_session=False)

    # 8. Simpan hasil baru
    results = []

    for rank, (page_id, score) in enumerate(
        sorted_scores,
        start=1
    ):
        result = PageRankResult(
            crawl_job_id=job_id,
            page_id=page_id,
            score=float(score),
            rank_position=rank,
            damping_factor=damping_factor
        )

        db.add(result)

        results.append({
            "page_id": page_id,
            "score": float(score),
            "rank_position": rank
        })

    db.commit()

    return results
