"""Stakeholder sessions are private to the user who uploaded them."""
import base64
import json


def _principal(oid):
    claims = {"claims": [{"typ": "oid", "val": oid}]}
    return {"x-ms-client-principal": base64.b64encode(json.dumps(claims).encode()).decode()}


def _upload(client, headers):
    r = client.post(
        "/api/stakeholders/upload",
        files={"file": ("t.txt", b"Alice: hello\nBob: hi", "text/plain")},
        headers=headers,
    )
    assert r.status_code == 200, r.text
    return r.json()["session_id"]


def test_other_user_cannot_read_or_delete(client):
    sid = _upload(client, _principal("user-a"))
    assert client.get(f"/api/stakeholders/sessions/{sid}", headers=_principal("user-b")).status_code == 404
    assert client.delete(f"/api/stakeholders/sessions/{sid}", headers=_principal("user-b")).status_code == 404
    assert client.get(f"/api/stakeholders/sessions/{sid}", headers=_principal("user-a")).status_code == 200


def test_list_hides_other_users_sessions(client):
    sid = _upload(client, _principal("user-c"))
    ids_b = [s["id"] for s in client.get("/api/stakeholders/sessions", headers=_principal("user-d")).json()]
    ids_c = [s["id"] for s in client.get("/api/stakeholders/sessions", headers=_principal("user-c")).json()]
    assert sid not in ids_b
    assert sid in ids_c


def test_owner_can_delete(client):
    sid = _upload(client, _principal("user-e"))
    assert client.delete(f"/api/stakeholders/sessions/{sid}", headers=_principal("user-e")).status_code == 200
