from __future__ import annotations
import logging
import os
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from sqlalchemy import select, func
from app.api.routers.pis import router as pis_router
from app.api.routers.features import router as features_router
from app.api.routers.findings import router as findings_router
from app.api.routers.upload import router as upload_router
from app.api.routers.roadmap import pi_features_router
from app.api.routers.enrich import router as enrich_router
from app.api.routers.narrative import router as narrative_router, batch_router as narrative_batch_router
from app.api.routers.lodestar import lodestar_router
from app.api.routers.overview import router as overview_router
from app.stakeholders.router import router as stakeholders_router
from app.api.deps import require_service_auth

# ─── Run migrations on startup ────────────────────────────────────────────────
def _run_startup_migrations():
    """Ensure database schema is up to date on app startup."""
    if os.environ.get("SKIP_STARTUP_MIGRATIONS"):
        return
    try:
        from app.models import create_all
        create_all()
        from app.migrations.add_roadmap_dates import run as run_roadmap_migration
        run_roadmap_migration()
        from app.migrations.add_lodestar_prompt_version import run as run_lodestar_version_migration
        run_lodestar_version_migration()
        from app.migrations.add_stakeholder_analysis import run as run_stakeholder_migration
        run_stakeholder_migration()
        from app.migrations.add_analysis_session_owner import run as run_owner_migration
        run_owner_migration()
    except Exception as e:
        print(f"[startup] Migration warning: {e}")

_run_startup_migrations()

# ─── Rate Limiting ────────────────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])

app = FastAPI(title="Jira Delivery Health API", version="0.1.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS origins — set CORS_ORIGINS env var as comma-separated list for production
# e.g. CORS_ORIGINS="https://dashboard.example.com,http://localhost:3000"
_cors_origins = os.environ.get("CORS_ORIGINS", "http://localhost:3000")
_allowed_origins = [o.strip() for o in _cors_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_methods=["GET", "POST", "DELETE"],   # POST needed for /api/upload, DELETE for session removal
    allow_headers=["Content-Type", "Authorization", "X-Upload-Key"],  # Security: restrict to specific headers
)

app.include_router(pis_router)
app.include_router(features_router)
app.include_router(findings_router)
app.include_router(upload_router)
app.include_router(pi_features_router)
app.include_router(enrich_router)
app.include_router(narrative_router)
app.include_router(narrative_batch_router)
app.include_router(lodestar_router)
app.include_router(overview_router)
app.include_router(stakeholders_router)

@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/sync/status")
def sync_status():
    """Returns the timestamp of the most recently updated issue, used as the last-sync indicator."""
    from app.api.deps import get_session
    from app.models import Issue
    session = next(get_session())
    try:
        latest = session.scalar(select(func.max(Issue.updated_at)))
        return {"last_sync": latest.isoformat() if latest else None}
    finally:
        session.close()


@app.post("/api/seed-demo")
def seed_demo(request: Request):
    """Seed demo data. Requires Entra ID auth or a valid X-Upload-Key."""
    require_service_auth(request, request.headers.get("x-upload-key"))

    try:
        from app.seed_demo import seed
        from app.engine import invalidate_cache
        seed()
        invalidate_cache()
        return {"status": "ok", "message": "Demo data seeded successfully"}
    except Exception:
        logging.getLogger(__name__).exception("seed-demo failed")
        return Response(
            content='{"status": "error", "detail": "Seeding failed. See server logs."}',
            status_code=500,
            media_type="application/json",
        )
