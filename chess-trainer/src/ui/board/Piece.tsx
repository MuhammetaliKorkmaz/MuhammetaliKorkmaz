import type { PieceType } from '@/domain/chess/board';
import type { Color } from '@/domain/types';
import { PIECE_SHAPES } from './pieceShapes';

export function PieceArt({ type, color }: { type: PieceType; color: Color }) {
  const s = PIECE_SHAPES[type];
  const body = s.body.map((d) => <path key={d} d={d} />);
  return (
    <svg viewBox="0 0 100 100" className={`piece-art ${color}`} aria-hidden>
      {color === 'b' && <g className="halo">{body}</g>}
      <g className="body">{body}</g>
      <g className="line">{s.line?.map((d) => <path key={d} d={d} />)}</g>
      <g className="dot">{s.dot?.map((d) => <path key={d} d={d} />)}</g>
    </svg>
  );
}
