/**
 * "Neden?" katmanının veri modeli.
 * Motor çıktısını (skorlar, varyantlar) + motif tespitini tek bir yapılandırılmış
 * nesnede toplar. Hem şablon açıklayıcı hem dil modeli SADECE bu nesneyi kullanır;
 * böylece dil modeli asla kendi başına hamle uydurmaz.
 */
import { applyUci, formatLine, moveNumberLabel, pvToSan, sideToMove } from '../chess/notation';
import { Board } from '../chess/board';
import { detectConcepts, type Concept } from '../concepts/concepts';
import { detectMoveMotifs, hangingPieces, materialSwing, type Motif, type MotifPiece } from '../motifs/motifs';
import { classifyMove, computeWinPercentLoss } from '../analysis/classify';
import { winPercentFor } from '../analysis/eval';
import type { Color, MoveClass, PositionAnalysis, Score } from '../types';

/** Varyantın materyal sonucunu hesaplarken bakılacak yarım hamle sayısı. */
const SWING_HORIZON = 6;

export interface LineInsight {
  uci: string;
  san: string;
  score: Score;
  /** Hamleyi yapan taraf açısından kazanma yüzdesi */
  winPercent: number;
  /** Varyantın UCI hamleleri (ilk hamle dahil) */
  uciLine: string[];
  lineSan: string[];
  lineText: string;
  motifs: Motif[];
  /** İlk hamlenin konumsal kavramları (gelişim, rok, piyon yapısı...) */
  concepts: Concept[];
  /** Varyant sonunda materyal farkı (bu hamleyi yapan taraf açısından, piyon birimi) */
  materialSwing: number;
}

export interface HumanMoveStat {
  san: string;
  /** Bu reytingdeki oyuncuların yüzde kaçı bu hamleyi oynuyor */
  share: number;
}

export interface MoveInsight {
  fenBefore: string;
  fenAfter: string;
  mover: Color;
  moveLabel: string;
  phase: 'opening' | 'middlegame' | 'endgame';
  played: LineInsight;
  classification: MoveClass;
  winPercentLoss: number;
  evalBefore: Score;
  evalAfter: Score;
  /** Motorun en iyi hamlesi (oynanan hamle en iyi değilse) */
  best?: LineInsight;
  /** Motorun önerdiği diğer adaylar (MultiPV) */
  alternatives: LineInsight[];
  /** Oynanan hamleden sonra rakibin en iyi cevabı ve devamı: "bunu oynarsan rakip şunu yapar" */
  refutation?: LineInsight;
  /** Hamleden sonra hamleyi yapanın asılı kalan taşları */
  hangingAfter: MotifPiece[];
  book?: { inBook: boolean; bookMovesSan: string[] };
  human?: { rating: number; moves: HumanMoveStat[] };
}

export interface BuildInsightInput {
  fenBefore: string;
  playedUci: string;
  before: PositionAnalysis;
  after: PositionAnalysis;
  ply?: number;
  book?: MoveInsight['book'];
  human?: MoveInsight['human'];
}

function lineInsight(fen: string, pv: string[], score: Score, mover: Color, ctx: { ply: number; phase: MoveInsight['phase'] }): LineInsight | undefined {
  const first = pv[0];
  if (!first) return undefined;
  const lineSan = pvToSan(fen, pv);
  return {
    uci: first,
    san: lineSan[0] ?? first,
    score,
    winPercent: winPercentFor(score, mover),
    uciLine: pv.slice(0, lineSan.length),
    lineSan,
    lineText: formatLine(fen, lineSan),
    motifs: detectMoveMotifs(fen, first),
    concepts: detectConcepts(fen, first, ctx),
    materialSwing: materialSwing(fen, pv.slice(0, SWING_HORIZON), mover),
  };
}

function gamePhase(fen: string, ply: number): MoveInsight['phase'] {
  const board = new Board(fen);
  const nonPawn = board
    .pieces()
    .filter((p) => p.type !== 'p' && p.type !== 'k')
    .reduce((s, p) => s + ({ n: 3, b: 3, r: 5, q: 9 } as Record<string, number>)[p.type]!, 0);
  if (nonPawn <= 26) return 'endgame';
  if (ply <= 20) return 'opening';
  return 'middlegame';
}

export function buildMoveInsight(input: BuildInsightInput): MoveInsight {
  const { fenBefore, playedUci, before, after } = input;
  const mover = sideToMove(fenBefore);
  const applied = applyUci(fenBefore, playedUci);
  if (!applied) throw new Error(`Geçersiz hamle: ${playedUci}`);
  const fenAfter = applied.fen;
  const fullMove = Number(fenBefore.split(' ')[5] ?? 1);
  const ply = input.ply ?? (fullMove - 1) * 2 + (mover === 'w' ? 1 : 2);

  const evalBefore: Score = before.lines[0]?.score ?? { kind: 'cp', value: 0 };
  const evalAfter: Score = after.lines[0]?.score ?? evalBefore;
  const winPercentLoss = computeWinPercentLoss(before, after, mover);

  // Oynanan hamlenin "varyantı" = hamle + rakibin en iyi devamı
  const refPv = after.lines[0]?.pv ?? [];
  const phase = gamePhase(fenBefore, ply);
  const ctx = { ply, phase };
  const played = lineInsight(fenBefore, [playedUci, ...refPv], evalAfter, mover, ctx)!;
  const refutation = refPv.length ? lineInsight(fenAfter, refPv, evalAfter, mover === 'w' ? 'b' : 'w', { ply: ply + 1, phase }) : undefined;

  const alternatives = before.lines
    .map((l) => lineInsight(fenBefore, l.pv, l.score, mover, ctx))
    .filter((l): l is LineInsight => !!l);
  const bestLine = alternatives[0];
  const best = bestLine && bestLine.uci !== playedUci ? bestLine : undefined;

  return {
    fenBefore,
    fenAfter,
    mover,
    moveLabel: `${moveNumberLabel(ply)}${applied.san}`,
    phase,
    played,
    classification: classifyMove({ uci: playedUci, before, winPercentLoss, inBook: input.book?.inBook }),
    winPercentLoss,
    evalBefore,
    evalAfter,
    best,
    alternatives,
    refutation,
    hangingAfter: hangingPieces(fenAfter, mover),
    book: input.book,
    human: input.human,
  };
}
