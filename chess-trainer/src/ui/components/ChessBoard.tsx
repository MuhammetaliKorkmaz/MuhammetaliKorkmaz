/**
 * Tahta bileşeni: react-chessboard üzerine ince bir katman.
 * Hamle yasallığını chess.js ile kontrol eder; dışarıya sadece UCI hamle bildirir.
 * Başka bir tahta kütüphanesine geçmek gerekirse sadece bu dosya değişir.
 */
import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import type { Color } from '@/domain/types';

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

interface Props {
  fen: string;
  orientation?: Color;
  arrows?: BoardArrow[];
  highlight?: { from: string; to: string };
  /** Verilirse kullanıcı taş oynatabilir; hamle yasal ise UCI ile çağrılır. */
  onMove?: (uci: string) => void;
  /** Sadece bu renkteki taşlar oynatılabilir */
  movableColor?: Color;
}

export function ChessBoard({ fen, orientation = 'w', arrows = [], highlight, onMove, movableColor }: Props) {
  const squareStyles = useMemo(() => {
    if (!highlight) return {};
    const style = { background: 'rgba(255, 214, 80, 0.38)' };
    return { [highlight.from]: style, [highlight.to]: style };
  }, [highlight]);

  return (
    <div className="board">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          allowDragging: !!onMove,
          arrows: arrows.map((a) => ({ startSquare: a.from, endSquare: a.to, color: a.color ?? 'rgba(80,160,255,0.8)' })),
          squareStyles,
          darkSquareStyle: { backgroundColor: '#7a8ba3' },
          lightSquareStyle: { backgroundColor: '#dfe5ee' },
          canDragPiece: ({ piece }) => {
            if (!onMove) return false;
            const color = piece.pieceType[0] as Color;
            const turn = fen.split(' ')[1] as Color;
            return color === turn && (!movableColor || color === movableColor);
          },
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (!onMove || !targetSquare) return false;
            const chess = new Chess(fen);
            const piece = chess.get(sourceSquare as never);
            const isPromotion = piece?.type === 'p' && (targetSquare[1] === '8' || targetSquare[1] === '1');
            try {
              const m = chess.move({ from: sourceSquare, to: targetSquare, promotion: isPromotion ? 'q' : undefined });
              onMove(`${m.from}${m.to}${m.promotion ?? ''}`);
              return true;
            } catch {
              return false;
            }
          },
        }}
      />
    </div>
  );
}
