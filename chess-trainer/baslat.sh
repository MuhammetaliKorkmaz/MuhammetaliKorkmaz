#!/usr/bin/env bash
# macOS / Linux başlatıcı
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js bulunamadı. https://nodejs.org adresinden LTS sürümünü kurun."
  exit 1
fi
[ -d node_modules ] || { echo "İlk kurulum yapılıyor..."; npm install; }
echo "Satranç Antrenörü başlatılıyor: http://localhost:5180"
npm start
