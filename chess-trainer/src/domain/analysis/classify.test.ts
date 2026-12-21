import { classifyMove, isBrilliant } from './classify';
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
