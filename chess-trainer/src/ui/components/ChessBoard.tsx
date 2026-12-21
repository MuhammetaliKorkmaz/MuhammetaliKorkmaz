/**
 * Tahta bileşeni: react-chessboard üzerine katmanlar ekler.
 *  - Oklar (motor varyantları, tehditler)
 *  - Kare katmanları: son hamle, tehdit/koruma/kontrol, açılan hatlar, numaralı etiketler
 *  - Hamle sonrası anlık parlama (flashKey değişince yeniden oynar)
 *  - Sürükle-bırak VE tıkla-oyna; seçili taşın yasal kareleri ve etki alanı
 * Başka bir tahta kütüphanesine geçmek gerekirse sadece bu dosya değişir.
 */
import { useEffect, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import type { Color, MoveClass } from '@/domain/types';
import { CLASS_SYMBOL } from '@/domain/analysis/classify';
import { CLASS_LABEL } from '@/i18n/tr';
import { legalTargets, pieceInfluence } from '@/domain/chess/influence';

export type OverlayKind = 'last' | 'selected' | 'threat' | 'defend' | 'control' | 'opened' | 'opp' | 'exposed' | 'target' | 'legal' | 'capture' | 'step';

export interface SquareMark {
  kind: OverlayKind;
  /** Karenin köşesinde gösterilecek kısa etiket (ör. varyant adım numarası) */
  label?: string;
}

export type SquareMarks = Record<string, SquareMark[]>;

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

interface Props {
  fen: string;
  orientation?: Color;
  arrows?: BoardArrow[];
  lastMove?: { from: string; to: string };
  /** Kalıcı kare katmanları */
  marks?: SquareMarks;
  /** Anlık parlayan katmanlar; flashKey her değiştiğinde animasyon yeniden oynar */
  flash?: { key: string; marks: SquareMarks };
  /** Verilirse kullanıcı taş oynatabilir; yasal hamle UCI ile bildirilir */
  onMove?: (uci: string) => void;
  /** Sadece bu renkteki taşlar oynatılabilir */
  movableColor?: Color;
  /** Bir taşa tıklanınca etki alanını göster */
  inspect?: boolean;
  /** Son hamlenin değerlendirmesi: hedef karede rozet + son hamle karelerini sınıf renginde boyar */
  moveBadge?: { square: string; cls: MoveClass };
}

function BadgeGlyph({ cls }: { cls: MoveClass }) {
  if (cls === 'book') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16" />
      </svg>
    );
  }
  return <>{CLASS_SYMBOL[cls]}</>;
}

/**
 * Aynı iki kare arasındaki okları teke indirir (ilk gelen kalır).
 * react-chessboard okları "başlangıç-bitiş" karesine göre anahtarlar; aynı anahtar iki kez gelirse
 * React eski okları silemez ve tahtada artık oklar birikir.
 */
export function uniqueArrows(arrows: BoardArrow[]): BoardArrow[] {
  const seen = new Set<string>();
  return arrows.filter((a) => a.from !== a.to && !seen.has(a.from + a.to) && !!seen.add(a.from + a.to));
}

export function addMark(marks: SquareMarks, square: string, mark: SquareMark) {
  (marks[square] ??= []).push(mark);
}

export function ChessBoard({ fen, orientation = 'w', arrows = [], lastMove, marks, flash, onMove, movableColor, inspect = true, moveBadge }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => setSelected(null), [fen]);

  const turn = (fen.split(' ')[1] ?? 'w') as Color;
  const canMoveColor = (c: Color) => !!onMove && c === turn && (!movableColor || c === movableColor);

  const tryMove = (from: string, to: string): boolean => {
    if (!onMove) return false;
    const chess = new Chess(fen);
    const piece = chess.get(from as never);
    const promotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined;
    try {
      const m = chess.move({ from, to, promotion });
      onMove(`${m.from}${m.to}${m.promotion ?? ''}`);
      setSelected(null);
      return true;
    } catch {
      return false;
    }
  };

  // Seçili taşın katmanları: yasal kareler + etki alanı
  const selectionMarks = useMemo(() => {
    const out: SquareMarks = {};
    if (!selected) return out;
    addMark(out, selected, { kind: 'selected' });
    const chess = new Chess(fen);
    const piece = chess.get(selected as never);
    if (!piece) return out;
    if (inspect) {
      const inf = pieceInfluence(fen, selected);
      inf.threats.forEach((s) => addMark(out, s, { kind: 'threat' }));
      inf.defends.forEach((s) => addMark(out, s, { kind: 'defend' }));
      inf.controls.forEach((s) => addMark(out, s, { kind: 'control' }));
    }
    if (canMoveColor(piece.color as Color)) {
      for (const to of legalTargets(fen, selected)) addMark(out, to, { kind: chess.get(to as never) ? 'capture' : 'legal' });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, fen, inspect, onMove, movableColor]);

  const onSquareClick = (square: string) => {
    const chess = new Chess(fen);
    const piece = chess.get(square as never);
    if (selected && selected !== square && tryMove(selected, square)) return;
    if (piece && (inspect || canMoveColor(piece.color as Color))) setSelected(square === selected ? null : square);
    else setSelected(null);
  };

  const staticMarks = useMemo(() => {
    const out: SquareMarks = {};
    if (lastMove) {
      addMark(out, lastMove.from, { kind: 'last' });
      addMark(out, lastMove.to, { kind: 'last' });
    }
    for (const [s, list] of Object.entries(marks ?? {})) list.forEach((m) => addMark(out, s, m));
    for (const [s, list] of Object.entries(selectionMarks)) list.forEach((m) => addMark(out, s, m));
    return out;
  }, [lastMove, marks, selectionMarks]);

  return (
    <div className="board">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          allowDragging: !!onMove,
          animationDurationInMs: 180,
          arrows: uniqueArrows(arrows).map((a) => ({ startSquare: a.from, endSquare: a.to, color: a.color })),
          // Kenar karelerdeki hamle rozeti tahtanın dışına taşabilsin
          boardStyle: { overflow: 'visible' },
          darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
          lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
          squareRenderer: ({ square, children }) => (
            <div className="sq">
              {staticMarks[square]?.map((m, i) => (
                <div key={`s${i}${m.kind}`} className={`ov ${m.kind === 'capture' ? 'legal capture' : m.kind}${m.kind === 'last' && moveBadge ? ` cls-${moveBadge.cls}` : ''}`}>
                  {m.label && <span className="lbl">{m.label}</span>}
                </div>
              ))}
              {flash?.marks[square]?.map((m, i) => (
                <div key={`${flash.key}-${i}-${m.kind}`} className={`ov flash ${m.kind}`} />
              ))}
              <div className="pc">{children}</div>
              {moveBadge?.square === square && (
                <span key={`${fen}-${moveBadge.cls}`} className={`move-badge ${moveBadge.cls}`} title={CLASS_LABEL[moveBadge.cls]}>
                  <BadgeGlyph cls={moveBadge.cls} />
                </span>
              )}
            </div>
          ),
          canDragPiece: ({ piece }) => canMoveColor(piece.pieceType[0] as Color),
          onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? tryMove(sourceSquare, targetSquare) : false),
          onSquareClick: ({ square }) => onSquareClick(square),
        }}
      />
    </div>
  );
}
