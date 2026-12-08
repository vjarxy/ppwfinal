
from collections import deque
from urllib.parse import urljoin, urlsplit, urlunsplit
from urllib.robotparser import RobotFileParser
from datetime import datetime, timezone
import ipaddress
import socket
import time

import requests
from bs4 import BeautifulSoup

from app.models import CrawlJob, Page, Link, CrawlLog


USER_AGENT = "PageRankEducationalCrawler/1.0"
REQUEST_TIMEOUT = 15
REQUEST_DELAY = 1
MAX_REDIRECTS = 5


def normalize_url(url):
    """Membersihkan URL dan menghapus fragment."""
    try:
        parsed = urlsplit(url.strip())

        if parsed.scheme.lower() not in ("http", "https"):
            return None

        if not parsed.hostname or parsed.username or parsed.password:
            return None

        if parsed.port not in (None, 80, 443):
            return None

        scheme = parsed.scheme.lower()
        hostname = parsed.hostname.lower()

        if ":" in hostname:
            hostname = f"[{hostname}]"

        netloc = hostname
        if parsed.port:
            netloc += f":{parsed.port}"

        path = parsed.path or "/"

        return urlunsplit((
            scheme,
            netloc,
            path,
            parsed.query,
            ""
        ))

    except (ValueError, AttributeError):
        return None


def is_public_url(url):
    """
    Menolak localhost, IP privat, dan alamat jaringan khusus.
    """
    try:
        parsed = urlsplit(url)
        hostname = parsed.hostname

        if not hostname:
            return False

        if hostname.lower() == "localhost":
            return False

        addresses = socket.getaddrinfo(
            hostname,
            parsed.port or (443 if parsed.scheme == "https" else 80),
            type=socket.SOCK_STREAM
        )

        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])

            if not ip.is_global:
                return False

        return bool(addresses)

    except (socket.gaierror, ValueError, OSError):
        return False


def safe_fetch(session, url):
    """
    Mengambil halaman dengan pemeriksaan alamat dan redirect.
    """
    current_url = url

    for _ in range(MAX_REDIRECTS + 1):
        if not is_public_url(current_url):
            raise ValueError("URL bukan alamat publik yang diizinkan.")

        response = session.get(
            current_url,
            timeout=REQUEST_TIMEOUT,
            allow_redirects=False,
            stream=False
        )

        if response.is_redirect or response.is_permanent_redirect:
            location = response.headers.get("Location")
            response.close()

            if not location:
                raise ValueError("Redirect tidak memiliki Location.")

            next_url = normalize_url(urljoin(current_url, location))

            if not next_url:
                raise ValueError("URL redirect tidak valid.")

            current_url = next_url
            continue

        return response

    raise ValueError("Terlalu banyak redirect.")


def get_robot_parser(session, base_url, cache):
    """Mengambil dan menyimpan aturan robots.txt per origin."""
    parsed = urlsplit(base_url)
    origin = f"{parsed.scheme}://{parsed.netloc}"

    if origin in cache:
        return cache[origin]

    robots_url = origin + "/robots.txt"
    parser = RobotFileParser()
    parser.set_url(robots_url)

    try:
        response = safe_fetch(session, robots_url)

        if response.status_code == 200:
            parser.parse(response.text.splitlines())

        elif response.status_code == 404:
            # robots.txt tidak ditemukan: tidak ada aturan
            parser.parse([])

        else:
            # Jika server menolak atau mengalami gangguan,
            # jangan lanjutkan crawling.
            parser.parse(["User-agent: *", "Disallow: /"])

        response.close()

    except Exception:
        # Jika robots.txt gagal diperiksa, hentikan crawling
        parser.parse(["User-agent: *", "Disallow: /"])

    cache[origin] = parser
    return parser


def add_log(db, job_id, level, message):
    log = CrawlLog(
        crawl_job_id=job_id,
        level=level,
        message=message
    )

    db.add(log)


