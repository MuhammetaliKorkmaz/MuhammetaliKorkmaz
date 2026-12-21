# Claude Code notları — Satranç Antrenörü

Kişisel satranç çalışma uygulaması (React + TypeScript + Vite). Arayüz ve kullanıcıya dönük metinler Türkçe.
Öncelik: kullanıcının ve kardeşinin bilgisayarında yerel çalışmak (`npm start`, port 5180). Web yayını sonraki iş.

## Komutlar
- `npm test` — vitest (gerçek Stockfish ile uçtan uca test dahil, Node'da `stockfish` paketiyle)
- `npm run typecheck`, `npm run build`, `npm run dev`

## Kurallar
- Katmanlar: `domain` (saf, yan etkisiz) ← `application` ← `features`/`ui`. `services` portları (`domain/ports.ts`) uygular.
  `domain` içinde React, DOM, fetch veya Dexie kullanma.
- Skorlar her zaman BEYAZ açısından saklanır (`Score`); taraf açısı için `winPercentFor(score, color)`.
- Açıklamalar SADECE hazır cümle bankasından (`src/i18n/phrases.tr.ts`) üretilir. Kullanıcı isteğiyle Claude/LLM API'si
  kaldırıldı; dış yapay zekâ servisi veya API anahtarı gerektiren özellik ekleme.
- Yeni açıklama özelliği önce `MoveInsight`'a veri olarak eklenir, sonra `templateExplainer.ts` + `phrases.tr.ts`.
- Dexie şeması değişirse `storage/db.ts` içinde `version()` artır.
- Port 5180 sabit kalmalı (IndexedDB verisi origin'e bağlı).
- Başlatıcı: `Baslat.bat`/`baslat.sh` → `scripts/launch.mjs` (fetch, yönetilen dosyaları geri al, kullanıcı değişikliklerini stash, ff-merge/reset, stash pop; gerekirse npm ci, eski sunucuyu kapat, derle, uygulama penceresinde aç).
- Domain mantığına eklenen her şey için `*.test.ts` yaz.
