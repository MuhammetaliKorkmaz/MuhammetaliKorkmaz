/**
 * Kitap, "insanlar ne oynuyor" ve antrenman cevabı değerlendirme servisleri.
 */
import type { AnalysisEngine, HumanMovePredictor, OpeningBook } from '@/domain/ports';
import type { HumanMoveStat } from '@/domain/explain/insight';
import { findBookDeviation, type BookDeviation } from '@/domain/openings/deviation';
import { parsePgn } from '@/domain/chess/notation';
import { checkAnswer, type AnswerResult } from '@/domain/training/cards';
import { winPercentFor } from '@/domain/analysis/eval';
import { applyUci } from '@/domain/chess/notation';
import type { GameRecord, TrainingCard } from '@/domain/types';
import type { Repositories } from '@/storage/repositories';

export async function humanMoveStats(predictor: HumanMovePredictor, fen: string, rating: number): Promise<HumanMoveStat[]> {
  const pos = await predictor.predict(fen, rating);
  if (!pos.totalGames) return [];
  return pos.moves.map((m) => ({ san: m.san, share: (m.games / pos.totalGames) * 100 }));
}

/** Oyunun kitaptan saptığı yeri bulur; sonuç önbelleğe alınır. */
export async function gameDeviation(
  game: GameRecord,
  deps: { book: OpeningBook; repos: Repositories },
  maxPly: number,
): Promise<BookDeviation | null> {
  if (await deps.repos.deviations.has(game.id)) return (await deps.repos.deviations.get(game.id)) ?? null;
  const dev = await findBookDeviation(parsePgn(game.pgn).moves, deps.book, { maxPly, minGames: 5 });
  await deps.repos.deviations.put(game.id, dev);
  return dev;
}

/**
 * Antrenman cevabını değerlendirir. Kartta kayıtlı olmayan bir hamle de
 * motor tarafından en iyiye yakın bulunursa doğru sayılır.
 */
export async function evaluateAnswer(
  card: TrainingCard,
  uci: string,
  engine: AnalysisEngine,
  opts: { depth: number; acceptWithin: number },
): Promise<AnswerResult> {
  const quick = checkAnswer(card, uci);
  if (quick !== 'wrong') return quick;
  const applied = applyUci(card.fen, uci);
  if (!applied) return 'wrong';
  const [before, after] = await Promise.all([
    engine.analyze(card.fen, { depth: opts.depth, multiPv: 1 }),
    engine.analyze(applied.fen, { depth: opts.depth, multiPv: 1 }),
  ]);
  const b = before.lines[0]?.score;
  const a = after.lines[0]?.score;
  if (!b || !a) return 'wrong';
  const loss = winPercentFor(b, card.sideToMove) - winPercentFor(a, card.sideToMove);
  return loss <= opts.acceptWithin ? 'correct' : 'wrong';
}
