import { Chess, type Move } from 'chess.js';
import type { Color } from '../types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface ParsedMove {
  ply: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
}

export interface ParsedGame {
  headers: Record<string, string>;
  startFen: string;
  moves: ParsedMove[];
}

export function moveToUci(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

export function parseUci(uci: string): { from: string; to: string; promotion?: string } {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci.slice(4, 5) : undefined,
  };
}

/** PGN'i çözümler. Geçersizse hata fırlatır. */
export function parsePgn(pgn: string): ParsedGame {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const headers = chess.getHeaders();
  const history = chess.history({ verbose: true });
  const startFen = history[0]?.before ?? headers['FEN'] ?? START_FEN;
  const moves: ParsedMove[] = history.map((m, i) => ({
    ply: i + 1,
    color: m.color,
    san: m.san,
    uci: moveToUci(m),
    fenBefore: m.before,
    fenAfter: m.after,
  }));
  return { headers, startFen, moves };
}

/** Verilen pozisyonda UCI hamlesini uygular; geçersizse null. */
export function applyUci(fen: string, uci: string): { san: string; fen: string; move: Move } | null {
  const chess = new Chess(fen);
  try {
    const move = chess.move(parseUci(uci));
    return { san: move.san, fen: chess.fen(), move };
  } catch {
    return null;
  }
}

/** UCI varyantını SAN listesine çevirir. Geçersiz hamleye gelince durur. */
export function pvToSan(fen: string, pv: string[]): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv) {
    try {
      out.push(chess.move(parseUci(uci)).san);
    } catch {
      break;
    }
  }
  return out;
}

/** "12. Nf3 Nc6 13. Bb5" biçiminde numaralı varyant metni. */
export function formatLine(fen: string, sans: string[]): string {
  const parts = fen.split(' ');
  let moveNo = Number(parts[5] ?? 1);
  let white = parts[1] !== 'b';
  const out: string[] = [];
  sans.forEach((san, i) => {
    if (white) out.push(`${moveNo}.${san}`);
    else {
      out.push(i === 0 ? `${moveNo}...${san}` : san);
      moveNo++;
    }
    white = !white;
  });
  return out.join(' ');
}

export function sideToMove(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

/** Transpozisyonları birleştirmek için hamle sayaçları olmadan FEN anahtarı. */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

export function opposite(c: Color): Color {
  return c === 'w' ? 'b' : 'w';
}

/** Hamle numarası gösterimi: ply 1 → "1.", ply 2 → "1..." */
export function moveNumberLabel(ply: number): string {
  const n = Math.ceil(ply / 2);
  return ply % 2 === 1 ? `${n}.` : `${n}...`;
}
