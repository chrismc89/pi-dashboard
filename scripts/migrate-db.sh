#!/usr/bin/env bash
set -euo pipefail

# Database Migration Script
# Migrates PostgreSQL data from source to target using pg_dump/pg_restore.
# Passwords should be provided via PGPASSWORD environment variable or .pgpass file.
#
# Usage:
#   ./scripts/migrate-db.sh \
#     --source-host <source-fqdn> \
#     --source-db pidashboard \
#     --source-user pidashboardadmin \
#     --target-host <target-fqdn> \
#     --target-db pidashboard \
#     --target-user pidashboardadmin

DUMP_FILE="/tmp/migration_dump_$$.dump"

# --- Cleanup handler ---
cleanup() {
  rm -f "$DUMP_FILE"
}
trap cleanup EXIT

# --- Logging helpers ---
log_info() {
  echo "[INFO] $(date -u +"%Y-%m-%dT%H:%M:%SZ") $*" >&2
}

log_error() {
  echo "[ERROR] $(date -u +"%Y-%m-%dT%H:%M:%SZ") $*" >&2
}

# --- Parameter parsing ---
SOURCE_HOST=""
SOURCE_DB=""
SOURCE_USER=""
TARGET_HOST=""
TARGET_DB=""
TARGET_USER=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --source-host)
      SOURCE_HOST="$2"
      shift 2
      ;;
    --source-db)
      SOURCE_DB="$2"
      shift 2
      ;;
    --source-user)
      SOURCE_USER="$2"
      shift 2
      ;;
    --target-host)
      TARGET_HOST="$2"
      shift 2
      ;;
    --target-db)
      TARGET_DB="$2"
      shift 2
      ;;
    --target-user)
      TARGET_USER="$2"
      shift 2
      ;;
    *)
      log_error "Unknown parameter: $1"
      exit 1
      ;;
  esac
done

# --- Validate required parameters ---
missing_params=()
[[ -z "$SOURCE_HOST" ]] && missing_params+=("--source-host")
[[ -z "$SOURCE_DB" ]] && missing_params+=("--source-db")
[[ -z "$SOURCE_USER" ]] && missing_params+=("--source-user")
[[ -z "$TARGET_HOST" ]] && missing_params+=("--target-host")
[[ -z "$TARGET_DB" ]] && missing_params+=("--target-db")
[[ -z "$TARGET_USER" ]] && missing_params+=("--target-user")

if [[ ${#missing_params[@]} -gt 0 ]]; then
  log_error "Missing required parameters: ${missing_params[*]}"
  echo "Usage: $0 --source-host <host> --source-db <db> --source-user <user> --target-host <host> --target-db <db> --target-user <user>" >&2
  exit 1
fi

log_info "Starting database migration"
log_info "Source: ${SOURCE_USER}@${SOURCE_HOST}/${SOURCE_DB}"
log_info "Target: ${TARGET_USER}@${TARGET_HOST}/${TARGET_DB}"

# --- Step 1: Export from source using pg_dump ---
log_info "Exporting database from source..."
if ! pg_dump \
  --host="$SOURCE_HOST" \
  --dbname="$SOURCE_DB" \
  --username="$SOURCE_USER" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file="$DUMP_FILE"; then
  log_error "pg_dump failed. Source database is unmodified. Aborting migration."
  exit 1
fi
log_info "Database export completed successfully."

# --- Step 2: Import to target using pg_restore ---
log_info "Importing database to target..."
if ! pg_restore \
  --host="$TARGET_HOST" \
  --dbname="$TARGET_DB" \
  --username="$TARGET_USER" \
  --no-owner \
  --no-privileges \
  --clean \
  --if-exists \
  "$DUMP_FILE"; then
  log_error "pg_restore failed. Source database is unmodified. Check target database state."
  exit 1
fi
log_info "Database import completed successfully."

# --- Step 3: Verify row counts ---
log_info "Verifying row counts between source and target..."

# Get row counts from source
get_row_counts() {
  local host="$1"
  local db="$2"
  local user="$3"

  psql --host="$host" --dbname="$db" --username="$user" --tuples-only --no-align --field-separator='|' -c "
    SELECT schemaname || '.' || relname AS table_name, n_live_tup AS row_count
    FROM pg_stat_user_tables
    ORDER BY schemaname, relname;
  "
}

SOURCE_COUNTS=$(get_row_counts "$SOURCE_HOST" "$SOURCE_DB" "$SOURCE_USER")
TARGET_COUNTS=$(get_row_counts "$TARGET_HOST" "$TARGET_DB" "$TARGET_USER")

# Build JSON report and check for mismatches
mismatch_found=false
json_tables=""

# Parse source counts into associative array
declare -A source_map
while IFS='|' read -r table count; do
  [[ -z "$table" ]] && continue
  source_map["$table"]="$count"
done <<< "$SOURCE_COUNTS"

# Parse target counts into associative array
declare -A target_map
while IFS='|' read -r table count; do
  [[ -z "$table" ]] && continue
  target_map["$table"]="$count"
done <<< "$TARGET_COUNTS"

# Compare counts and build JSON entries
all_tables=$(echo "${!source_map[@]} ${!target_map[@]}" | tr ' ' '\n' | sort -u)

for table in $all_tables; do
  src_count="${source_map[$table]:-0}"
  tgt_count="${target_map[$table]:-0}"
  match="true"
  if [[ "$src_count" != "$tgt_count" ]]; then
    match="false"
    mismatch_found=true
  fi

  entry=$(printf '{"table":"%s","source_rows":%d,"target_rows":%d,"match":%s}' \
    "$table" "$src_count" "$tgt_count" "$match")

  if [[ -z "$json_tables" ]]; then
    json_tables="$entry"
  else
    json_tables="${json_tables},${entry}"
  fi
done

# --- Step 4: Output JSON report ---
if [[ "$mismatch_found" == "true" ]]; then
  status="FAILED"
else
  status="SUCCESS"
fi

json_report=$(printf '{"migration_status":"%s","source_host":"%s","source_db":"%s","target_host":"%s","target_db":"%s","tables":[%s]}' \
  "$status" "$SOURCE_HOST" "$SOURCE_DB" "$TARGET_HOST" "$TARGET_DB" "$json_tables")

# Output JSON report to stdout for logging
echo "$json_report"

if [[ "$mismatch_found" == "true" ]]; then
  log_error "Row count mismatch detected! Migration verification FAILED."
  exit 1
fi

log_info "Migration completed successfully. All row counts match."
exit 0
