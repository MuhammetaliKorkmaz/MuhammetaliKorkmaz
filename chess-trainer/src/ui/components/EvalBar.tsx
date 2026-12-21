import type { Color, Score } from '@/domain/types';
import { formatScore, winPercent } from '@/domain/analysis/eval';

export function EvalBar({ score, orientation = 'w' }: { score?: Score; orientation?: Color }) {
  const white = score ? winPercent(score) : 50;
  return (
    <div className="evalbar" title={score ? formatScore(score) : ''} style={{ transform: orientation === 'b' ? 'rotate(180deg)' : undefined }}>
      <div className="white" style={{ height: `${white}%` }} />
      <div className="label" style={{ bottom: 2, transform: orientation === 'b' ? 'rotate(180deg)' : undefined }}>
        {score ? formatScore(score) : ''}
      </div>
    </div>
  );
}
