import { useEffect, useRef } from 'react';
import type { MoveClass } from '@/domain/types';
import { ClassBadge } from './ClassBadge';

export interface MoveListItem {
  ply: number;
  san: string;
  classification?: MoveClass;
}

/** Numaralı hamle listesi. current: seçili ply (0 = başlangıç pozisyonu). Seçili hamle görünür alana kaydırılır. */
export function MoveList({ moves, current, onSelect }: { moves: MoveListItem[]; current: number; onSelect: (ply: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const rows: [MoveListItem | undefined, MoveListItem | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  const cell = (m?: MoveListItem) =>
    m ? (
      <button aria-current={m.ply === current} onClick={() => onSelect(m.ply)}>
        {m.classification && <ClassBadge cls={m.classification} size={18} />}
        {m.san}
      </button>
    ) : (
      <span />
    );
  return (
    <div className="movelist" ref={ref}>
      {rows.map(([w, b], i) => (
        <div key={i} style={{ display: 'contents' }}>
          <span className="no">{i + 1}.</span>
          {cell(w)}
          {cell(b)}
        </div>
      ))}
    </div>
  );
}
