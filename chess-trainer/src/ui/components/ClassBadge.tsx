/** Hamle sınıfı rozeti: sekiz köşeli yıldız içinde standart satranç işareti (!!, !, ?!, ?, ??) veya küçük bir şekil. */
import type { MoveClass } from '@/domain/types';
import { CLASS_LABEL } from '@/i18n/tr';
import { STAR_POINTS } from './Karo';

const TEXT: Partial<Record<MoveClass, string>> = { brilliant: '!!', great: '!', inaccuracy: '?!', mistake: '?', blunder: '??' };
/** 24x24, kare uçlu çizgiler */
const SHAPE: Partial<Record<MoveClass, string>> = {
  best: 'M12 4 L20 12 L12 20 L4 12 Z',
  excellent: 'M12 5 L19 12 L12 19 L5 12 Z',
  good: 'M5 12.5 L10 17.5 L19 7',
  book: 'M5 5 H19 V19 H5 Z M12 5 V19',
  miss: 'M6 6 L18 18 M18 6 L6 18',
};

/** size: piksel ya da 'fill' (kapsayıcıyı doldurur; yazı boyutu tahtanın kare boyutundan gelir) */
export function ClassBadge({ cls, size = 20 }: { cls: MoveClass; size?: number | 'fill' }) {
  const text = TEXT[cls];
  const scale = text && text.length > 1 ? 0.44 : 0.56;
  const box = size === 'fill' ? { width: '100%', height: '100%', fontSize: `calc(var(--sq) * ${scale * 0.45})` } : { width: size, height: size, fontSize: size * scale };
  return (
    <span className={`cls-badge c-${cls}`} style={box} role="img" aria-label={CLASS_LABEL[cls]} title={CLASS_LABEL[cls]}>
      <svg className="star" viewBox="0 0 100 100" aria-hidden><polygon points={STAR_POINTS} /></svg>
      <span className="glyph">
        {text ?? (
          <svg viewBox="0 0 24 24" width="1em" height="1em" fill={cls === 'best' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={3} aria-hidden><path d={SHAPE[cls]} /></svg>
        )}
      </span>
    </span>
  );
}
