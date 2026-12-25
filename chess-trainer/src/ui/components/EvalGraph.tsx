/**
 * Oyun boyunca değerlendirme grafiği. Tıklanan noktadaki hamleye gider.
 * Kullanıcının hataları renkli noktalarla işaretlenir.
 */
import { useRef } from 'react';
import type { Color, MoveAnalysis } from '@/domain/types';
import { winPercent } from '@/domain/analysis/eval';
import { isError } from '@/domain/analysis/classify';

const W = 600;
const H = 76;

export function EvalGraph({ moves, current, userColor, onSelect }: { moves: MoveAnalysis[]; current: number; userColor: Color; onSelect: (ply: number) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  if (moves.length === 0) return null;
  // Nokta i: i. yarım hamleden sonraki pozisyon (0 = başlangıç); kullanıcı açısından yukarı = iyi
  const values = [moves[0]!.before.lines[0]?.score, ...moves.map((m) => m.after.lines[0]?.score)].map((s) => {
    const w = s ? winPercent(s) : 50;
    return userColor === 'w' ? w : 100 - w;
  });
  const n = values.length - 1 || 1;
  const x = (i: number) => (i / n) * W;
  const y = (v: number) => H - (v / 100) * H;
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  // Kullanıcının hataları + parlak/harika hamleleri işaretlenir
  const errors = moves.filter((m) => m.color === userColor && (isError(m.classification) || m.classification === 'brilliant' || m.classification === 'great'));

  const pick = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    onSelect(Math.max(0, Math.min(n, Math.round(((clientX - r.left) / r.width) * n))));
  };

  return (
    <svg ref={ref} className="evalgraph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Oyun boyunca değerlendirme" onClick={(e) => pick(e.clientX)}>
      <path d={area} style={{ fill: 'var(--action-soft)' }} />
      <path d={line} fill="none" style={{ stroke: 'var(--action)' }} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} style={{ stroke: 'var(--line-strong)' }} vectorEffect="non-scaling-stroke" />
      <line x1={x(current)} x2={x(current)} y1="0" y2={H} style={{ stroke: 'var(--text)' }} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {errors.map((m) => (
        <line key={m.ply} x1={x(m.ply)} x2={x(m.ply)} y1={y(values[m.ply]!) - 5} y2={y(values[m.ply]!) + 5} style={{ stroke: `var(--${m.classification})` }} strokeWidth="6" vectorEffect="non-scaling-stroke">
          <title>{m.san}</title>
        </line>
      ))}
    </svg>
  );
}
