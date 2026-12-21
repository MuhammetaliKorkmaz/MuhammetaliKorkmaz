import { buildMoveInsight } from './insight';
import { explainWithTemplate } from './templateExplainer';
import { summarizeGame } from './gameSummary';
import { fill, pick, seedOf } from './phrasing';
import * as P from '@/i18n/phrases.tr';
import type { GameAnalysis, MoveAnalysis, PositionAnalysis } from '../types';

const pa = (fen: string, cp: number, pv: string[]): PositionAnalysis => ({ fen, depth: 12, lines: [{ rank: 1, depth: 12, score: { kind: 'cp', value: cp }, pv }] });

describe('cümle bankası', () => {
  it('seçim deterministik, yer tutucular doldurulur', () => {
    const s = seedOf('abc');
    expect(pick(P.REFUTATION_PHRASES, s)).toBe(pick(P.REFUTATION_PHRASES, s));
    expect(fill('{a} ve {b}', { a: 1, b: 'x' })).toBe('1 ve x');
  });

  it('her cümle listesi dolu', () => {
    Object.values(P.CLASSIFICATION_PHRASES).forEach((l) => expect(l.length).toBeGreaterThan(0));
    Object.values(P.CONCEPT_PHRASES).forEach((l) => expect(l.length).toBeGreaterThan(0));
  });
});

describe('şablon açıklama (motor verisi sahte)', () => {
  it('taktik olmayan açılış hatasını konumsal kavramlarla açıklar', () => {
    // 2.Qh5?! yerine 2.Nf3 — sahte değerlendirmeler
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const after = 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2';
    const insight = buildMoveInsight({
      fenBefore: fen,
      playedUci: 'd1h5',
      before: { fen, depth: 12, lines: [{ rank: 1, depth: 12, score: { kind: 'cp', value: 40 }, pv: ['g1f3', 'b8c6'] }] },
      after: pa(after, -200, ['b8c6', 'f1c4']),
      ply: 3,
    });
    const text = explainWithTemplate(insight);
    expect(insight.classification).toBe('mistake');
    expect(text).toMatch(/vezir/i); // erken vezir uyarısı
    expect(text).toContain('Nf3');
    expect(text).toMatch(/geliş/); // en iyi hamle gelişim sağlıyor
    expect(text).not.toMatch(/\{\w+\}/);
  });
});

describe('oyun özeti', () => {
  it('isabet, hata sayısı ve evre yorumu', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const mv = (ply: number, cls: MoveAnalysis['classification'], loss: number): MoveAnalysis => ({
      ply, color: ply % 2 ? 'w' : 'b', san: 'e4', uci: 'e2e4', fenBefore: fen, fenAfter: fen,
      before: pa(fen, 0, ['e2e4']), after: pa(fen, 0, ['e7e5']), winPercentLoss: loss, classification: cls,
    });
    const analysis: GameAnalysis = {
      gameId: 'g', depth: 12, createdAt: 0, accuracy: { w: 65, b: 80 },
      moves: [mv(1, 'blunder', 35), mv(2, 'best', 0), mv(3, 'mistake', 22), mv(4, 'best', 0)],
    };
    const s = summarizeGame(analysis, 'w');
    expect(s.counts).toEqual({ blunders: 1, mistakes: 1, misses: 0, inaccuracies: 0 });
    expect(s.errorsByPhase.opening).toBe(2);
    expect(s.text).toContain('açılışta');
    expect(s.text).toContain('%65');
    expect(s.text).toContain('1.e4');
  });
});

describe('parlak hamle açıklaması', () => {
  it('feda edilen taşı söyler', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const after = 'r1bqkbnr/pppp1Bpp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4';
    const insight = buildMoveInsight({ fenBefore: fen, playedUci: 'c4f7', before: pa(fen, 80, ['c4f7']), after: pa(after, 80, ['e8f7']), ply: 7 });
    expect(insight.classification).toBe('brilliant');
    const text = explainWithTemplate(insight);
    expect(text).toContain('f7 karesindeki fil');
    expect(text).toContain('!!');
  });
});
