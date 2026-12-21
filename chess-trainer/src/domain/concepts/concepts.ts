/**
 * Konumsal (stratejik) kavram tespiti.
 * Taktik motifler "ne kazanılıyor/kaybediliyor" sorusunu cevaplar; kavramlar ise
 * "hangi satranç prensibine uyuluyor/aykırı davranılıyor" sorusunu:
 * gelişim, rok, merkez, piyon yapısı, açık hatlar, taş aktivitesi, değişim kararları...
 * Bu sayede taktik olmayan hatalar da dil modeline ihtiyaç duymadan açıklanabilir.
 *
 * Yeni kavram eklemek: ConceptKind'a değer ekle, detectConcepts içine kuralı yaz,
 * i18n/phrases.tr.ts içindeki CONCEPT_PHRASES'e cümlesini ekle.
 */
import { Chess } from 'chess.js';
import { Board, PIECE_VALUE, coords, type PieceType } from '../chess/board';
import { parseUci } from '../chess/notation';
import type { Color } from '../types';

export type ConceptKind =
  | 'develops'
  | 'castles'
  | 'loses-castling'
  | 'center-pawn'
  | 'early-queen'
  | 'moves-developed-piece'
  | 'doubled-pawns'
  | 'isolated-pawn'
  | 'passed-pawn'
  | 'rook-open-file'
  | 'knight-rim'
  | 'trade-when-ahead'
  | 'trade-when-behind'
  | 'king-activity'
  | 'activity-up'
  | 'activity-down';

export type Polarity = 'good' | 'bad';

export interface Concept {
  kind: ConceptKind;
  polarity: Polarity;
  piece?: PieceType;
  square?: string;
}

export interface ConceptContext {
  /** Hamlenin yarım hamle numarası (1 = beyazın ilk hamlesi) */
  ply: number;
  phase: 'opening' | 'middlegame' | 'endgame';
}

const START_SQUARES: Record<Color, Partial<Record<PieceType, string[]>>> = {
  w: { n: ['b1', 'g1'], b: ['c1', 'f1'], q: ['d1'] },
  b: { n: ['b8', 'g8'], b: ['c8', 'f8'], q: ['d8'] },
};

/** Henüz gelişmemiş (başlangıç karesindeki) hafif taş sayısı. */
export function undevelopedMinors(board: Board, color: Color): number {
  return (['n', 'b'] as const).reduce(
    (n, t) => n + START_SQUARES[color][t]!.filter((s) => board.get(s)?.type === t && board.get(s)?.color === color).length,
    0,
  );
}

/** Piyon ve şah dışındaki taşların saldırdığı kare sayısı — kaba bir "aktivite" ölçüsü. */
export function activity(board: Board, color: Color): number {
  return board
    .pieces(color)
    .filter((p) => p.type !== 'p' && p.type !== 'k')
    .reduce((n, p) => n + board.attacksFrom(p.square).filter((s) => board.get(s)?.color !== color).length, 0);
}

function pawnFiles(board: Board, color: Color): number[] {
  return board.pieces(color).filter((p) => p.type === 'p').map((p) => coords(p.square)[0]);
}

function countDoubled(board: Board, color: Color): number {
  const files = pawnFiles(board, color);
  return files.length - new Set(files).size;
}

function countIsolated(board: Board, color: Color): number {
  const files = pawnFiles(board, color);
  const set = new Set(files);
  return files.filter((f) => !set.has(f - 1) && !set.has(f + 1)).length;
}

export function isPassed(board: Board, square: string, color: Color): boolean {
  const [f, r] = coords(square);
  const enemyPawns = board.pieces(color === 'w' ? 'b' : 'w').filter((p) => p.type === 'p');
  return !enemyPawns.some((p) => {
    const [pf, pr] = coords(p.square);
    return Math.abs(pf - f) <= 1 && (color === 'w' ? pr > r : pr < r);
  });
}

function fileHasPawn(board: Board, file: number, color?: Color): boolean {
  return board.pieces(color).some((p) => p.type === 'p' && coords(p.square)[0] === file);
}

function centerDistance(square: string): number {
  const [f, r] = coords(square);
  return Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
}

