#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ -f .env.local ]; then
  set -a
  # shellcheck disable=SC1091
  source .env.local
  set +a
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: Thiếu biến DATABASE_URL (hãy khai báo trong .env.local hoặc export DATABASE_URL)."
  exit 1
fi

echo "1/3 Khôi phục cơ sở dữ liệu bài giảng vào PostgreSQL..."
gzip -dc backups/lectures-db.sql.gz | psql "$DATABASE_URL" -v ON_ERROR_STOP=1 >/dev/null

echo "2/3 Giải nén ảnh học liệu vào data/assets/..."
mkdir -p data
tar -xzf backups/lectures-assets.tar.gz -C data

if [ -f backups/lectures-tts-cache-2026-12-16.tar.gz ]; then
  echo "3/3 Giải nén kho giọng đọc MP3 vào data/tts-cache/..."
  tar -xzf backups/lectures-tts-cache-2026-12-16.tar.gz -C data
else
  echo "3/3 Bỏ qua kho MP3 (chưa tải backups/lectures-tts-cache-2026-12-16.tar.gz từ GitHub Release)."
  echo "    Tải kèm 591 file giọng đọc: gh release download v2026.12.16-data -D backups && bash scripts/restore-lectures-db.sh"
fi

echo "Hoàn tất khôi phục kho bài giảng!"
