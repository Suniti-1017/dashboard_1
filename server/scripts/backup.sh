#!/usr/bin/env bash
# Usage: ./scripts/backup.sh   (run from the server/ folder)
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; [ -f .env ] && . ./.env; set +a
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="${BACKUP_DIR:-./backups}/$STAMP"
mkdir -p "$OUT"
mongodump --uri="$MONGO_URI" --archive="$OUT/db.archive.gz" --gzip
tar -czf "$OUT/files.tar.gz" -C "${STORAGE_DIR:-./storage}" files
echo "Backup written to $OUT"