/** Bir hamlenin konumsal kavramlarını bulur. */
export function detectConcepts(fenBefore: string, uci: string, ctx: ConceptContext): Concept[] {
  const chess = new Chess(fenBefore);
  let move;
  try {
    move = chess.move(parseUci(uci));
  } catch {
    return [];
  }
  const me = move.color;
  const them: Color = me === 'w' ? 'b' : 'w';
  const before = new Board(fenBefore);
  const after = new Board(chess.fen());
  const type = move.piece as PieceType;
  const [, fromRank] = coords(move.from);
  const [toFile] = coords(move.to);
  const out: Concept[] = [];
  const add = (kind: ConceptKind, polarity: Polarity) => out.push({ kind, polarity, piece: type, square: move.to });
  const earlyGame = ctx.phase === 'opening';

  // Rok
  if (move.isKingsideCastle() || move.isQueensideCastle()) add('castles', 'good');
  else if (ctx.phase !== 'endgame' && (type === 'k' || type === 'r')) {
    // Rok hakkı (en az bir taraf için) kayboluyor mu? Şah altındaysak zorunlu olabilir; saymayız.
    const rightsOf = (fen: string) => (fen.split(' ')[2] ?? '-').split('').filter((c) => (me === 'w' ? /[KQ]/ : /[kq]/).test(c)).length;
    const inCheckBefore = !!before.king(me) && before.attackersOf(before.king(me)!.square, them).length > 0;
    if (rightsOf(chess.fen()) < rightsOf(fenBefore) && !inCheckBefore) add('loses-castling', 'bad');
  }

  if (earlyGame) {
    // Gelişim: hafif taş ilk kez arka sıradan çıkıyor
    if ((type === 'n' || type === 'b') && START_SQUARES[me][type]!.includes(move.from)) add('develops', 'good');
    // Merkez piyonu
    if (type === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(move.to) && fromRank !== coords(move.to)[1]) add('center-pawn', 'good');
    const undeveloped = undevelopedMinors(before, me);
    // Erken vezir
    if (type === 'q' && ctx.ply <= 14 && undeveloped >= 2 && !move.captured) add('early-queen', 'bad');
    // Aynı taşı tekrar oynamak (gelişim bitmeden)
    if ((type === 'n' || type === 'b') && !START_SQUARES[me][type]!.includes(move.from) && undeveloped >= 2 && !move.captured && !move.san.includes('+')) {
      add('moves-developed-piece', 'bad');
    }
  }

  // Kenardaki at
  if (type === 'n' && ctx.phase !== 'endgame' && (toFile === 0 || toFile === 7) && !move.captured) add('knight-rim', 'bad');

  // Piyon yapısı
  if (countDoubled(after, me) > countDoubled(before, me)) add('doubled-pawns', 'bad');
  if (countIsolated(after, me) > countIsolated(before, me)) add('isolated-pawn', 'bad');
  if (type === 'p' && isPassed(after, move.to, me) && ctx.phase !== 'opening') add('passed-pawn', 'good');

  // Açık / yarı açık hatta kale
  if (type === 'r' && !fileHasPawn(after, toFile, me) && coords(move.from)[0] !== toFile) add('rook-open-file', 'good');

  // Değişim kararları (eşit değerde taş değişimi)
  if (move.captured && PIECE_VALUE[move.captured as PieceType] === PIECE_VALUE[type] && type !== 'p') {
    const balance = (me === 'w' ? 1 : -1) * before.materialBalance();
    if (balance >= 2) add('trade-when-ahead', 'good');
    else if (balance <= -2) add('trade-when-behind', 'bad');
  }

  // Oyun sonunda şah aktivitesi
  if (type === 'k' && ctx.phase === 'endgame' && centerDistance(move.to) < centerDistance(move.from)) add('king-activity', 'good');

  // Genel aktivite değişimi (yeterince büyükse)
  const delta = activity(after, me) - activity(before, me);
  if (delta >= 6) add('activity-up', 'good');
  else if (delta <= -6 && !move.captured) add('activity-down', 'bad');

  return out;
}
