/**
 * Taktik motif tespiti. Motorun "en iyi hamle" verisini insanın anlayacağı
 * kavramlara (çatal, açmaz, korumasız taş, şah güvenliği...) çevirmek için kullanılır.
 * Kurallar bilinçli olarak basit ve açıklanabilirdir; yeni motif eklemek için
 * MotifKind'a bir değer ve detectMoveMotifs içine bir dedektör eklemek yeterlidir.
 */
import { Chess } from 'chess.js';
import { Board, PIECE_VALUE, coords, sq, type BoardPiece, type PieceType } from '../chess/board';
import { parseUci } from '../chess/notation';
import type { Color } from '../types';

export type MotifKind =
  | 'checkmate'
  | 'check'
  | 'capture'
  | 'fork'
  | 'pin'
  | 'discovered-attack'
  | 'promotion'
  | 'hangs-piece'
  | 'attacks-hanging'
  | 'weakens-king';

export interface MotifPiece {
  type: PieceType;
  square: string;
  color: Color;
}

export interface Motif {
  kind: MotifKind;
  /** Motifi yapan taş */
  actor?: MotifPiece;
  /** Hedef(ler) */
  targets: MotifPiece[];
}

const toMotifPiece = (p: BoardPiece): MotifPiece => ({ type: p.type, square: p.square, color: p.color });
const enemy = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/**
 * Taşı kârla alabilecek en değersiz rakip taş: ya geri alınamıyor ya da aldığından daha değersiz.
 * Açmazdaki taşlar ne alabilir ne de koruyabilir sayılır.
 */
export function hangingTo(board: Board, piece: BoardPiece): BoardPiece | undefined {
  if (piece.type === 'k') return undefined;
  return board
    .capturersOf(piece.square, enemy(piece.color))
    .sort((a, b) => PIECE_VALUE[a.type] - PIECE_VALUE[b.type])
    .find((a) => PIECE_VALUE[a.type] < PIECE_VALUE[piece.type] || board.moved(a.square, piece.square).capturersOf(piece.square, piece.color).length === 0);
}

/** Taş "asılı" mı: rakip onu kurallara uygun bir hamleyle kârlı biçimde alabiliyor. */
export function isHanging(board: Board, piece: BoardPiece): boolean {
  return !!hangingTo(board, piece);
}

export function hangingPieces(fen: string, color: Color): MotifPiece[] {
  const board = new Board(fen);
  return board.pieces(color).filter((p) => isHanging(board, p)).map(toMotifPiece);
}

