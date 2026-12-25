import type { Color } from '@/domain/types';
import { coords } from '@/domain/chess/board';
import { uniqueArrows, type BoardArrow } from './types';

const CELL = 100;

function center(square: string, orientation: Color): [number, number] {
  const [f, r] = coords(square);
  return orientation === 'w' ? [f * CELL + 50, (7 - r) * CELL + 50] : [(7 - f) * CELL + 50, r * CELL + 50];
}

/** Oklar: kuyruğunda küçük bir karo, ucunda üçgen. At hamlesi köşeli çizilir. */
export function Arrows({ arrows, orientation }: { arrows: BoardArrow[]; orientation: Color }) {
  if (!arrows.length) return null;
  return (
    <svg className="board-arrows" viewBox="0 0 800 800" aria-hidden>
      {uniqueArrows(arrows).map((a) => {
        const [x1, y1] = center(a.from, orientation);
        const [x2, y2] = center(a.to, orientation);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const knight = Math.abs(dx * dy) === 2 * CELL * CELL;
        const [ex, ey] = knight ? (Math.abs(dx) > Math.abs(dy) ? [x2, y1] : [x1, y2]) : [x1, y1];
        const len = Math.hypot(x2 - ex, y2 - ey);
        const [ux, uy] = [(x2 - ex) / len, (y2 - ey) / len];
        const [hx, hy] = [x2 - ux * 14, y2 - uy * 14]; // ok ucu
        const [bx, by] = [hx - ux * 34, hy - uy * 34]; // ucun tabanı
        return (
          <g key={`${a.from}${a.to}`} style={{ color: `var(--arrow-${a.kind})`, opacity: a.strength ?? 1 }}>
            <path d={`M${x1} ${y1 - 13} L${x1 + 13} ${y1} L${x1} ${y1 + 13} L${x1 - 13} ${y1} Z`} fill="currentColor" />
            <path d={`M${x1} ${y1} ${knight ? `L${ex} ${ey}` : ''} L${bx} ${by}`} fill="none" stroke="currentColor" strokeWidth="13" strokeLinejoin="miter" />
            <path d={`M${hx} ${hy} L${bx - uy * 21} ${by + ux * 21} L${bx + uy * 21} ${by - ux * 21} Z`} fill="currentColor" />
          </g>
        );
      })}
    </svg>
  );
}
