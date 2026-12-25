import { THEMES, type Theme, type ThemeColors } from './tokens';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/** [metin, zemin] — hepsi en az 4.5:1 olmalı (WCAG AA) */
const PAIRS: [keyof ThemeColors, keyof ThemeColors][] = [
  ...(['ground', 'surface', 'raised'] as const).flatMap((bg) => (['text', 'text-2', 'muted', 'action', 'good', 'bad', 'warn', 'info'] as const).map((fg) => [fg, bg] as [keyof ThemeColors, keyof ThemeColors])),
  ['text', 'sunken'], ['on-action', 'action'], ['on-action', 'action-hover'], ['rail-text', 'rail'], ['rail-active', 'rail'],
  ['good', 'good-soft'], ['bad', 'bad-soft'], ['warn', 'warn-soft'], ['info', 'info-soft'], ['text', 'action-soft'],
  ...(['brilliant', 'great', 'best', 'excellent', 'fine', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'] as const).map((c) => ['on-class', c] as [keyof ThemeColors, keyof ThemeColors]),
];

describe('tema tokenları', () => {
  it('en az bir açık ve bir koyu tema var', () => {
    expect(new Set(Object.values(THEMES).map((t) => t.scheme))).toEqual(new Set(['light', 'dark']));
  });
  it.each(Object.entries(THEMES) as [string, Theme][])('%s: metinler okunabilir kontrastta', (_, theme) => {
    const weak = PAIRS.map(([fg, bg]) => `${fg}/${bg} ${contrast(theme.colors[fg], theme.colors[bg]).toFixed(2)}`).filter((s) => Number(s.split(' ')[1]) < 4.5);
    expect(weak).toEqual([]);
  });
});