/** Bir hamlenin kendisinin yarattığı motifleri bulur. */
export function detectMoveMotifs(fenBefore: string, uci: string): Motif[] {
  const chess = new Chess(fenBefore);
  let move;
  try {
    move = chess.move(parseUci(uci));
  } catch {
    return [];
  }
  const fenAfter = chess.fen();
  const before = new Board(fenBefore);
  const after = new Board(fenAfter);
  const me = move.color;
  const them = enemy(me);
  const actor = after.get(move.to)!;
  const motifs: Motif[] = [];

  if (chess.isCheckmate()) motifs.push({ kind: 'checkmate', actor: toMotifPiece(actor), targets: [] });
  else if (chess.inCheck()) motifs.push({ kind: 'check', actor: toMotifPiece(actor), targets: [toMotifPiece(after.king(them)!)] });

  if (move.captured) {
    motifs.push({
      kind: 'capture',
      actor: toMotifPiece(actor),
      targets: [{ type: move.captured as PieceType, square: move.to, color: them }],
    });
  }
  if (move.promotion) motifs.push({ kind: 'promotion', actor: toMotifPiece(actor), targets: [] });

  // Çatal: hamle yapan taş aynı anda iki veya daha fazla "değerli" hedefe saldırıyor.
  const forkTargets = valuableTargets(after, actor);
  if (forkTargets.length >= 2) motifs.push({ kind: 'fork', actor: toMotifPiece(actor), targets: forkTargets.map(toMotifPiece) });

  // Açmaz: hamle yapan uzun menzilli taş, bir rakip taşı arkasındaki daha değerli taşa (veya şaha) bağlıyor.
  for (const pin of pinsBy(after, actor)) motifs.push(pin);

  // Açarak saldırı: hamle sonrası başka bir taşımız yeni bir değerli hedefe saldırmaya başladıysa.
  for (const p of after.pieces(me)) {
    if (p.square === move.to || !['b', 'r', 'q'].includes(p.type)) continue;
    // Hedefler yerinden oynamadığı için yeni saldırı ancak hattın açılmasıyla oluşur.
    const newTargets = valuableTargets(after, p).filter((t) => !before.attacksFrom(p.square).includes(t.square));
    if (newTargets.length > 0) {
      motifs.push({ kind: 'discovered-attack', actor: toMotifPiece(p), targets: newTargets.map(toMotifPiece) });
    }
  }

  // Asılı bırakılan taşlar: hamleden önce güvende olup sonra asılı kalan kendi taşlarımız.
  const hangingBefore = new Set(before.pieces(me).filter((p) => isHanging(before, p)).map((p) => p.square));
  // Eşit/kazançlı bir alışverişte alan taşın "asılı" görünmesi normaldir; onu saymayız.
  const fairTrade = !!move.captured && PIECE_VALUE[move.captured as PieceType] >= PIECE_VALUE[move.piece as PieceType];
  const newlyHanging = after
    .pieces(me)
    .filter((p) => !(fairTrade && p.square === move.to))
    .filter((p) => isHanging(after, p) && !hangingBefore.has(p.square === move.to ? move.from : p.square));
  if (newlyHanging.length > 0) motifs.push({ kind: 'hangs-piece', targets: newlyHanging.map(toMotifPiece) });

  // Rakibin korumasız taşına saldırı (çatal değilse)
  const hangingEnemyAttacked = after
    .pieces(them)
    .filter((p) => isHanging(after, p) && after.capturersOf(p.square, me).some((a) => a.square === move.to));
  if (hangingEnemyAttacked.length > 0 && forkTargets.length < 2 && !move.captured) {
    motifs.push({ kind: 'attacks-hanging', actor: toMotifPiece(actor), targets: hangingEnemyAttacked.map(toMotifPiece) });
  }

  if (weakensKing(before, move.from, move.piece as PieceType, me)) {
    motifs.push({ kind: 'weakens-king', targets: [toMotifPiece(after.king(me)!)] });
  }

  return motifs;
}

/** Saldırılan rakip taşlardan "kazanılabilir" olanlar: şah, daha değerli taşlar veya korumasızlar. */
function valuableTargets(board: Board, attacker: BoardPiece): BoardPiece[] {
  const them = enemy(attacker.color);
  // Saldıran taş kendisi kolayca alınabiliyorsa (korumasız ve saldırı altında) çatal tehdidi zayıftır,
  // ama şah çekiyorsa yine geçerlidir. Basit tutmak için sadece hedefleri değerlendiriyoruz.
  return board
    .attacksFrom(attacker.square)
    .map((s) => board.get(s))
    .filter((p): p is BoardPiece => !!p && p.color === them)
    .filter(
      (p) =>
        p.type === 'k' ||
        PIECE_VALUE[p.type] > PIECE_VALUE[attacker.type] ||
        board.attackersOf(p.square, them).length === 0,
    );
}

const LINE_DIRS: Record<'b' | 'r' | 'q', [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
};

function pinsBy(board: Board, piece: BoardPiece): Motif[] {
  if (piece.type !== 'b' && piece.type !== 'r' && piece.type !== 'q') return [];
  const [f0, r0] = coords(piece.square);
  const out: Motif[] = [];
  for (const [df, dr] of LINE_DIRS[piece.type]) {
    let f = f0 + df;
    let r = r0 + dr;
    let first: BoardPiece | undefined;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      const p = board.get(sq(f, r));
      if (p) {
        if (p.color === piece.color) break;
        if (!first) first = p;
        else {
          if (p.type === 'k' || PIECE_VALUE[p.type] > PIECE_VALUE[first.type]) {
            out.push({ kind: 'pin', actor: toMotifPiece(piece), targets: [toMotifPiece(first), toMotifPiece(p)] });
          }
          break;
        }
      }
      f += df;
      r += dr;
    }
  }
  return out;
}

