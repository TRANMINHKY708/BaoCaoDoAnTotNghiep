"""Production accounts launcher for cloud containers (Hugging Face Spaces, Render, Railway, VPS)."""

from __future__ import annotations

import json
import logging
import os
import threading

from backend.core.config import get_settings


def _normalize_database_url(raw: str) -> str:
    url = raw.strip().strip('"').strip("'")
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def _detect_public_hosts() -> list[str]:
    candidates = [
        os.environ.get("PUBLIC_HOST", ""),
        os.environ.get("SPACE_HOST", ""),
        os.environ.get("RENDER_EXTERNAL_HOSTNAME", ""),
        os.environ.get("RAILWAY_PUBLIC_DOMAIN", ""),
    ]
    hosts: list[str] = []
    for raw in candidates:
        for item in raw.split(","):
            host = item.strip().lower()
            if host.startswith("https://"):
                host = host[len("https://") :]
            elif host.startswith("http://"):
                host = host[len("http://") :]
            host = host.split("/", 1)[0].split(":", 1)[0]
            if host and host not in hosts:
                hosts.append(host)
    return hosts


def _configure_environment() -> list[str]:
    db_url = os.environ.get("DATABASE_URL", "").strip()
    if not db_url:
        raise RuntimeError(
            "Thiếu biến môi trường DATABASE_URL. Hãy thêm DATABASE_URL trong phần Secrets của Hugging Face Space."
        )
    os.environ["DATABASE_URL"] = _normalize_database_url(db_url)
    os.environ.setdefault("DATABASE_ECHO", "false")
    os.environ.setdefault("SECURITY_PROFILE", "accounts")
    os.environ.setdefault("ACCOUNTS_INSECURE_LOOPBACK", "false")

    hosts = _detect_public_hosts()
    if not os.environ.get("ACCOUNTS_ALLOWED_HOSTS"):
        if not hosts:
            raise RuntimeError(
                "Không xác định được tên miền công khai. Hãy đặt PUBLIC_HOST hoặc ACCOUNTS_ALLOWED_HOSTS."
            )
        os.environ["ACCOUNTS_ALLOWED_HOSTS"] = json.dumps(hosts)

    if not os.environ.get("SECURITY_CORS_ORIGINS"):
        allowed = json.loads(os.environ["ACCOUNTS_ALLOWED_HOSTS"])
        scheme = "http" if os.environ.get("ACCOUNTS_INSECURE_LOOPBACK", "").lower() == "true" else "https"
        os.environ["SECURITY_CORS_ORIGINS"] = json.dumps([f"{scheme}://{h}" for h in allowed])

    return json.loads(os.environ["ACCOUNTS_ALLOWED_HOSTS"])


def _cleanup_loop(service, stop: threading.Event) -> None:
    while not stop.is_set():
        try:
            service.cleanup()
        except Exception:  # noqa: BLE001 -- never leak database details in logs
            logging.getLogger(__name__).error("Session cleanup failed; check database connectivity")
        stop.wait(60)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    logger = logging.getLogger("mkeai.production")

    allowed_hosts = _configure_environment()
    get_settings.cache_clear()
    settings = get_settings()

    from backend.main import create_app
    import uvicorn

    app = create_app(settings)
    service = app.state.accounts

    with service.engine.connect() as conn:
        from sqlalchemy import text

        conn.execute(text("SELECT 1"))
    logger.info("Database connection verified. Allowed hosts: %s", ", ".join(allowed_hosts))

    stop = threading.Event()
    worker = threading.Thread(target=_cleanup_loop, args=(service, stop), daemon=True)
    worker.start()

    bind_host = os.environ.get("BACKEND_HOST", "127.0.0.1")
    bind_port = int(os.environ.get("BACKEND_PORT", "8000"))

    try:
        uvicorn.run(
            app,
            host=bind_host,
            port=bind_port,
            workers=1,
            proxy_headers=True,
            forwarded_allow_ips="127.0.0.1",
            access_log=False,
        )
    finally:
        stop.set()
        worker.join(timeout=10)
        service.engine.dispose()


if __name__ == "__main__":
    main()