def crawl_website(db, job_id):
    """
    Menjalankan crawling BFS dan menyimpan hasilnya ke MySQL.
    """

    job = db.query(CrawlJob).filter(
        CrawlJob.id == job_id
    ).first()

    if not job:
        raise ValueError("Crawl job tidak ditemukan.")

    seed_url = normalize_url(job.seed_url)

    if not seed_url or not is_public_url(seed_url):
        job.status = "failed"
        add_log(
            db, job_id, "ERROR",
            "URL awal tidak valid atau bukan alamat publik."
        )
        db.commit()
        return

    max_depth = max(0, min(job.max_depth, 10))
    max_pages = max(1, min(job.max_pages, 200))

    seed_host = urlsplit(seed_url).netloc.lower()

    queue = deque([(seed_url, 0)])
    visited = set()
    page_map = {}
    robots_cache = {}

    session = requests.Session()
    session.headers.update({
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml"
    })

    job.status = "running"
    job.started_at = datetime.now(timezone.utc).replace(tzinfo=None)

    db.commit()

    add_log(db, job_id, "INFO", f"Memulai crawling: {seed_url}")
    db.commit()

    total_links = 0

    try:
        while queue and len(visited) < max_pages:
            current_url, current_depth = queue.popleft()

            if current_url in visited:
                continue

            visited.add(current_url)

            try:
                robots = get_robot_parser(
                    session, current_url, robots_cache
                )

                if not robots.can_fetch(USER_AGENT, current_url):
                    add_log(
                        db, job_id, "WARNING",
                        f"Dilewati oleh robots.txt: {current_url}"
                    )
                    db.commit()
                    continue

                time.sleep(REQUEST_DELAY)

                response = safe_fetch(session, current_url)

                status_code = response.status_code
                content_type = response.headers.get(
                    "Content-Type", ""
                )

                if status_code != 200:
                    add_log(
                        db, job_id, "WARNING",
                        f"HTTP {status_code}: {current_url}"
                    )
                    response.close()
                    db.commit()
                    continue

                if "text/html" not in content_type.lower():
                    add_log(
                        db, job_id, "INFO",
                        f"Bukan halaman HTML: {current_url}"
                    )
                    response.close()
                    db.commit()
                    continue

                final_url = normalize_url(response.url)

                if (
                    not final_url
                    or urlsplit(final_url).netloc.lower() != seed_host
                ):
                    response.close()
                    continue

                if final_url in page_map:
                    response.close()
                    continue

                soup = BeautifulSoup(
                    response.content,
                    "html.parser"
                )

                title = (
                    soup.title.get_text(" ", strip=True)[:1000]
                    if soup.title else None
                )

                page = Page(
                    crawl_job_id=job_id,
                    url=final_url,
                    title=title,
                    depth=current_depth,
                    status_code=status_code,
                    content_type=content_type[:255],
                    crawled_at=datetime.now(timezone.utc).replace(
                        tzinfo=None
                    )
                )

                db.add(page)
                db.flush()

                page_map[final_url] = page.id

                add_log(
                    db, job_id, "INFO",
                    f"Berhasil mengakses: {final_url}"
                )

                # Ekstraksi tautan
                seen_links = set()

                for anchor in soup.find_all("a", href=True):
                    target_url = normalize_url(
                        urljoin(final_url, anchor["href"])
                    )

                    if not target_url or target_url in seen_links:
                        continue

                    seen_links.add(target_url)

                    parsed_target = urlsplit(target_url)

                    is_internal = (
                        parsed_target.netloc.lower() == seed_host
                    )

                    link = Link(
                        source_page_id=page.id,
                        target_url=target_url,
                        anchor_text=anchor.get_text(
                            " ", strip=True
                        )[:1000] or None,
                        is_internal=is_internal
                    )

                    db.add(link)
                    total_links += 1

                    if (
                        is_internal
                        and current_depth < max_depth
                        and target_url not in visited
                        and target_url not in page_map
                        and is_public_url(target_url)
                    ):
                        queue.append((
                            target_url,
                            current_depth + 1
                        ))

                response.close()
                db.commit()

            except Exception as error:
                db.rollback()

                add_log(
                    db, job_id, "WARNING",
                    f"Gagal memproses {current_url}: {str(error)[:500]}"
                )
                db.commit()

        # Menghubungkan target tautan dengan halaman yang ditemukan
        pages = db.query(Page).filter(
            Page.crawl_job_id == job_id
        ).all()

        page_ids = {page.url: page.id for page in pages}

        links = (
            db.query(Link)
            .join(Page, Link.source_page_id == Page.id)
            .filter(Page.crawl_job_id == job_id)
            .all()
        )

        for link in links:
            link.target_page_id = page_ids.get(link.target_url)

        job.total_pages = len(pages)
        job.total_links = total_links
        job.status = "completed"
        job.finished_at = datetime.now(timezone.utc).replace(
            tzinfo=None
        )

        add_log(
            db, job_id, "INFO",
            f"Crawling selesai. {len(pages)} halaman ditemukan."
        )

        db.commit()

    except Exception as error:
        db.rollback()

        job = db.query(CrawlJob).filter(
            CrawlJob.id == job_id
        ).first()

        if job:
            job.status = "failed"
            job.finished_at = datetime.now(
                timezone.utc
            ).replace(tzinfo=None)

            add_log(
                db, job_id, "ERROR",
                f"Proses crawling gagal: {str(error)[:500]}"
            )

            db.commit()

        raise

    finally:
        session.close()
