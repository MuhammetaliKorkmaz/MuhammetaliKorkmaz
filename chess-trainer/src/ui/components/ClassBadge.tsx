/**
 * Hamle sınıfı simgesi (chess.com incelemesine benzer renk ve semboller, kendi çizimimiz).
 * Tahtadaki rozet, hamle listesi, açıklama paneli ve özet tablosunda aynı bileşen kullanılır.
 */
import type { MoveClass } from '@/domain/types';
import { CLASS_LABEL } from '@/i18n/tr';

const TEXT: Partial<Record<MoveClass, string>> = {
  brilliant: '!!',
  great: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

const PATHS: Partial<Record<MoveClass, string>> = {
  best: 'M12 3.2l2.7 5.5 6 .9-4.35 4.25 1.03 6-5.38-2.83-5.38 2.83 1.03-6L3.3 9.6l6-.9z',
  excellent: 'M7.5 10.5v9H4.5v-9zM9.5 19.5h7.3c.9 0 1.6-.6 1.8-1.4l1.3-5.3c.3-1.1-.6-2.3-1.8-2.3h-4.4l.7-3.4c.2-1-.6-2-1.6-2-.5 0-.9.3-1.1.7L9.5 10.5z',
  good: 'M5 12.5l4.5 4.5L19 7.5',
  book: 'M5 4.5h5.5c1.1 0 1.5.6 1.5 1.5v13c0-.9-.6-1.5-1.5-1.5H5zM19 4.5h-5.5c-1.1 0-1.5.6-1.5 1.5v13c0-.9.6-1.5 1.5-1.5H19z',
  miss: 'M7 7l10 10M17 7L7 17',
};

const FILLED: MoveClass[] = ['best', 'excellent', 'book'];

/** size: piksel ya da 'fill' (kapsayıcıyı doldurur; yazı boyutu tahtanın kare boyutundan hesaplanır) */
export function ClassBadge({ cls, size = 20, className = '' }: { cls: MoveClass; size?: number | 'fill'; className?: string }) {
  const text = TEXT[cls];
  const path = PATHS[cls];
  return (
    <span
      className={`cls-badge ${cls} ${className}`}
      style={
        size === 'fill'
          ? { width: '100%', height: '100%', fontSize: `calc(var(--sq-size) * ${text && text.length > 1 ? 0.2 : 0.26})` }
          : { width: size, height: size, fontSize: size * (text && text.length > 1 ? 0.46 : 0.58) }
      }
      title={CLASS_LABEL[cls]}
    >
      {text ?? (
        <svg viewBox="0 0 24 24" width="66%" height="66%" fill={FILLED.includes(cls) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={FILLED.includes(cls) ? 0.6 : 3} strokeLinecap="round" strokeLinejoin="round">
          <path d={path} />
        </svg>
      )}
    </span>
  );
}