/** Rok yapmış şahın önündeki piyon kalkanından piyon oynatmak. */
function weakensKing(before: Board, from: string, piece: PieceType, color: Color): boolean {
  if (piece !== 'p') return false;
  const king = before.king(color);
  if (!king) return false;
  const [kf, kr] = coords(king.square);
  const homeRank = color === 'w' ? 0 : 7;
  if (kr !== homeRank || (kf > 2 && kf < 6)) return false; // şah merkezdeyse kalkan kavramı zayıf
  const [pf, pr] = coords(from);
  const shieldRank = color === 'w' ? 1 : 6;
  return Math.abs(pf - kf) <= 1 && pr === shieldRank;
}

/** Fedanın net bedeli en az bu kadar olmalı (piyon birimi): kaliteyi (kale-fil) sayar, piyon gambitini saymaz. */
const SACRIFICE_MIN_COST = 2;

/** Sıradaki taraf karede alışverişe girerse net kazancı; istemezse almaz (0). Yalnız yasal hamleler. */
function exchangeGain(chess: Chess, square: string): number {
  const captures = chess.moves({ verbose: true }).filter((m) => m.captured && m.to === square);
  if (!captures.length) return 0;
  const cheapest = captures.reduce((a, b) => (PIECE_VALUE[b.piece as PieceType] < PIECE_VALUE[a.piece as PieceType] ? b : a));
  chess.move(cheapest);
  const gain = PIECE_VALUE[cheapest.captured as PieceType] - exchangeGain(chess, square);
  chess.undo();
  return Math.max(0, gain);
}

/** Sıradaki tarafın hemen yapabileceği en kârlı alış. */
function bestCapture(chess: Chess): number {
  const squares = new Set(chess.moves({ verbose: true }).filter((m) => m.captured).map((m) => m.to));
  return Math.max(0, ...[...squares].map((s) => exchangeGain(chess, s)));
}

/**
 * Taş fedası mı? Hamle yeni bir taşı (at/fil ve üstü) açıkta bırakmalı, rakip onu YASAL olarak alabilmeli ve
 * alınca karşılığı hemen geri gelmemeli. Şunlar feda değildir: alacak taş açmazda (şaha: yasal değil; vezire:
 * arkasındaki vezir düşer), eşit değişim, geri alma. Piyon fedaları (gambitler) sayılmaz.
 */
export function isSacrifice(fenBefore: string, uci: string): boolean {
  const offered = new Set(detectMoveMotifs(fenBefore, uci).find((m) => m.kind === 'hangs-piece')?.targets.filter((t) => PIECE_VALUE[t.type] >= 3).map((t) => t.square));
  if (!offered.size) return false;
  const chess = new Chess(fenBefore);
  const won = chess.move(parseUci(uci)).captured;
  const paidBack = won ? PIECE_VALUE[won as PieceType] : 0;
  return chess
    .moves({ verbose: true })
    .filter((m) => m.captured && offered.has(m.to))
    .some((m) => {
      chess.move(m);
      const regain = bestCapture(chess);
      chess.undo();
      return PIECE_VALUE[m.captured as PieceType] - paidBack - (regain >= 2 ? regain : 0) >= SACRIFICE_MIN_COST;
    });
}

/** Bir varyantı oynatarak materyal değişimini hesaplar (hamleyi yapan taraf açısından, piyon birimi). */
export function materialSwing(fen: string, pv: string[], perspective: Color): number {
  const chess = new Chess(fen);
  const start = new Board(fen).materialBalance();
  for (const uci of pv) {
    try {
      chess.move(parseUci(uci));
    } catch {
      break;
    }
  }
  const diff = new Board(chess.fen()).materialBalance() - start;
  return perspective === 'w' ? diff : -diff;
}
