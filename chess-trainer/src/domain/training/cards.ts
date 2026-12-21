/**
 * Kendi oyunlarından otomatik antrenman kartı (bulmaca) üretimi.
 * Elle bulmaca hazırlamaya gerek yok: analiz edilen her oyundaki
 *  - açılış hataları  → 'opening' kartı
 *  - diğer hatalar     → 'mistake' kartı
 *  - rakibin hatasını cezalandırmayı kaçırmak → 'missed-tactic' kartı
 */
import { buildMoveInsight } from '../explain/insight';
import { explainWithTemplate } from '../explain/templateExplainer';
import { winPercentFor } from '../analysis/eval';
import { pvToSan } from '../chess/notation';
import type { CardKind, GameAnalysis, GameRecord, MoveAnalysis, TrainingCard } from '../types';
import { newSrsState } from './srs';

export interface CardOptions {
  openingPlyLimit: number;
  /** Kart oluşturmak için minimum kazanma yüzdesi kaybı */
  minLoss: number;
  /** En iyi hamleye bu kadar yakın (yüzde puanı) hamleler de doğru kabul edilir */
  acceptWithin: number;
}

export const DEFAULT_CARD_OPTIONS: CardOptions = { openingPlyLimit: 24, minLoss: 12, acceptWithin: 3 };

export function cardId(profileId: string, fen: string): string {
  return `${profileId}|${fen.split(' ').slice(0, 4).join(' ')}`;
}

function cardKind(m: MoveAnalysis, opts: CardOptions): CardKind {
  if (m.ply <= opts.openingPlyLimit) return 'opening';
  const best = m.before.lines[0];
  // En iyi hamle büyük bir kazanç sağlıyorduysa (rakip hata yapmıştı) bu kaçan bir taktiktir.
  if (best && winPercentFor(best.score, m.color) >= 75 && m.winPercentLoss >= 20) return 'missed-tactic';
  return 'mistake';
}

/** Bir hamle için kabul edilecek doğru cevaplar. */
export function acceptedMoves(m: MoveAnalysis, acceptWithin: number): string[] {
  const best = m.before.lines[0];
  if (!best) return [];
  const bestWin = winPercentFor(best.score, m.color);
  return m.before.lines
    .filter((l) => l.pv[0] && bestWin - winPercentFor(l.score, m.color) <= acceptWithin)
    .map((l) => l.pv[0]!)
    .filter((u) => u !== m.uci);
}

export function cardsFromGame(
  game: GameRecord,
  analysis: GameAnalysis,
  options: CardOptions = DEFAULT_CARD_OPTIONS,
  now = Date.now(),
): TrainingCard[] {
  const cards: TrainingCard[] = [];
  for (const m of analysis.moves) {
    if (m.color !== game.userColor || m.winPercentLoss < options.minLoss) continue;
    const accepted = acceptedMoves(m, options.acceptWithin);
    if (accepted.length === 0) continue;
    const insight = buildMoveInsight({ fenBefore: m.fenBefore, playedUci: m.uci, before: m.before, after: m.after, ply: m.ply });
    cards.push({
      id: cardId(game.profileId, m.fenBefore),
      profileId: game.profileId,
      kind: cardKind(m, options),
      gameId: game.id,
      ply: m.ply,
      fen: m.fenBefore,
      sideToMove: m.color,
      playedUci: m.uci,
      playedSan: m.san,
      acceptedUci: accepted,
      bestSan: pvToSan(m.fenBefore, [accepted[0]!])[0] ?? accepted[0]!,
      explanation: explainWithTemplate(insight),
      winPercentLoss: m.winPercentLoss,
      openingName: game.openingName,
      srs: newSrsState(now),
      createdAt: now,
    });
  }
  return cards;
}

export type AnswerResult = 'correct' | 'same-mistake' | 'wrong';

export function checkAnswer(card: TrainingCard, uci: string): AnswerResult {
  if (card.acceptedUci.includes(uci)) return 'correct';
  if (uci === card.playedUci) return 'same-mistake';
  return 'wrong';
}
