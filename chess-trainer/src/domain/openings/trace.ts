/**
 * Kullanıcının oyunlarını açılış kataloğuna bağlar (internetsiz):
 * hangi açılış oynandı, kitaptan hangi hamlede ve kim çıktı, kitapta ne vardı.
 */
import { Chess } from 'chess.js';
import { positionHash } from '../chess/positionHash';
import { moveToUci } from '../chess/notation';
import type { Color, GameRecord, UserOutcome } from '../types';
import type { OpeningCatalog } from './catalog';

export const TRACE_PLIES = 30;

export interface OpeningTrace {
  gameId: string;
  profileId: string;
  color: Color;
  outcome: UserOutcome;
  playedAt: number;
  /** Kitapta en son ulaşılan pozisyonun katalogdaki hamle dizisi */
  bookMoves: string[];
  /** Kitapta kalınan yarım hamle sayısı */
  bookPly: number;
  /** Kitap dışı ilk hamle; oyun kitapta bittiyse yok */
  left?: { ply: number; san: string; uci: string; by: Color };
}

/** PGN'in sadece ilk hamlelerini oynatır (tüm oyunu çözümlemek binlerce oyunda yavaş kalır). */
export function firstMoves(pgn: string, max: number): { san: string; uci: string; fen: string }[] {
  const body = pgn.replace(/^\s*\[[^\n]*\]\s*$/gm, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/\$\d+/g, ' ');
  if (body.includes('(')) return []; // iç içe varyantlı PGN: çağıran atlar
  const chess = new Chess();
  const out: { san: string; uci: string; fen: string }[] = [];
  for (const token of body.split(/\s+/)) {
    const san = token.replace(/^\d+\.+/, '');
    if (!san || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(san)) continue;
    if (out.length >= max) break;
    try {
      const m = chess.move(san);
      out.push({ san: m.san, uci: moveToUci(m), fen: m.after });
    } catch {
      break;
    }
  }
  return out;
}

export function traceOpening(game: GameRecord, catalog: OpeningCatalog): OpeningTrace | null {
  if (/\[(FEN|SetUp) "/.test(game.pgn)) return null;
  const moves = firstMoves(game.pgn, TRACE_PLIES);
  if (!moves.length) return null;
  let node = catalog.node(0);
  let bookPly = 0;
  // En son kitap pozisyonunu ara: arada kitap dışı sıra olsa da aynı pozisyona dönülmüş olabilir (transpozisyon)
  moves.forEach((m, i) => {
    const same = catalog.children(node.id).find((c) => bookPly === i && c.uci === m.uci);
    const hit = same ?? catalog.byPosition(positionHash(m.fen));
    if (hit) {
      node = hit;
      bookPly = i + 1;
    }
  });
  const next = moves[bookPly];
  return {
    gameId: game.id, profileId: game.profileId, color: game.userColor, outcome: game.outcome, playedAt: game.playedAt,
    bookMoves: catalog.moves(node.id), bookPly,
    left: next && { ply: bookPly + 1, san: next.san, uci: next.uci, by: bookPly % 2 === 0 ? 'w' : 'b' },
  };
}

export interface PlayedOpening {
  key: string;
  color: Color;
  family: string;
  eco: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  /** En yeni oyundan eskiye */
  traces: OpeningTrace[];
  /** SENİN kitaptan en sık çıktığın yer */
  exit?: { bookMoves: string[]; ply: number; san: string; times: number; losses: number; gameId: string };
}

/** Oyunları renk + açılış ailesine göre gruplar; önce en çok puan kaybettirenler. */
export function playedOpenings(traces: OpeningTrace[], catalog: OpeningCatalog): PlayedOpening[] {
  const groups = new Map<string, PlayedOpening>();
  for (const t of [...traces].sort((a, b) => b.playedAt - a.playedAt)) {
    const node = catalog.find(t.bookMoves);
    const name = node && catalog.nameAt(node.id);
    if (!name) continue;
    const key = `${t.color}|${name.family}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, color: t.color, family: name.family, eco: name.eco, games: 0, wins: 0, draws: 0, losses: 0, traces: [] }));
    g.games++;
    if (t.outcome === 'win') g.wins++;
    else if (t.outcome === 'loss') g.losses++;
    else if (t.outcome === 'draw') g.draws++;
    g.traces.push(t);
  }
  for (const g of groups.values()) {
    const exits = new Map<string, NonNullable<PlayedOpening['exit']>>();
    for (const t of g.traces) {
      if (!t.left || t.left.by !== t.color) continue;
      const k = `${t.bookMoves.join(' ')}|${t.left.uci}`;
      const e = exits.get(k) ?? { bookMoves: t.bookMoves, ply: t.left.ply, san: t.left.san, times: 0, losses: 0, gameId: t.gameId };
      e.times++;
      if (t.outcome === 'loss') e.losses++;
      exits.set(k, e);
    }
    g.exit = [...exits.values()].sort((a, b) => b.times - a.times || b.losses - a.losses || a.ply - b.ply)[0];
  }
  return [...groups.values()].sort((a, b) => b.losses - a.losses || b.games - a.games);
}
