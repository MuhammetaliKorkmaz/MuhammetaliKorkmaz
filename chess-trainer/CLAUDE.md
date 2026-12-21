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
- Açıklamaların ana kaynağı hazır cümle bankasıdır (`src/i18n/phrases.tr.ts`); Claude isteğe bağlı bir ektir, uygulama onsuz tam çalışmalı.
- Dil modeli hamle hesaplamaz: sadece `MoveInsight` verisini anlatır. Yeni açıklama özelliği önce `MoveInsight`'a veri olarak eklenir.
- Dexie şeması değişirse `storage/db.ts` içinde `version()` artır.
- Port 5180 sabit kalmalı (IndexedDB verisi origin'e bağlı).
- Domain mantığına eklenen her şey için `*.test.ts` yaz.
