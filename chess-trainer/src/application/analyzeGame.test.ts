/**
 * Gerçek Stockfish ile uçtan uca test: analiz → sınıflandırma → "neden" açıklaması → kart.
 */
import { UciEngine } from '@/services/engine/UciEngine';
import { createNodeTransport } from '@/test/nodeEngine';
import { SCHOLARS_MATE_PGN, game } from '@/test/fixtures';
import { runGameAnalysis } from './analyzeGame';
import { buildMoveInsight } from '@/domain/explain/insight';
import { explainWithTemplate } from '@/domain/explain/templateExplainer';
import { cardsFromGame } from '@/domain/training/cards';

describe('oyun analizi (gerçek motor)', () => {
  const engine = new UciEngine(createNodeTransport());
  afterAll(() => engine.dispose());

  const g = game({ id: 'g1', pgn: SCHOLARS_MATE_PGN, userColor: 'b', outcome: 'loss', result: '1-0' });

  it('3...Nf6 büyük hata olarak işaretlenir, açıklama çürütmeyi (Qxf7#) anlatır, kart üretilir', async () => {
    const analysis = await runGameAnalysis(g, engine, { depth: 10, multiPv: 3 });
    expect(analysis.moves).toHaveLength(7);
    const nf6 = analysis.moves[5]!;
    expect(nf6.san).toBe('Nf6');
    expect(nf6.classification).toBe('blunder');
    expect(nf6.after.lines[0]!.pv[0]).toBe('h5f7');

    const insight = buildMoveInsight({ fenBefore: nf6.fenBefore, playedUci: nf6.uci, before: nf6.before, after: nf6.after, ply: nf6.ply });
    expect(insight.refutation?.san).toBe('Qxf7#');
    expect(insight.refutation?.motifs.some((m) => m.kind === 'checkmate')).toBe(true);
    const text = explainWithTemplate(insight);
    expect(text).toContain('Qxf7#');
    expect(text).toContain(insight.best!.san);
    expect(text).not.toMatch(/\{\w+\}/); // doldurulmamış yer tutucu kalmamalı

    const cards = cardsFromGame(g, analysis);
    const card = cards.find((c) => c.ply === 6);
    expect(card).toBeDefined();
    expect(card!.acceptedUci.length).toBeGreaterThan(0);
    expect(card!.acceptedUci).not.toContain('g8f6');
    // Mat tehdidini karşılayan hamle (ör. Qe7, g6, Qf6) kabul edilmeli
    expect(card!.acceptedUci.some((u) => ['d8e7', 'g7g6', 'd8f6'].includes(u))).toBe(true);
  });

  it('Legal matı: 5.Nxe5 (vezir fedası) parlak hamle olarak işaretlenir', async () => {
    const legal = game({
      id: 'legal',
      pgn: '[White "ben"]\n[Black "rakip"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0',
    });
    const analysis = await runGameAnalysis(legal, engine, { depth: 12, multiPv: 3 });
    const nxe5 = analysis.moves[8]!;
    expect(nxe5.san).toBe('Nxe5');
    expect(nxe5.classification).toBe('brilliant');
    // Siyahın veziri alması (5...Bxd1) büyük hata
    expect(analysis.moves[9]!.classification).toBe('blunder');
  });

  it('mat pozisyonunda motor çalıştırılmadan sonuç döner', async () => {
    const r = await engine.analyze('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', { depth: 10, multiPv: 1 });
    expect(r.lines[0]!.score.value).toBeLessThan(-5000);
  });
});
