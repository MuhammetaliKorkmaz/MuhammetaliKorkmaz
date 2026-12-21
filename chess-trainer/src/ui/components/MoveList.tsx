import type { MoveClass } from '@/domain/types';
import { CLASS_SYMBOL } from '@/domain/analysis/classify';

export interface MoveListItem {
  ply: number;
  san: string;
  classification?: MoveClass;
}

/** Numaralı hamle listesi. current: seçili ply (0 = başlangıç pozisyonu). */
export function MoveList({ moves, current, onSelect }: { moves: MoveListItem[]; current: number; onSelect: (ply: number) => void }) {
  const rows: [MoveListItem | undefined, MoveListItem | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  const cell = (m?: MoveListItem) =>
    m ? (
      <span className={`mv ${m.ply === current ? 'current' : ''} ${m.classification ? `c-${m.classification}` : ''}`} onClick={() => onSelect(m.ply)}>
        {m.san}
        {m.classification ? ` ${CLASS_SYMBOL[m.classification]}` : ''}
      </span>
    ) : (
      <span />
    );
  return (
    <div className="movelist">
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
