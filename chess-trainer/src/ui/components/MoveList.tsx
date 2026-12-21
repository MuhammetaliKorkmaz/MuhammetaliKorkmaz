import { useEffect, useRef } from 'react';
import type { MoveClass } from '@/domain/types';
import { CLASS_SYMBOL } from '@/domain/analysis/classify';

export interface MoveListItem {
  ply: number;
  san: string;
  classification?: MoveClass;
}

const SHOW_SYMBOL: MoveClass[] = ['brilliant', 'book', 'best', 'inaccuracy', 'mistake', 'blunder'];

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
        <span className={m.classification && ['inaccuracy', 'mistake', 'blunder'].includes(m.classification) ? `c-${m.classification}` : ''}>{m.san}</span>
        {m.classification && SHOW_SYMBOL.includes(m.classification) && (
          <span className={`sym c-${m.classification}`}>{CLASS_SYMBOL[m.classification]}</span>
        )}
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
