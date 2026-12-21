/**
 * Cümle bankasından cümle seçme ve yer tutucuları doldurma.
 * Seçim deterministiktir: aynı pozisyon + hamle için hep aynı cümle gelir
 * (ekran yenilenince metin değişmez), farklı pozisyonlarda söyleyiş çeşitlenir.
 */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function pick(list: readonly string[], seed: number, salt = 0): string {
  if (list.length === 0) return '';
  return list[(seed + salt * 7919) % list.length]!;
}

export function fill(template: string, vars: Record<string, string | number | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] === undefined ? `{${k}}` : String(vars[k])));
}

/** Kısayol: listeden seç ve doldur. */
export function say(list: readonly string[], seed: number, vars: Record<string, string | number | undefined> = {}, salt = 0): string {
  return fill(pick(list, seed, salt), vars);
}

export function capitalize(s: string): string {
  return s ? s[0]!.toLocaleUpperCase('tr') + s.slice(1) : s;
}
