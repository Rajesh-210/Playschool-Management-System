#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL backup to local directory + optional AWS S3 bucket
CONTAINER_NAME="${POSTGRES_CONTAINER:-playschool-postgres}"
DB_USER="${POSTGRES_USER:-playschool_user}"
DB_NAME="${POSTGRES_DB:-playschool_db}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/playschool}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
S3_BUCKET="${S3_BACKUP_BUCKET:-}"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/playschool_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "==> Dumping PostgreSQL database '${DB_NAME}' from container '${CONTAINER_NAME}'..."
docker exec "${CONTAINER_NAME}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists | gzip > "${BACKUP_FILE}"
echo "==> Saved local backup: ${BACKUP_FILE} ($(du -h "${BACKUP_FILE}" | cut -f1))"

if [ -n "${S3_BUCKET}" ]; then
  if ! command -v aws >/dev/null 2>&1; then
    echo "ERROR: aws CLI not found, cannot upload to s3://${S3_BUCKET}" >&2
    exit 1
  fi
  S3_PATH="s3://${S3_BUCKET}/playschool-backups/playschool_${TIMESTAMP}.sql.gz"
  echo "==> Uploading to ${S3_PATH}..."
  aws s3 cp "${BACKUP_FILE}" "${S3_PATH}" --sse AES256
  echo "==> S3 upload complete."
else
  echo "==> S3_BACKUP_BUCKET not set; skipping S3 upload."
fi

echo "==> Pruning local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "playschool_*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -delete
echo "==> Backup finished successfully."
