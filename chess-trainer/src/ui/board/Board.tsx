/**
 * Uygulamanın tahtası. Ekranlar sadece bu bileşeni kullanır.
 *  - Taşlar aynı DOM öğesi olarak izlenir; hamlede kayar, bırakılınca kareye oturur, reddedilince döner
 *  - Oklar, son hamle, yasal hamle, etki alanı ve rozetler
 *  - Etkileşim useBoardInput'ta, sesler audio/ altında, renkler design/tokens.ts'te
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Color } from '@/domain/types';
import { Board as Position, coords, sq, type PieceType } from '@/domain/chess/board';
import { legalTargets, pieceInfluence } from '@/domain/chess/influence';
import { playSound } from '@/audio/player';
import { soundBetween, soundForMove } from '@/audio/moveSound';
import { PIECE_NAME } from '@/i18n/tr';
import { ClassBadge } from '@/ui/components/ClassBadge';
import { Arrows } from './Arrows';
import { PieceArt } from './Piece';
import { trackPosition, type Tracked } from './tracking';
import { useBoardInput } from './useBoardInput';
import { addMark, type BoardArrow, type MoveBadge, type SquareMarks } from './types';

export interface BoardProps {
  fen: string;
  orientation?: Color;
  arrows?: BoardArrow[];
  lastMove?: { from: string; to: string };
  /** Kalıcı kare işaretleri */
  marks?: SquareMarks;
  /** Kısa süre parlayan işaretler; key her değiştiğinde yeniden oynar */
  flash?: { key: string; marks: SquareMarks };
  /** Verilirse taş oynatılabilir. Yasal hamle UCI ile bildirilir; `false` dönerse taş yerine döner. */
  onMove?: (uci: string) => boolean | void;
  /** Sadece bu renkteki taşlar oynatılabilir */
  movableColor?: Color;
  /** Oynatılamayan taşa tıklanınca etki alanını göster */
  inspect?: boolean;
  /** Son hamlenin sınıfı: hedef karede rozet, son hamle kareleri sınıf renginde */
  badge?: MoveBadge;
}

const FILES = 'abcdefgh';
const COLOR_NAME: Record<Color, string> = { w: 'beyaz', b: 'siyah' };
const TURN_NAME: Record<Color, string> = { w: 'beyazda', b: 'siyahta' };

