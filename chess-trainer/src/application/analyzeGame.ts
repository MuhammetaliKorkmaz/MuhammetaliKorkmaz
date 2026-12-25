/**
 * Bir oyunu baştan sona analiz eder, hamleleri sınıflandırır,
 * sonucu kaydeder ve hatalardan antrenman kartları üretir.
 */
import type { AnalysisEngine } from '@/domain/ports';
import type { GameAnalysis, GameRecord, MoveAnalysis, PositionAnalysis, Settings } from '@/domain/types';
import { parsePgn } from '@/domain/chess/notation';
import { CLASSIFIER_VERSION, classifyMove, computeWinPercentLoss, gameAccuracy } from '@/domain/analysis/classify';
import { cardsFromGame, DEFAULT_CARD_OPTIONS } from '@/domain/training/cards';
import type { Repositories } from '@/storage/repositories';

export interface AnalyzeProgress {
  done: number;
  total: number;
}

/** Saf analiz: motor + PGN → GameAnalysis (depolamaya dokunmaz). */
export async function runGameAnalysis(
  game: GameRecord,
  engine: AnalysisEngine,
  opts: { depth: number; multiPv: number; bookPlies?: number; signal?: AbortSignal; onProgress?: (p: AnalyzeProgress) => void },
): Promise<GameAnalysis> {
  const parsed = parsePgn(game.pgn);
  const fens = [parsed.startFen, ...parsed.moves.map((m) => m.fenAfter)];
  const positions: PositionAnalysis[] = [];
  for (let i = 0; i < fens.length; i++) {
    positions.push(await engine.analyze(fens[i]!, { depth: opts.depth, multiPv: opts.multiPv, signal: opts.signal }));
    opts.onProgress?.({ done: i + 1, total: fens.length });
  }

  const moves: MoveAnalysis[] = parsed.moves.map((m, i) => {
    const before = positions[i]!;
    const after = positions[i + 1]!;
    const winPercentLoss = computeWinPercentLoss(before, after, m.color);
    return {
      ...m,
      before,
      after,
      winPercentLoss,
      classification: classifyMove({ uci: m.uci, before, after, winPercentLoss, fenBefore: m.fenBefore, inBook: opts.bookPlies !== undefined && m.ply < opts.bookPlies }),
    };
  });

  return { gameId: game.id, depth: opts.depth, moves, accuracy: gameAccuracy(moves), rules: CLASSIFIER_VERSION, createdAt: Date.now() };
}

/** Analiz + kaydetme + kart üretimi. Üretilen yeni kart sayısını döner. */
export async function analyzeAndStore(
  game: GameRecord,
  deps: { engine: AnalysisEngine; repos: Repositories; settings: Settings },
  opts: { bookPlies?: number; signal?: AbortSignal; onProgress?: (p: AnalyzeProgress) => void } = {},
): Promise<{ analysis: GameAnalysis; newCards: number }> {
  const { settings, repos } = deps;
  const analysis = await runGameAnalysis(game, deps.engine, {
    depth: settings.analysisDepth,
    multiPv: settings.multiPv,
    ...opts,
  });
  await repos.analyses.put(analysis);
  await repos.games.update(game.id, { analyzedDepth: settings.analysisDepth, accuracy: analysis.accuracy[game.userColor] });
  const cards = cardsFromGame(game, analysis, { ...DEFAULT_CARD_OPTIONS, openingPlyLimit: settings.openingPlyLimit });
  const newCards = await repos.cards.addNew(cards);
  return { analysis, newCards };
}
