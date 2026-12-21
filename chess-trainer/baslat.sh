#!/usr/bin/env bash
# macOS / Linux başlatıcı: güncelle, gerekiyorsa kur, eski sürümü kapat, derle ve uygulama penceresini aç
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js bulunamadı. https://nodejs.org adresinden LTS sürümünü kurun."
  exit 1
fi
exec node scripts/launch.mjs
