import base64
import hmac
import json
import os
from typing import Iterator, Optional

from fastapi import Header, HTTPException, Request
from sqlalchemy.orm import Session

from app.models import get_session_maker

_SessionLocal = get_session_maker()


def get_session() -> Iterator[Session]:
    session = _SessionLocal()
    try:
        yield session
    finally:
        session.close()


def require_service_auth(
    request: Request,
    x_upload_key: Optional[str] = Header(None),
):
    """
    Require either an authenticated Entra ID request (Container Apps Easy
    Auth) or a valid X-Upload-Key header. Same check /api/seed-demo used
    inline; factored out here so new service-to-service endpoints (agent
    reads, resolve action) don't duplicate it a third and fourth time.
    """
    client_principal = request.headers.get("x-ms-client-principal")
    if client_principal:
        return

    upload_key = os.environ.get("UPLOAD_API_KEY", "")
    if not upload_key:
        raise HTTPException(
            status_code=403,
            detail="Service auth not configured on server. Set UPLOAD_API_KEY env var.",
        )
    if not x_upload_key or not hmac.compare_digest(x_upload_key, upload_key):
        raise HTTPException(status_code=401, detail="Invalid or missing X-Upload-Key header.")

_OID_CLAIMS = (
    "oid",
    "http://schemas.microsoft.com/identity/claims/objectidentifier",
)


def current_owner(request: Request) -> Optional[str]:
    """Entra object id of the signed-in user, or None (service key / local dev)."""
    raw = request.headers.get("x-ms-client-principal")
    if not raw:
        return None
    try:
        principal = json.loads(base64.b64decode(raw + "=" * (-len(raw) % 4)))
        for claim in principal.get("claims", []):
            if claim.get("typ") in _OID_CLAIMS and claim.get("val"):
                return str(claim["val"])[:64]
    except Exception:
        return None
    return None
