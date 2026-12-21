import type { Color, Score } from '../types';

const MATE_CP = 10000;

/** Mat skorlarını büyük bir santipiyon değerine çevirir (karşılaştırma için). */
export function scoreToCp(score: Score): number {
  if (score.kind === 'cp') return score.value;
  if (score.value === 0) return 0;
  const sign = score.value > 0 ? 1 : -1;
  // Daha yakın mat daha değerli
  return sign * (MATE_CP - Math.abs(score.value) * 10);
}

/**
 * Beyaz açısından kazanma yüzdesi (0-100).
 * Lichess'in kullandığı lojistik eğri: https://lichess.org/page/accuracy
 */
export function winPercent(score: Score): number {
  if (score.kind === 'mate') return score.value > 0 ? 100 : score.value < 0 ? 0 : 50;
  const cp = Math.max(-1000, Math.min(1000, score.value));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Verilen renk açısından kazanma yüzdesi. */
export function winPercentFor(score: Score, color: Color): number {
  const w = winPercent(score);
  return color === 'w' ? w : 100 - w;
}

/** Lichess hamle isabeti formülü (kazanma yüzdesi kaybından). */
export function moveAccuracy(winPercentLoss: number): number {
  const acc = 103.1668 * Math.exp(-0.04354 * Math.max(0, winPercentLoss)) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

/** Skoru "+1.25", "-0.40", "#3", "#-2" gibi gösterir (beyaz açısından). */
export function formatScore(score: Score): string {
  if (score.kind === 'mate') return score.value >= 0 ? `#${score.value}` : `#-${Math.abs(score.value)}`;
  if (Math.abs(score.value) >= 10000) return score.value > 0 ? '#' : '#-';
  const v = score.value / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
}

/** Skoru belirtilen tarafın bakış açısına çevirir (o tarafın lehine pozitif). */
export function scoreFor(score: Score, color: Color): Score {
  return color === 'w' ? score : { kind: score.kind, value: -score.value } as Score;
}

export function negate(score: Score): Score {
  return { kind: score.kind, value: -score.value } as Score;
}
