import type { Color, Score } from '@/domain/types';
import { formatScore, winPercent } from '@/domain/analysis/eval';

/** Dikey değerlendirme çubuğu (açık kısım = beyazın kazanma şansı). */
export function EvalBar({ score, orientation = 'w' }: { score?: Score; orientation?: Color }) {
  const white = score ? winPercent(score) : 50;
  const flipped = orientation === 'b';
  const onWhite = white >= 50;
  return (
    <div className={`evalbar ${flipped ? 'flipped' : ''}`} role="img" aria-label={score ? `Değerlendirme ${formatScore(score)}` : 'Değerlendirme bekleniyor'}>
      <div className="white" style={{ height: `${white}%` }} />
      {score && <div className={`label ${onWhite ? 'on-white' : ''}`} style={{ [onWhite === !flipped ? 'bottom' : 'top']: 5 }}>{formatScore(score).replace(/^\+/, '')}</div>}
    </div>
  );
}
