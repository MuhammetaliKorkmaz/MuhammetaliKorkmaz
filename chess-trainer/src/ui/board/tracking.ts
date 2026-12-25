/**
 * Taş kimliği takibi. Pozisyon değişince hangi taşın nereye gittiğini eşler; böylece ekrandaki
 * taş öğesi aynı kalır ve yeni karesine kayarak gider (yeniden çizilip zıplamaz).
 */
import { Board, coords, type PieceType } from '@/domain/chess/board';
import type { Color } from '@/domain/types';

export interface TrackedPiece {
  id: number;
  type: PieceType;
  color: Color;
  square: string;
}

export interface Tracked {
  fen: string;
  pieces: TrackedPiece[];
  /** Bu geçişte tahtadan kalkan taşlar (solarak çıkarlar) */
  gone: TrackedPiece[];
  nextId: number;
}

const distance = (a: string, b: string) => {
  const [af, ar] = coords(a);
  const [bf, br] = coords(b);
  return Math.hypot(af - bf, ar - br);
};

export function trackPosition(prev: Tracked | null, fen: string): Tracked {
  const target = new Board(fen).pieces();
  let nextId = prev?.nextId ?? 1;
  const pool = [...(prev?.pieces ?? [])];
  const pieces: TrackedPiece[] = [];
  const unmatched: typeof target = [];

  // 1) Yerinde duranlar
  for (const t of target) {
    const i = pool.findIndex((p) => p.square === t.square && p.type === t.type && p.color === t.color);
    if (i >= 0) pieces.push(pool.splice(i, 1)[0]!);
    else unmatched.push(t);
  }
  // 2) Taşınanlar: aynı türden en yakındaki; 3) terfi: aynı renkten açıkta kalan piyon; 4) yeni taş
  for (const t of unmatched) {
    const same = pool.filter((p) => p.color === t.color && p.type === t.type);
    const from = (same.length ? same : pool.filter((p) => p.color === t.color && p.type === 'p' && /[18]$/.test(t.square)))
      .sort((a, b) => distance(a.square, t.square) - distance(b.square, t.square))[0];
    if (from) pool.splice(pool.indexOf(from), 1);
    pieces.push({ id: from?.id ?? nextId++, type: t.type, color: t.color, square: t.square });
  }
  pieces.sort((a, b) => a.id - b.id); // DOM sırası sabit kalsın; sıra değişirse geçiş animasyonu kesilir
  return { fen, pieces, gone: pool, nextId };
}
