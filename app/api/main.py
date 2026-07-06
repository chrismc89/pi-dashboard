from __future__ import annotations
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
    """Seed demo data. Protected by UPLOAD_API_KEY or Entra ID auth."""
    import hmac
    import json as _json

    # Check auth: Entra ID header OR API key
    client_principal = request.headers.get("x-ms-client-principal")
    upload_key = os.environ.get("UPLOAD_API_KEY", "")
    provided_key = request.headers.get("x-upload-key", "")

    authenticated = False
    if client_principal:
        authenticated = True
    elif not upload_key:
        authenticated = True  # No key configured = dev mode
    elif provided_key and hmac.compare_digest(provided_key, upload_key):
        authenticated = True

    if not authenticated:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=401,
            detail=f"Invalid or missing X-Upload-Key header. "
                   f"Got key length: {len(provided_key)}, expected length: {len(upload_key)}, "
                   f"client_principal present: {bool(client_principal)}"
        )

    try:
        from app.seed_demo import seed
        from app.engine import invalidate_cache
        seed()
        invalidate_cache()
        return {"status": "ok", "message": "Demo data seeded successfully"}
    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        detail = f"{type(e).__name__}: {str(e)}"
        # Safely encode as JSON
        return Response(
            content=_json.dumps({"status": "error", "detail": detail, "traceback": tb[-500:]}),
            status_code=500,
            media_type="application/json",
        )
