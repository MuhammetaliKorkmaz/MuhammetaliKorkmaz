/**
 * Açıklama, kitap ve "insanlar ne oynuyor" verisini birleştiren uygulama servisleri.
 */
import type { AnalysisEngine, ExplainContext, Explainer, HumanMovePredictor, OpeningBook } from '@/domain/ports';
import type { MoveInsight, HumanMoveStat } from '@/domain/explain/insight';
import { explainWithTemplate } from '@/domain/explain/templateExplainer';
import { findBookDeviation, type BookDeviation } from '@/domain/openings/deviation';
import { parsePgn } from '@/domain/chess/notation';
import { checkAnswer, type AnswerResult } from '@/domain/training/cards';
import { winPercentFor } from '@/domain/analysis/eval';
import { applyUci } from '@/domain/chess/notation';
import type { GameRecord, TrainingCard } from '@/domain/types';
import type { Repositories } from '@/storage/repositories';

export interface ExplanationResult {
  text: string;
  source: string;
  error?: string;
}

/** Seçili açıklayıcıyı dener; hata olursa şablon açıklamaya düşer. */
export async function explainInsight(insight: MoveInsight, explainer: Explainer, context?: ExplainContext): Promise<ExplanationResult> {
  try {
    return { text: await explainer.explain(insight, context), source: explainer.id };
  } catch (e) {
    return { text: explainWithTemplate(insight), source: 'template', error: e instanceof Error ? e.message : String(e) };
  }
}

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
