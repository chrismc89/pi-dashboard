# pi-dashboard Fix Plan

Source: architecture and code review. Read-only review: code and infra files were read, tests were not run, Azure was not checked.

Order: do phases in order. Each phase can ship as its own PR.

## Phase 0: Secret (do first, same day)

| Step | Action | Done when |
|---|---|---|
| 0.1 | Make a new `UPLOAD_API_KEY` and set it in GitHub secrets. | New value in the secret store. |
| 0.2 | Redeploy so the backend and frontend containers use it. | `/api/seed-demo` rejects the old key. |
| 0.3 | Delete the key text from `.kiro/steering/infrastructure.md` line 37. Write "stored in GitHub secrets". | `git grep waypoint-uat-2026` finds nothing. |
| 0.4 | Decide: leave git history as is (key is dead after 0.1). | Decision noted. |

Risk: the old key stays in git history. It is harmless once rotated.
Undo: the old key can be set again in the secret store.

## Phase 1: Close the open doors

| Step | Finding | Action | File |
|---|---|---|---|
| 1.1 | AI endpoints have no login | Add `Depends(require_service_auth)` to `/api/enrich/findings`, `/briefing`, `/status`. | `app/api/routers/enrich.py` |
| 1.2 | Same | Remove `/api/enrich/*` from `excludedPaths`, or keep only if a script needs it. | `infra/azure/main.bicep` |
| 1.3 | seed-demo open when key empty | Refuse (403) when `UPLOAD_API_KEY` is empty. Use `require_service_auth`. | `app/api/main.py` |
| 1.4 | Error leaks key length and trace | Return a plain error. Log the trace on the server. | `app/api/main.py` |
| 1.5 | Stakeholder routes have no owner check | Store the user id from `x-ms-client-principal` on each session. Check it on read, delete, export. | `app/stakeholders/router.py`, `app/models.py` |

Tests to add: 401 or 403 with no key on each route above. Seed returns 403 with an empty key.

## Phase 2: Stop shipping untested code

| Step | Action | File |
|---|---|---|
| 2.1 | Add a `test` job: `pip install -r app/requirements.txt`, then `pytest`. | `.github/workflows/deploy-azure.yml` |
| 2.2 | Add front end job: `npm ci`, `npm test`, `npm run build` in `dashboard/`. | same |
| 2.3 | Make the deploy job `needs:` the test jobs. | same |
| 2.4 | Stop pushing the `latest` tag. Deploy by commit SHA only. | same |
| 2.5 | Delete or archive the old EC2 workflow (`deploy.yml`) and the Terraform files in `infra/`. Decide what `deploy-azure-migration.yml` still does. | `.github/workflows/`, `infra/` |

Done when: a failing test blocks the deploy.

## Phase 3: Make it correct with more than one copy

| Step | Finding | Action |
|---|---|---|
| 3.1 | Rate limit sees one IP | Key the limit on `X-Forwarded-For` or on the user id. Make the proxy forward it. |
| 3.2 | In-memory caches differ per replica | Either set max replicas to 1 for the backend, or move caches to Postgres or Redis. Pick one. |
| 3.3 | Migrations only print on failure | Fail startup when a migration fails. Better: run migrations as a separate deploy step. |
| 3.4 | `allowInsecure: true` on backend | Set to `false`. Check the proxy still reaches it over https. |
| 3.5 | CORS `*` on the proxy | Limit to `https://runwaypoint.app`. |

## Phase 4: Speed and tidy-up (later)

| Step | Action |
|---|---|
| 4.1 | Compute findings once per upload and store them. Read routes read the stored rows. |
| 4.2 | Split `upload.py`, `lodestar.py`, `enrich.py` into smaller files. |
| 4.3 | Fix `/api/parse-sync`: use Azure OpenAI like the rest, or delete the route if unused. |
| 4.4 | Remove stray files from the repo root (`check_data.py`, `write_files.py`). |

## Open questions for Chris

1. Does any script call `/api/enrich/*` without a login? If yes, give it the upload key.
2. One backend copy or many? This decides step 3.2.
3. Is `deploy-azure-migration.yml` still needed?

## Order of work

0.1 to 0.3, then 1.1 to 1.4, then 2.1 to 2.3, then 1.5, then 3.x, then 4.x.
