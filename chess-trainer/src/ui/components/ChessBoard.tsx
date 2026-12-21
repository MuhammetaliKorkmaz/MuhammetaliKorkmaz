/**
 * Tahta bileşeni: react-chessboard üzerine katmanlar ekler.
 *  - Oklar (motor varyantları, tehditler)
 *  - Kare katmanları: son hamle, tehdit/koruma/kontrol, açılan hatlar, numaralı etiketler
 *  - Hamle sonrası anlık parlama (flashKey değişince yeniden oynar)
 *  - Sürükle-bırak VE tıkla-oyna; seçili taşın yasal kareleri ve etki alanı
 * Başka bir tahta kütüphanesine geçmek gerekirse sadece bu dosya değişir.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import type { Color, MoveClass } from '@/domain/types';
import { ClassBadge } from './ClassBadge';
import { playSound, soundForMove } from '@/ui/sound';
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

  // Ses: pozisyon değişince (oyunda gezinirken de) son hamlenin türüne göre ses çal.
  // Kullanıcının kendi hamlesinde ses tryMove içinde zaten çalındığı için tekrar çalınmaz.
  const prevFen = useRef(fen);
  const selfMoveFen = useRef<string | null>(null);
  useEffect(() => {
    const before = prevFen.current;
    prevFen.current = fen;
    if (before === fen) return;
    if (selfMoveFen.current === fen) {
      selfMoveFen.current = null;
      return;
    }
    if (!lastMove) return;
    try {
      const m = new Chess(before).move({ from: lastMove.from, to: lastMove.to, promotion: 'q' });
      playSound(soundForMove(m));
    } catch {
      // Ardışık olmayan bir pozisyona atlandı (ör. grafikte tıklama): genel hamle sesi
      playSound(new Chess(fen).inCheck() ? 'check' : 'move');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen]);

  const turn = (fen.split(' ')[1] ?? 'w') as Color;
  const canMoveColor = (c: Color) => !!onMove && c === turn && (!movableColor || c === movableColor);

  const tryMove = (from: string, to: string): boolean => {
    if (!onMove) return false;
    const chess = new Chess(fen);
    const piece = chess.get(from as never);
    const promotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined;
    try {
      const m = chess.move({ from, to, promotion });
      playSound(soundForMove(m));
      selfMoveFen.current = chess.fen();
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
    if (canMoveColor(piece.color as Color)) {
      // chess.com gibi: gidilebilecek kareler nokta, alınabilecek taşlar halka
      for (const to of legalTargets(fen, selected)) addMark(out, to, { kind: chess.get(to as never) ? 'capture' : 'legal' });
    } else if (inspect) {
      // Oynanamayan taş (ör. rakibinki): etki alanını renklerle göster
      const inf = pieceInfluence(fen, selected);
      inf.threats.forEach((s) => addMark(out, s, { kind: 'threat' }));
      inf.defends.forEach((s) => addMark(out, s, { kind: 'defend' }));
      inf.controls.forEach((s) => addMark(out, s, { kind: 'control' }));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, fen, inspect, onMove, movableColor]);

  const onSquareClick = (square: string) => {
    const chess = new Chess(fen);
    const piece = chess.get(square as never);
    if (selected && selected !== square && tryMove(selected, square)) return;
    if (piece && (inspect || canMoveColor(piece.color as Color))) {
      if (square !== selected) playSound('select');
      setSelected(square === selected ? null : square);
    } else setSelected(null);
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
                <span key={`${fen}-${moveBadge.cls}`} className="move-badge">
                  <ClassBadge cls={moveBadge.cls} size="fill" />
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
