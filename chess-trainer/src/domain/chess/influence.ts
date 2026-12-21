/**
 * Taş etkileşimi: hangi taş nereyi kontrol ediyor, neyi tehdit ediyor, neyi koruyor?
 * Tahtadaki görsel katmanlar (parlayan hatlar, tehdit okları) bu fonksiyonlardan beslenir.
 */
import { Chess } from 'chess.js';
import { Board, PIECE_VALUE } from './board';
import { parseUci } from './notation';
import { isHanging } from '../motifs/motifs';
import type { Color } from '../types';

export interface Influence {
  /** Saldırılan rakip taşların kareleri */
  threats: string[];
  /** Korunan kendi taşlarının kareleri */
  defends: string[];
  /** Kontrol edilen boş kareler */
  controls: string[];
}

const empty = (): Influence => ({ threats: [], defends: [], controls: [] });

function split(board: Board, color: Color, squares: Iterable<string>): Influence {
  const out = empty();
  for (const s of squares) {
    const p = board.get(s);
    if (!p) out.controls.push(s);
    else if (p.color === color) out.defends.push(s);
    else out.threats.push(s);
  }
  return out;
}

/** Bir karedeki taşın etki alanı. */
export function pieceInfluence(fen: string, square: string): Influence {
  const board = new Board(fen);
  const piece = board.get(square);
  if (!piece) return empty();
  return split(board, piece.color, board.attacksFrom(square));
}

export interface MoveInfluence {
  /** Hamle yapan taşın yeni karesindeki etki alanı */
  piece: Influence;
  /** Hamle yapan tarafın DİĞER taşlarının yeni açılan hatları (ör. piyon çekilince filin çaprazı) */
  opened: Influence;
  /** Rakibin bu hamleyle açılan hatları (ör. kendi piyonunu oynayınca rakip filin şaha bakması) */
  opponentOpened: Influence;
  /** Hamleden sonra yeni asılı kalan kendi taşları */
  exposed: string[];
  /** Hamleden sonra yeni asılı kalan rakip taşları */
  targets: string[];
}

function newlyAttacked(before: Board, after: Board, color: Color, skip?: string): Set<string> {
  const out = new Set<string>();
  for (const p of after.pieces(color)) {
    if (p.square === skip || !['b', 'r', 'q'].includes(p.type)) continue;
    // Taş yerinde duruyorsa (aynı kare, aynı taş) yeni kontrol ettiği kareler = hattın açılması
    const prev = before.get(p.square);
    if (!prev || prev.type !== p.type || prev.color !== p.color) continue;
    const old = new Set(before.attacksFrom(p.square));
    for (const s of after.attacksFrom(p.square)) if (!old.has(s)) out.add(s);
  }
  return out;
}

export function moveInfluence(fenBefore: string, uci: string): MoveInfluence | null {
  const chess = new Chess(fenBefore);
  let move;
  try {
    move = chess.move(parseUci(uci));
  } catch {
    return null;
  }
  const me = move.color;
  const them: Color = me === 'w' ? 'b' : 'w';
  const before = new Board(fenBefore);
  const after = new Board(chess.fen());

  const hangingBefore = (c: Color) => new Set(before.pieces(c).filter((p) => isHanging(before, p)).map((p) => p.square));
  const hb = { [me]: hangingBefore(me), [them]: hangingBefore(them) } as Record<Color, Set<string>>;

  return {
    piece: split(after, me, after.attacksFrom(move.to)),
    opened: split(after, me, newlyAttacked(before, after, me, move.to)),
    opponentOpened: split(after, them, newlyAttacked(before, after, them)),
    exposed: after
      .pieces(me)
      .filter((p) => isHanging(after, p) && !hb[me].has(p.square === move.to ? move.from : p.square))
      .map((p) => p.square),
    targets: after.pieces(them).filter((p) => isHanging(after, p) && !hb[them].has(p.square)).map((p) => p.square),
  };
}

export interface ThreatArrow {
  from: string;
  to: string;
  /** Tehdit altındaki taşın sahibi */
  victim: Color;
}

/**
 * Asılı taşlara yönelik saldırılar: her asılı taş için en ucuz saldıran taştan bir ok.
 * Hem "senin taşın tehlikede" hem "rakibin taşını alabilirsin" bilgisini verir.
 */
export function threatArrows(fen: string): ThreatArrow[] {
  const board = new Board(fen);
  const out: ThreatArrow[] = [];
  for (const p of board.pieces()) {
    if (!isHanging(board, p)) continue;
    const attackers = board.attackersOf(p.square, p.color === 'w' ? 'b' : 'w');
    const cheapest = attackers.sort((a, b) => PIECE_VALUE[a.type] - PIECE_VALUE[b.type])[0];
    if (cheapest) out.push({ from: cheapest.square, to: p.square, victim: p.color });
  }
  return out;
}

/** Bir taşın gidebileceği yasal kareler (tıkla-oyna için). */
export function legalTargets(fen: string, square: string): string[] {
  try {
    return new Chess(fen).moves({ square: square as never, verbose: true }).map((m) => m.to);
  } catch {
    return [];
  }
}
