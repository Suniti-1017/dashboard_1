#!/usr/bin/env bash
# Usage: ./scripts/restore.sh ./backups/20260101-120000
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -eq 1 ] || { echo "Usage: $0 <backup-folder>"; exit 1; }
set -a; [ -f .env ] && . ./.env; set +a
read -r -p "This REPLACES the current database and files. Type YES to continue: " ok
[ "$ok" = "YES" ] || exit 1
mongorestore --uri="$MONGO_URI" --archive="$1/db.archive.gz" --gzip --drop
mkdir -p "${STORAGE_DIR:-./storage}"
tar -xzf "$1/files.tar.gz" -C "${STORAGE_DIR:-./storage}"
echo "Restore complete."
