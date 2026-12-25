import type { Color, GameAnalysis, MoveAnalysis, MoveClass, PositionAnalysis, Score } from '../types';
import { moveAccuracy, winPercentFor } from './eval';
import { Chess } from 'chess.js';
import { sideToMove } from '../chess/notation';
import { isSacrifice, materialSwing } from '../motifs/motifs';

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

/** Harika hamle (!): tek iyi hamle — ikinci en iyi aday bu kadar (kazanma yüzdesi) kötüyse */
export const GREAT = { minGap: 20, minWinAfter: 35 } as const;
/** Kaçırılan fırsat: en iyi hamle en az bu kadar materyal (piyon) kazandırıyordu ve oynanan hamle kazandırmadı */
export const MISS = { minGain: 2 } as const;

/**
 * Sınıflandırma kuralları değişince artır: kayıtlı analizler motor çalıştırılmadan yeniden sınıflandırılır.
 * 2: açmazdaki taşın alamayacağı taş "feda" sayılmaz.
 */
export const CLASSIFIER_VERSION = 2;

/** Kayıtlı motor verisinden sınıfları güncel kurallarla yeniden hesaplar. */
export function reclassify(a: GameAnalysis): GameAnalysis {
  return {
    ...a,
    rules: CLASSIFIER_VERSION,
    moves: a.moves.map((m) => ({ ...m, classification: classifyMove({ ...m, inBook: m.classification === 'book' }) })),
  };
}

export function classifyMove(params: {
  uci: string;
  before: PositionAnalysis;
  winPercentLoss: number;
  inBook?: boolean;
  /** Verilirse taş fedası/kaçırılan fırsat kontrol edilir ("parlak", "kaçırılan fırsat" sınıfları) */
  fenBefore?: string;
  /** Hamleden sonraki analiz — kaçırılan fırsat kontrolü için */
  after?: PositionAnalysis;
}): MoveClass {
  const { uci, before, winPercentLoss, inBook, fenBefore, after } = params;
  if (inBook && winPercentLoss < CLASS_THRESHOLDS.inaccuracy) return 'book';
  if (fenBefore && isBrilliant(fenBefore, uci, before, winPercentLoss)) return 'brilliant';
  if (before.lines[0]?.pv[0] === uci) return fenBefore && isGreat(fenBefore, uci, before) ? 'great' : 'best';
  if (winPercentLoss >= CLASS_THRESHOLDS.blunder) return 'blunder';
  if (fenBefore && after && winPercentLoss >= CLASS_THRESHOLDS.inaccuracy && isMiss(fenBefore, uci, before, after)) return 'miss';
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

/**
 * En iyi hamle tek iyi hamleyse (diğer adaylar belirgin şekilde kötü) "harika".
 * Bariz "tek hamleler" sayılmaz: taş alma/geri alma ve şah altından kaçış.
 */
export function isGreat(fenBefore: string, uci: string, before: PositionAnalysis): boolean {
  const [first, second] = before.lines;
  if (!first || !second) return false;
  const chess = new Chess(fenBefore);
  if (chess.inCheck()) return false;
  const target = chess.get(uci.slice(2, 4) as never);
  if (target) return false;
  const mover = sideToMove(fenBefore);
  const w1 = winPercentFor(first.score, mover);
  return w1 >= GREAT.minWinAfter && w1 - winPercentFor(second.score, mover) >= GREAT.minGap;
}

/** Rakibin hatasıyla gelen materyal kazanma fırsatı kaçırıldı mı? */
export function isMiss(fenBefore: string, uci: string, before: PositionAnalysis, after: PositionAnalysis): boolean {
  const bestPv = before.lines[0]?.pv;
  if (!bestPv?.length) return false;
  const mover = sideToMove(fenBefore);
  const bestGain = materialSwing(fenBefore, bestPv.slice(0, 6), mover);
  const playedGain = materialSwing(fenBefore, [uci, ...(after.lines[0]?.pv ?? [])].slice(0, 6), mover);
  return bestGain >= MISS.minGain && playedGain < bestGain - 1.5;
}

export function isError(c: MoveClass): boolean {
  return c === 'inaccuracy' || c === 'mistake' || c === 'miss' || c === 'blunder';
}

/** Hamle listesi ve özetlerde gösterilecek sınıf sırası (en iyiden en kötüye) */
export const CLASS_ORDER: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];

/** Oyun isabeti: hamle isabetlerinin ortalaması (taraf başına). */
export function gameAccuracy(moves: MoveAnalysis[]): GameAnalysis['accuracy'] {
  const acc = (c: Color) => {
    const list = moves.filter((m) => m.color === c).map((m) => moveAccuracy(m.winPercentLoss));
    if (list.length === 0) return 0;
    return Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;
  };
  return { w: acc('w'), b: acc('b') };
}

/** Metin sembolleri (PGN tarzı); tahtada ve listede ClassBadge simgeleri kullanılır. */
export const CLASS_SYMBOL: Record<MoveClass, string> = {
  brilliant: '!!',
  great: '!',
  book: '=',
  best: '★',
  excellent: '+',
  good: '✓',
  inaccuracy: '?!',
  mistake: '?',
  miss: '✕',
  blunder: '??',
};
