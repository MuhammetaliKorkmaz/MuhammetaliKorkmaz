/**
 * Karo: ustalığın görsel karşılığı. Seviye arttıkça çini tamamlanır:
 * 0 Bisküvi (ham hamur) · 1 Tahrir (kontur) · 2 Boya · 3 Sır · 4 Usta.
 * Yan yana dizilince köşeler birleşip haç, ortalar yıldız olur (yıldız-haç örgüsü).
 */
const TIPS = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 ? 36.5 : 48;
  const a = (i * Math.PI) / 8;
  return [50 + r * Math.sin(a), 50 - r * Math.cos(a)] as const;
});
const star = (k: number) => TIPS.map(([x, y]) => `${(50 + (x - 50) * k).toFixed(1)},${(50 + (y - 50) * k).toFixed(1)}`).join(' ');
export const STAR_POINTS = star(1);
const CORNERS = ['0,0 30,0 21,21 0,30', '100,0 70,0 79,21 100,30', '100,100 70,100 79,79 100,70', '0,100 30,100 21,79 0,70'];

export function Karo({ level, size, label }: { level: number; size?: number; label?: string }) {
  const on = (min: number) => level >= min;
  return (
    <svg className="karo" viewBox="0 0 100 100" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <rect width="100" height="100" style={{ fill: on(3) ? 'var(--tile-glaze)' : 'var(--tile-clay)' }} />
      {CORNERS.map((c) => <polygon key={c} points={c} style={{ fill: on(3) ? 'var(--tile-cobalt)' : 'transparent', stroke: 'var(--tile-outline)', opacity: on(1) ? 1 : 0.16 }} strokeWidth="1.6" />)}
      <polygon points={STAR_POINTS} style={{ fill: on(2) ? 'var(--tile-turquoise)' : 'transparent', stroke: 'var(--tile-outline)', opacity: on(1) ? 1 : 0.28 }} strokeWidth="2.4" strokeDasharray={on(1) ? undefined : '4 4'} />
      <polygon points={star(0.66)} style={{ fill: on(3) ? 'var(--tile-glaze)' : 'transparent', stroke: 'var(--tile-outline)', opacity: on(1) ? 1 : 0 }} strokeWidth="2" />
      <polygon points={star(0.4)} style={{ fill: on(4) ? 'var(--tile-coral)' : on(3) ? 'var(--tile-cobalt)' : 'transparent', stroke: 'var(--tile-outline)', opacity: on(2) ? 1 : 0 }} strokeWidth="1.8" />
      <circle cx="50" cy="50" r="5" style={{ fill: 'var(--tile-glaze)', stroke: 'var(--tile-outline)', opacity: on(4) ? 1 : 0 }} strokeWidth="1.6" />
    </svg>
  );
}
