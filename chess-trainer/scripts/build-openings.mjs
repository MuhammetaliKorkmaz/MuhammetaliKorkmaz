// ECO açılış veritabanını derler: lichess-org/chess-openings (CC0) TSV dosyaları → src/data/openings.json
//   git clone --depth 1 https://github.com/lichess-org/chess-openings /bir/yer
//   npm run openings -- /bir/yer
// Çıktı: { source, nodes: [[ebeveyn, uci, san, pozisyonÖzeti], ...], openings: [[eco, ad, düğüm], ...] }
// Düğüm 0 başlangıç pozisyonudur (listede yer almaz; ilk satır düğüm 1'dir).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Chess } from 'chess.js';
import { positionHash } from '../src/domain/chess/positionHash.ts';

const dir = process.argv[2];
if (!dir) throw new Error('Kullanım: npm run openings -- <chess-openings klasörü>');
const nodes = [];
const openings = [];
const index = new Map(); // "ebeveyn uci" -> düğüm

for (const file of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(join(dir, `${file}.tsv`), 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const chess = new Chess();
    let at = 0;
    for (const san of pgn.split(/\s+/).filter((t) => !/^\d+\.+$/.test(t))) {
      const m = chess.move(san);
      const uci = m.from + m.to + (m.promotion ?? '');
      const key = `${at} ${uci}`;
      if (!index.has(key)) {
        nodes.push([at, uci, m.san, positionHash(chess.fen())]);
        index.set(key, nodes.length);
      }
      at = index.get(key);
    }
    openings.push([eco, name, at]);
  }
}
let rev = '';
try { rev = execFileSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* git yoksa sürüm yazılmaz */ }
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'openings.json');
writeFileSync(out, JSON.stringify({ source: `lichess-org/chess-openings@${rev} (CC0-1.0)`, nodes, openings }));
console.log(`${openings.length} açılış, ${nodes.length} pozisyon → ${out}`);
