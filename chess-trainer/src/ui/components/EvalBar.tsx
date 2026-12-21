import type { Color, Score } from '@/domain/types';
import { formatScore, winPercent } from '@/domain/analysis/eval';

/** Dikey değerlendirme çubuğu (beyaz alt kısım = beyazın kazanma şansı). */
export function EvalBar({ score, orientation = 'w' }: { score?: Score; orientation?: Color }) {
  const white = score ? winPercent(score) : 50;
  const flipped = orientation === 'b';
  const whiteBetter = white >= 50;
  return (
    <div className="evalbar" title={score ? formatScore(score) : ''} style={{ height: 'var(--board-size)', transform: flipped ? 'rotate(180deg)' : undefined }}>
      <div className="white" style={{ height: `${white}%` }} />
      {score && (
        <div
          className="label"
          style={{
            [whiteBetter ? 'bottom' : 'top']: 4,
            color: whiteBetter ? '#1c2029' : '#e7e9ee',
            transform: flipped ? 'rotate(180deg)' : undefined,
          }}
        >
          {formatScore(score).replace('+', '')}
        </div>
      )}
    </div>
  );
}
