"""
Migration: add analysis_session.owner_id (Entra object id of the uploader).

Existing rows keep owner_id NULL and stay visible to every signed-in user.
Safe to re-run.

    python -m app.migrations.add_analysis_session_owner
"""
from __future__ import annotations

import sqlalchemy
from app.models import get_engine


def run():
    engine = get_engine()
    with engine.connect() as conn:
        try:
            conn.execute(sqlalchemy.text(
                "ALTER TABLE analysis_session ADD COLUMN owner_id VARCHAR(64)"
            ))
            print("  Added column: analysis_session.owner_id")
        except Exception:
            conn.rollback()
            print("  Column already exists (skipped): analysis_session.owner_id")
        try:
            conn.execute(sqlalchemy.text(
                "CREATE INDEX ix_analysis_session_owner_id ON analysis_session (owner_id)"
            ))
        except Exception:
            conn.rollback()
        conn.commit()
    print("Migration complete.")


if __name__ == "__main__":
    run()
