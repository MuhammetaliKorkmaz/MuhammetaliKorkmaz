import { formatScore, moveAccuracy, scoreToCp, winPercent, winPercentFor } from './eval';

describe('eval', () => {
  it('eşit pozisyon %50', () => {
    expect(winPercent({ kind: 'cp', value: 0 })).toBeCloseTo(50);
  });
  it('beyaz üstünse beyazın şansı artar, siyahınki azalır', () => {
    const s = { kind: 'cp', value: 300 } as const;
    expect(winPercentFor(s, 'w')).toBeGreaterThan(70);
    expect(winPercentFor(s, 'b')).toBeLessThan(30);
  });
  it('mat skorları uçlarda', () => {
    expect(winPercent({ kind: 'mate', value: 3 })).toBe(100);
    expect(winPercent({ kind: 'mate', value: -2 })).toBe(0);
    expect(scoreToCp({ kind: 'mate', value: 1 })).toBeGreaterThan(scoreToCp({ kind: 'mate', value: 5 }));
  });
  it('isabet: kayıp yoksa ~100', () => {
    expect(moveAccuracy(0)).toBeGreaterThan(99);
    expect(moveAccuracy(40)).toBeLessThan(20);
  });
  it('biçimlendirme', () => {
    expect(formatScore({ kind: 'cp', value: 125 })).toBe('+1.25');
    expect(formatScore({ kind: 'cp', value: -40 })).toBe('-0.40');
    expect(formatScore({ kind: 'mate', value: -2 })).toBe('#-2');
  });
});
