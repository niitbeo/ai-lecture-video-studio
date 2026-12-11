#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=========================================="
echo "  AI Lecture Video Studio (Port 3100)"
echo "=========================================="

if ! command -v node >/dev/null 2>&1; then
  echo "Lỗi: Chưa cài Node.js (>= 20)."
  exit 1
fi
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Lỗi: Chưa cài FFmpeg (chạy: brew install ffmpeg)."
  exit 1
fi
if ! command -v pnpm >/dev/null 2>&1; then
  echo "Lỗi: Chưa cài pnpm (chạy: npm install -g pnpm)."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Đang cài đặt thư viện..."
  pnpm install
fi

if [ ! -d ".next" ]; then
  echo "Đang build bản chạy ổn định..."
  pnpm build
fi

echo "Đang mở AI Lecture Video Studio tại http://localhost:3100 ..."
exec pnpm start
