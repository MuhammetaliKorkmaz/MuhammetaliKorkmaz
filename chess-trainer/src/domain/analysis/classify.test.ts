import { CLASSIFIER_VERSION, classifyMove, isBrilliant, reclassify } from './classify';
import { isSacrifice } from '../motifs/motifs';
import type { PositionAnalysis } from '../types';

const pa = (fen: string, cp: number, uci: string): PositionAnalysis => ({ fen, depth: 14, lines: [{ rank: 1, depth: 14, score: { kind: 'cp', value: cp }, pv: [uci] }] });

// İtalyan: 4.Bxf7+ fil (3) piyon (1) için feda ediliyor, f7'deki fil korumasız kalıyor
const ITALIAN = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';

describe('parlak hamle (!!)', () => {
  it('taş fedası tespiti; piyon fedası sayılmaz', () => {
    expect(isSacrifice(ITALIAN, 'c4f7')).toBe(true);
    expect(isSacrifice(ITALIAN, 'e1g1')).toBe(false);
    // Piyon gambiti: 2.d4 exd4 sonrası 3.c3 (piyon feda) sayılmaz
    expect(isSacrifice('rnbqkbnr/pppp1ppp/8/8/3pP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3', 'c2c3')).toBe(false);
  });

  it('alacak taş açmazdaysa feda değildir', () => {
    // Kullanıcının oyunu, 19...Bc5: e3 fili e6 vezirince şaha bağlı, c5'i alamaz
    const absolute = 'r3kb1r/pp4pp/4q3/3p4/8/P3B1P1/2P2P1P/R2QK2R b KQkq - 1 19';
    expect(isSacrifice(absolute, 'f8c5')).toBe(false);
    expect(classifyMove({ uci: 'f8c5', before: pa(absolute, 0, 'f8c5'), winPercentLoss: 0, fenBefore: absolute })).toBe('best');
    // Aynı hamle açmaz yokken gerçekten taş verir
    expect(isSacrifice(absolute.replace('4q3', '6q1'), 'f8c5')).toBe(true);
    // Vezire açmaz: d4 fili c5'i alırsa arkasındaki d1 veziri düşer
    expect(isSacrifice('3r2k1/4b3/8/8/3B4/8/5PPP/3Q2K1 b - - 0 1', 'e7c5')).toBe(false);
  });

  it('eşit değişim ve hemen geri alınan taş feda değildir; kalite fedasıdır', () => {
    // Kale d5'e gelir: alan at, c4 piyonuyla geri alınır (5'e 3)
    expect(isSacrifice('4k3/8/5n2/8/2P5/8/8/3RK3 w - - 0 1', 'd1d5')).toBe(true);
    // Vezir teklifi, arkasındaki vezirle geri alınır
    expect(isSacrifice('3qk3/8/8/8/8/8/3Q4/3RK3 w - - 0 1', 'd2d5')).toBe(false);
  });

  it('kayıtlı analiz motor çalıştırılmadan yeniden sınıflandırılır', () => {
    const fen = 'r3kb1r/pp4pp/4q3/3p4/8/P3B1P1/2P2P1P/R2QK2R b KQkq - 1 19';
    const before = pa(fen, 0, 'f8c5');
    const move = { ply: 38, color: 'b' as const, san: 'Bc5', uci: 'f8c5', fenBefore: fen, fenAfter: fen, before, after: before, winPercentLoss: 0, classification: 'brilliant' as const };
    const next = reclassify({ gameId: 'g', depth: 14, moves: [move], accuracy: { w: 0, b: 100 }, createdAt: 0 });
    expect(next.moves[0]!.classification).toBe('best');
    expect(next.rules).toBe(CLASSIFIER_VERSION);
  });

  it('en iyi + feda + kaybettirmiyor → parlak', () => {
    expect(classifyMove({ uci: 'c4f7', before: pa(ITALIAN, 80, 'c4f7'), winPercentLoss: 0, fenBefore: ITALIAN })).toBe('brilliant');
  });

  it('fedası olmayan en iyi hamle → en iyi', () => {
    expect(classifyMove({ uci: 'e1g1', before: pa(ITALIAN, 30, 'e1g1'), winPercentLoss: 0, fenBefore: ITALIAN })).toBe('best');
  });

  it('feda ama hatalı, kaybedilen pozisyonda veya zaten tamamen kazanılmışken → parlak değil', () => {
    expect(isBrilliant(ITALIAN, 'c4f7', pa(ITALIAN, 30, 'e1g1'), 15)).toBe(false); // en iyiden uzak
    expect(isBrilliant(ITALIAN, 'c4f7', pa(ITALIAN, -300, 'c4f7'), 0)).toBe(false); // kaybedilen pozisyon
    expect(isBrilliant(ITALIAN, 'c4f7', pa(ITALIAN, 1200, 'c4f7'), 0)).toBe(false); // zaten kazanılmış
  });

  it('fenBefore verilmezse eski davranış', () => {
    expect(classifyMove({ uci: 'c4f7', before: pa(ITALIAN, 80, 'c4f7'), winPercentLoss: 0 })).toBe('best');
  });
});

const lines = (fen: string, list: [number, string[]][]): PositionAnalysis => ({
  fen,
  depth: 14,
  lines: list.map(([cp, pv], i) => ({ rank: i + 1, depth: 14, score: { kind: 'cp', value: cp }, pv })),
});

describe('harika (!) ve kaçırılan fırsat (✕)', () => {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  it('tek iyi hamle → harika; alternatifler de iyiyse → en iyi', () => {
    const only = lines(START, [[60, ['e2e4']], [-250, ['d2d4']]]);
    expect(classifyMove({ uci: 'e2e4', before: only, winPercentLoss: 0, fenBefore: START })).toBe('great');
    const many = lines(START, [[40, ['e2e4']], [30, ['d2d4']]]);
    // Zorunlu geri alma "harika" sayılmaz
    const recapture = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1';
    expect(classifyMove({ uci: 'e4d5', before: lines(recapture, [[300, ['e4d5']], [-200, ['e1e2']]]), winPercentLoss: 0, fenBefore: recapture })).toBe('best');
    expect(classifyMove({ uci: 'e2e4', before: many, winPercentLoss: 0, fenBefore: START })).toBe('best');
  });

  it('rakip atı asılı bırakmış; almak yerine başka hamle → kaçırılan fırsat', () => {
    // Siyah at d5'te korumasız, beyaz kale d1'den alabilir
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1';
    const before = lines(fen, [[600, ['d1d5', 'e8e7']]]);
    const afterFen = '4k3/8/8/3n4/8/8/4K3/3R4 b - - 1 1';
    const after = lines(afterFen, [[20, ['d5f4']]]);
    expect(classifyMove({ uci: 'e1e2', before, after, winPercentLoss: 22, fenBefore: fen })).toBe('miss');
    // Aynı kayıp ama kaçan materyal yoksa normal "hata"
    const quiet = lines(fen, [[600, ['e1e2']]]);
    expect(classifyMove({ uci: 'e1f2', before: quiet, after, winPercentLoss: 22, fenBefore: fen })).toBe('mistake');
  });

  it('kaçırılan fırsat bir hatadır (kart, özet, açılış hataları)', async () => {
    const { isError } = await import('./classify');
    expect(isError('miss')).toBe(true);
    expect(isError('great')).toBe(false);
  });
});
