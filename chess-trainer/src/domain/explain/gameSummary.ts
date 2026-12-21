/**
 * Oyun özeti: isabet yorumu, hata sayıları, hataların yoğunlaştığı evre ve en pahalı hamle.
 * Tamamen hazır cümlelerle üretilir.
 */
import * as P from '@/i18n/phrases.tr';
import { moveNumberLabel } from '../chess/notation';
import { Board } from '../chess/board';
import type { Color, GameAnalysis } from '../types';
import { fill, pick, seedOf } from './phrasing';
import { isError } from '../analysis/classify';

export type Phase = 'opening' | 'middlegame' | 'endgame';

export function phaseOf(fen: string, ply: number, openingPlyLimit: number): Phase {
  const nonPawn = new Board(fen)
    .pieces()
    .filter((p) => p.type !== 'p' && p.type !== 'k')
    .reduce((s, p) => s + ({ n: 3, b: 3, r: 5, q: 9 } as Record<string, number>)[p.type]!, 0);
  if (nonPawn <= 26) return 'endgame';
  return ply <= openingPlyLimit ? 'opening' : 'middlegame';
}

export interface GameSummary {
  accuracy: number;
  opponentAccuracy: number;
  counts: { blunders: number; mistakes: number; misses: number; inaccuracies: number };
  errorsByPhase: Record<Phase, number>;
  text: string;
}

export function summarizeGame(analysis: GameAnalysis, userColor: Color, openingPlyLimit = 24): GameSummary {
  const mine = analysis.moves.filter((m) => m.color === userColor);
  const counts = {
    blunders: mine.filter((m) => m.classification === 'blunder').length,
    misses: mine.filter((m) => m.classification === 'miss').length,
    mistakes: mine.filter((m) => m.classification === 'mistake').length,
    inaccuracies: mine.filter((m) => m.classification === 'inaccuracy').length,
  };
  const errorsByPhase: Record<Phase, number> = { opening: 0, middlegame: 0, endgame: 0 };
  for (const m of mine) {
    if (isError(m.classification)) {
      errorsByPhase[phaseOf(m.fenBefore, m.ply, openingPlyLimit)]++;
    }
  }
  const accuracy = analysis.accuracy[userColor];
  const opponentAccuracy = analysis.accuracy[userColor === 'w' ? 'b' : 'w'];
  const seed = seedOf(analysis.gameId);

  const lines: string[] = [];
  const band = P.ACCURACY_PHRASES.find((b) => accuracy >= b.min)!;
  lines.push(fill(pick(band.phrases, seed), { acc: accuracy }));
  const anyError = counts.blunders + counts.mistakes + counts.misses > 0;
  lines.push(anyError ? fill(P.SUMMARY_PHRASES.counts, counts) : P.SUMMARY_PHRASES.noErrors);

  const totalErrors = errorsByPhase.opening + errorsByPhase.middlegame + errorsByPhase.endgame;
  if (totalErrors >= 2) {
    const top = (Object.entries(errorsByPhase) as [Phase, number][]).sort((a, b) => b[1] - a[1])[0]!;
    if (top[1] / totalErrors >= 0.5) lines.push(P.SUMMARY_PHRASES.phase[top[0]]);
  }
  const worst = [...mine].sort((a, b) => b.winPercentLoss - a.winPercentLoss)[0];
  if (worst && worst.winPercentLoss >= 10) {
    lines.push(fill(P.SUMMARY_PHRASES.worst, { move: `${moveNumberLabel(worst.ply)}${worst.san}`, loss: Math.round(worst.winPercentLoss) }));
  }
  const brilliants = mine.filter((m) => m.classification === 'brilliant');
  if (brilliants.length) {
    lines.push(fill(P.SUMMARY_PHRASES.brilliant, { count: brilliants.length, moves: brilliants.map((m) => `${moveNumberLabel(m.ply)}${m.san}`).join(', ') }));
  }
  lines.push(fill(P.SUMMARY_PHRASES.opponent, { acc: opponentAccuracy }));

  return { accuracy, opponentAccuracy, counts, errorsByPhase, text: lines.join(' ') };
}
