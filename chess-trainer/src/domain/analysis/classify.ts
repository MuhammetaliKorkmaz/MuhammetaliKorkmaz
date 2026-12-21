import type { Color, GameAnalysis, MoveAnalysis, MoveClass, PositionAnalysis, Score } from '../types';
import { moveAccuracy, winPercentFor } from './eval';
import { sideToMove } from '../chess/notation';
import { isSacrifice } from '../motifs/motifs';

/** Eşikler (kazanma yüzdesi kaybı). Ayarlanabilir olması için dışa açık. */
export const CLASS_THRESHOLDS = {
  blunder: 30,
  mistake: 20,
  inaccuracy: 10,
  good: 4,
  excellent: 1.5,
} as const;

export function bestScore(analysis: PositionAnalysis): Score | undefined {
  return analysis.lines[0]?.score;
}

/**
 * Hamleden önceki ve sonraki analizden, hamleyi yapan taraf açısından
 * kazanma yüzdesi kaybını hesaplar.
 */
export function computeWinPercentLoss(before: PositionAnalysis, after: PositionAnalysis, mover: Color): number {
  const b = bestScore(before);
  const a = bestScore(after);
  if (!b || !a) return 0;
  return Math.max(0, winPercentFor(b, mover) - winPercentFor(a, mover));
}

/** Parlak hamle (!!) koşulları */
export const BRILLIANT = {
  /** En iyiye bu kadar yakın olmalı (kazanma yüzdesi kaybı) */
  maxLoss: 2,
  /** Fedadan sonra hamleyi yapanın kazanma şansı en az bu olmalı (kaybedilen pozisyonda parlak hamle yok) */
  minWinAfter: 45,
  /** Zaten bu kadar kazanılmış pozisyondaki fedalar sayılmaz */
  maxWinBefore: 95,
} as const;

export function classifyMove(params: {
  uci: string;
  before: PositionAnalysis;
  winPercentLoss: number;
  inBook?: boolean;
  /** Verilirse taş fedası kontrol edilir ve "parlak hamle" (!!) sınıfı kullanılabilir */
  fenBefore?: string;
}): MoveClass {
  const { uci, before, winPercentLoss, inBook, fenBefore } = params;
  if (inBook && winPercentLoss < CLASS_THRESHOLDS.inaccuracy) return 'book';
  if (fenBefore && isBrilliant(fenBefore, uci, before, winPercentLoss)) return 'brilliant';
  if (before.lines[0]?.pv[0] === uci) return 'best';
  if (winPercentLoss >= CLASS_THRESHOLDS.blunder) return 'blunder';
  if (winPercentLoss >= CLASS_THRESHOLDS.mistake) return 'mistake';
  if (winPercentLoss >= CLASS_THRESHOLDS.inaccuracy) return 'inaccuracy';
  if (winPercentLoss >= CLASS_THRESHOLDS.good) return 'good';
  if (winPercentLoss >= CLASS_THRESHOLDS.excellent) return 'good';
  return 'excellent';
}

/** En iyi (veya ona çok yakın), taş feda eden ve pozisyonu kaybettirmeyen hamle. */
export function isBrilliant(fenBefore: string, uci: string, before: PositionAnalysis, winPercentLoss: number): boolean {
  const best = before.lines[0]?.score;
  if (!best || winPercentLoss > BRILLIANT.maxLoss) return false;
  const mover = sideToMove(fenBefore);
  const winBefore = winPercentFor(best, mover);
  const winAfter = winBefore - winPercentLoss;
  if (winBefore >= BRILLIANT.maxWinBefore || winAfter < BRILLIANT.minWinAfter) return false;
  return isSacrifice(fenBefore, uci);
}

export function isError(c: MoveClass): boolean {
  return c === 'inaccuracy' || c === 'mistake' || c === 'blunder';
}

/** Oyun isabeti: hamle isabetlerinin ortalaması (taraf başına). */
export function gameAccuracy(moves: MoveAnalysis[]): GameAnalysis['accuracy'] {
  const acc = (c: Color) => {
    const list = moves.filter((m) => m.color === c).map((m) => moveAccuracy(m.winPercentLoss));
    if (list.length === 0) return 0;
    return Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;
  };
  return { w: acc('w'), b: acc('b') };
}

export const CLASS_SYMBOL: Record<MoveClass, string> = {
  brilliant: '!!',
  book: '📖',
  best: '★',
  excellent: '!',
  good: '✓',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};
