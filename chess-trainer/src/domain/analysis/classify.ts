import type { Color, GameAnalysis, MoveAnalysis, MoveClass, PositionAnalysis, Score } from '../types';
import { moveAccuracy, winPercentFor } from './eval';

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

export function classifyMove(params: {
  uci: string;
  before: PositionAnalysis;
  winPercentLoss: number;
  inBook?: boolean;
}): MoveClass {
  const { uci, before, winPercentLoss, inBook } = params;
  if (inBook && winPercentLoss < CLASS_THRESHOLDS.inaccuracy) return 'book';
  if (before.lines[0]?.pv[0] === uci) return 'best';
  if (winPercentLoss >= CLASS_THRESHOLDS.blunder) return 'blunder';
  if (winPercentLoss >= CLASS_THRESHOLDS.mistake) return 'mistake';
  if (winPercentLoss >= CLASS_THRESHOLDS.inaccuracy) return 'inaccuracy';
  if (winPercentLoss >= CLASS_THRESHOLDS.good) return 'good';
  if (winPercentLoss >= CLASS_THRESHOLDS.excellent) return 'good';
  return 'excellent';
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
  book: '📖',
  best: '★',
  excellent: '!',
  good: '✓',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};
