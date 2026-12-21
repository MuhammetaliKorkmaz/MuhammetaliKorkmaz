import { useEffect, useRef } from 'react';
import type { MoveClass } from '@/domain/types';
import { isError } from '@/domain/analysis/classify';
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
    ref.current?.querySelector('.mv.current')?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const rows: [MoveListItem | undefined, MoveListItem | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  const cell = (m?: MoveListItem) =>
    m ? (
      <span className={`mv ${m.ply === current ? 'current' : ''}`} onClick={() => onSelect(m.ply)}>
        {m.classification && <ClassBadge cls={m.classification} size={15} />}
        <span className={m.classification && (isError(m.classification) || m.classification === 'brilliant' || m.classification === 'great') ? `c-${m.classification}` : ''}>{m.san}</span>
      </span>
    ) : (
      <span />
    );
  return (
    <div className="movelist" ref={ref}>
      {rows.map(([w, b], i) => (
        <div key={i} style={{ display: 'contents' }}>
          <span className="num">{i + 1}.</span>
          {cell(w)}
          {cell(b)}
        </div>
      ))}
    </div>
  );
}