export function Board({ fen, orientation = 'w', arrows = [], lastMove, marks, flash, onMove, movableColor, inspect = true, badge }: BoardProps) {
  // Pozisyon değişince taşları eşle (render sırasında türetilen durum)
  const [tracked, setTracked] = useState<Tracked>(() => trackPosition(null, fen));
  if (tracked.fen !== fen) setTracked(trackPosition(tracked, fen));

  const position = useMemo(() => new Position(fen), [fen]);
  const turn = (fen.split(' ')[1] ?? 'w') as Color;
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => setPromotion(null), [fen]);

  // Ses: pozisyon dışarıdan değişince (gezinme, rakibin cevabı) çalar; kullanıcının hamlesi zaten çalmıştır.
  const previous = useRef(fen);
  const played = useRef<string | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = fen;
    if (before === fen) return;
    if (played.current === fen) played.current = null;
    else if (lastMove) playSound(soundBetween(before, fen));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen]);

  const canPick = (square: string) => {
    const p = position.get(square);
    return !!onMove && !!p && p.color === turn && (!movableColor || p.color === movableColor);
  };

  const commit = (from: string, to: string, promo?: string): boolean => {
    try {
      const move = new Chess(fen).move({ from, to, promotion: promo });
      played.current = move.after;
      if (onMove?.(`${move.from}${move.to}${move.promotion ?? ''}`) === false) {
        played.current = null;
        return false;
      }
      playSound(soundForMove(move));
      return true;
    } catch {
      return false;
    }
  };

  const attempt = (from: string, to: string): boolean => {
    const legal = legalTargets(fen, from).includes(to);
    if (legal && position.get(from)?.type === 'p' && /[18]$/.test(to)) {
      setPromotion({ from, to });
      return false; // taş seçimi bekler; hamle seçimden sonra yapılır
    }
    return legal && commit(from, to);
  };

  const { selected, cursor, hover, handlers } = useBoardInput({
    fen, orientation, canPick, attempt,
    canInspect: (s) => inspect && !!position.get(s),
    onPick: () => playSound('select'),
  });

  const targets = useMemo(() => (selected && canPick(selected) ? new Set(legalTargets(fen, selected)) : new Set<string>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, fen, onMove, movableColor]);

  const shownMarks = useMemo(() => {
    if (!selected || targets.size || !inspect || canPick(selected)) return marks ?? {};
    const out: SquareMarks = {};
    for (const [s, list] of Object.entries(marks ?? {})) out[s] = [...list];
    const inf = pieceInfluence(fen, selected);
    inf.threats.forEach((s) => addMark(out, s, { kind: 'threat' }));
    inf.defends.forEach((s) => addMark(out, s, { kind: 'defend' }));
    inf.controls.forEach((s) => addMark(out, s, { kind: 'control' }));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, targets, marks, fen, inspect]);

  const place = (square: string) => {
    const [f, r] = coords(square);
    return orientation === 'w' ? [f, 7 - r] : [7 - f, r];
  };
  const squares = Array.from({ length: 64 }, (_, i) => (orientation === 'w' ? sq(i % 8, 7 - Math.floor(i / 8)) : sq(7 - (i % 8), Math.floor(i / 8))));

  const describe = (square: string) => {
    const p = position.get(square);
    const what = p ? `${COLOR_NAME[p.color]} ${PIECE_NAME[p.type]}` : 'boş';
    return `${square}, ${what}${targets.has(square) ? ', buraya oynanabilir' : ''}${selected === square ? `, seçili, ${targets.size} yasal hamle` : ''}`;
  };

  return (
    <div className="board-shell">
      <div className="board" role="application" tabIndex={0}
        aria-label={`Satranç tahtası. Sıra ${TURN_NAME[turn]}. Oklarla gez, Enter ile taşı al ve bırak.`} {...handlers}>
        {squares.map((s, i) => {
          const [f, r] = coords(s);
          const dark = (f + r) % 2 === 0;
          const isLast = lastMove && (lastMove.from === s || lastMove.to === s);
          return (
            <div key={s} data-square={s}
              className={['sq', dark ? 'dark' : 'light', isLast && 'last', isLast && badge && `cls-${badge.cls}`, selected === s && 'selected',
                targets.has(s) && (position.get(s) ? 'capture' : 'legal'), cursor === s && 'cursor', hover === s && targets.has(s) && 'hover'].filter(Boolean).join(' ')}>
              <i className="legal-mark" />
              {i % 8 === 0 && <span className="coord rank">{s[1]}</span>}
              {i >= 56 && <span className="coord file">{FILES[f]}</span>}
              {shownMarks[s]?.map((m, k) => <span key={`${m.kind}${k}`} className={`mark ${m.kind}`}>{m.label && <b>{m.label}</b>}</span>)}
              {flash?.marks[s]?.map((m, k) => <span key={`${flash.key}${m.kind}${k}`} className={`mark flash ${m.kind}`} />)}
            </div>
          );
        })}

        {tracked.gone.map((p) => {
          const [x, y] = place(p.square);
          return <div key={`x${p.id}${tracked.fen}`} className="piece gone" style={{ transform: `translate(${x! * 100}%, ${y! * 100}%)` }}><PieceArt type={p.type} color={p.color} /></div>;
        })}
        {tracked.pieces.map((p) => {
          const [x, y] = place(p.square);
          return (
            <div key={p.id} data-piece={p.square} className={`piece ${canPick(p.square) ? 'movable' : ''}`} style={{ transform: `translate(${x! * 100}%, ${y! * 100}%)` }}>
              <PieceArt type={p.type} color={p.color} />
            </div>
          );
        })}

        <Arrows arrows={arrows} orientation={orientation} />

        {badge && (() => {
          const [x, y] = place(badge.square);
          return <div key={fen} className="board-badge" style={{ left: `${x! * 12.5}%`, top: `${y! * 12.5}%` }}><ClassBadge cls={badge.cls} size="fill" /></div>;
        })()}
      </div>

      {promotion && (
        <PromotionPicker color={turn} column={place(promotion.to)[0]!} top={place(promotion.to)[1] === 0}
          onPick={(t) => (setPromotion(null), commit(promotion.from, promotion.to, t))} onCancel={() => setPromotion(null)} />
      )}
      <span className="sr-only" aria-live="polite">{cursor ? describe(cursor) : ''}</span>
    </div>
  );
}

function PromotionPicker({ color, column, top, onPick, onCancel }: { color: Color; column: number; top: boolean; onPick: (t: PieceType) => void; onCancel: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const options: PieceType[] = ['q', 'n', 'r', 'b'];
  return (
    <div className="promotion-scrim" onPointerDown={(e) => e.target === e.currentTarget && onCancel()} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onCancel())}>
      <div className="promotion" role="dialog" aria-label="Piyon neye dönüşsün?" style={{ left: `${column * 12.5}%`, [top ? 'top' : 'bottom']: 0 }}>
        {options.map((t, i) => (
          <button key={t} ref={i === 0 ? first : undefined} aria-label={PIECE_NAME[t]} title={PIECE_NAME[t]} onClick={() => onPick(t)}><PieceArt type={t} color={color} /></button>
        ))}
      </div>
    </div>
  );
}
