/**
 * Tahta etkileşimi: sürükle-bırak, tıkla-tıkla ve klavye tek bir "kareden kareye" akışında birleşir.
 * Görünümden bağımsızdır; Board.tsx sadece dönen olay işleyicilerini bağlar.
 *
 * Klavye: Tab ile tahtaya gelinir, oklar imleci gezdirir, Enter/Boşluk taşı alır ve bırakır, Esc vazgeçer.
 * Tahtaya fareyle tıklamak odağı almaz; böylece ← → ekranın kendi hamle gezintisinde kalır.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { coords, sq } from '@/domain/chess/board';
import type { Color } from '@/domain/types';

interface Options {
  fen: string;
  orientation: Color;
  /** Bu karedeki taş şu an oynatılabilir mi */
  canPick: (square: string) => boolean;
  /** Boş kareye/oynatılamayan taşa tıklanınca da seçilebilir mi (etki alanını görmek için) */
  canInspect: (square: string) => boolean;
  /** Hamleyi dene; yasal değilse veya reddedilirse false */
  attempt: (from: string, to: string) => boolean;
  onPick?: () => void;
}

const DRAG_START_PX = 5;

export function useBoardInput({ fen, orientation, canPick, canInspect, attempt, onPick }: Options) {
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ from: string; x: number; y: number; el: HTMLElement; home: string; moving: boolean; wasSelected: boolean } | null>(null);

  useEffect(() => setSelected(null), [fen]);

  const squareAt = (board: HTMLElement, x: number, y: number): string | null => {
    const r = board.getBoundingClientRect();
    const col = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return orientation === 'w' ? sq(col, 7 - row) : sq(7 - col, row);
  };

  const pick = (square: string) => {
    if (canPick(square) || canInspect(square)) {
      setSelected(square);
      onPick?.();
    } else setSelected(null);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const board = e.currentTarget;
    const square = squareAt(board, e.clientX, e.clientY);
    if (!square) return;
    e.preventDefault(); // odak almasın, metin seçilmesin
    (document.activeElement as HTMLElement | null)?.blur?.();
    setCursor(null);
    // Tıkla-tıkla: seçili taş varsa bu kare hedef olabilir
    if (selected && selected !== square && canPick(selected) && !canPick(square)) {
      const from = selected;
      setSelected(null);
      if (attempt(from, square)) return;
      return pick(square);
    }
    const wasSelected = selected === square;
    if (!wasSelected) pick(square);
    if (!canPick(square)) {
      if (wasSelected) setSelected(null);
      return;
    }
    const el = board.querySelector<HTMLElement>(`[data-piece="${square}"]`);
    if (!el) return;
    board.setPointerCapture(e.pointerId);
    drag.current = { from: square, x: e.clientX, y: e.clientY, el, home: el.style.transform, moving: false, wasSelected };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moving) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_START_PX) return;
      d.moving = true;
      d.el.dataset.dragging = '';
    }
    const r = e.currentTarget.getBoundingClientRect();
    const half = r.width / 16;
    d.el.style.transform = `translate(${e.clientX - r.left - half}px, ${e.clientY - r.top - half}px)`;
    setHover(squareAt(e.currentTarget, e.clientX, e.clientY));
  };

  /** Bırakınca satır içi konum eski kareye alınır; hamle kabul edilirse React yeni kareyi yazar.
   *  İki durumda da tarayıcı geçişi elin bıraktığı noktadan başlatır: ya yeni kareye oturur ya geri döner. */
  const release = (d: NonNullable<typeof drag.current>, accepted: () => boolean) => {
    drag.current = null;
    setHover(null);
    if (!d.moving) return;
    delete d.el.dataset.dragging;
    d.el.style.transform = d.home;
    if (!accepted()) {
      setSelected(null);
      d.el.dataset.returning = '';
      setTimeout(() => delete d.el.dataset.returning, 300);
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const target = squareAt(e.currentTarget, e.clientX, e.clientY);
    if (!d.moving) {
      if (d.wasSelected) setSelected(null);
      drag.current = null;
      return;
    }
    release(d, () => !!target && target !== d.from && attempt(d.from, target));
  };

  const onPointerCancel = () => drag.current && release(drag.current, () => false);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (step) {
      const [f, r] = coords(cursor ?? (orientation === 'w' ? 'e2' : 'e7'));
      const dir = orientation === 'w' ? 1 : -1;
      setCursor(sq(Math.max(0, Math.min(7, f + step[0]! * dir)), Math.max(0, Math.min(7, r + step[1]! * dir))));
    } else if ((e.key === 'Enter' || e.key === ' ') && cursor) {
      if (selected && selected !== cursor && canPick(selected) && !canPick(cursor)) {
        const from = selected;
        setSelected(null);
        attempt(from, cursor);
      } else if (selected === cursor) setSelected(null);
      else pick(cursor);
    } else if (e.key === 'Escape' && selected) setSelected(null);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return {
    selected,
    cursor,
    hover,
    handlers: {
      onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown,
      onFocus: () => setCursor((c) => c ?? (orientation === 'w' ? 'e2' : 'e7')),
      onBlur: () => setCursor(null),
    },
  };
}
