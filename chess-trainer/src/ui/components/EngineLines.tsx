import type { PositionAnalysis } from '@/domain/types';
import { formatScore } from '@/domain/analysis/eval';
import { formatLine, pvToSan } from '@/domain/chess/notation';

/** MultiPV varyantları. Bir varyanta tıklanınca o varyantı tahtada oynatmak için bildirir. */
export function EngineLines({ analysis, onPick, maxMoves = 10 }: { analysis?: PositionAnalysis; onPick?: (pv: string[]) => void; maxMoves?: number }) {
  if (!analysis) return <div className="muted small">Motor çalışıyor…</div>;
  if (analysis.lines.length === 0 || !analysis.lines[0]!.pv.length) return <div className="muted small">Oyun bitti.</div>;
  return (
    <div className="stack" style={{ gap: 6 }}>
      {analysis.lines.map((l) => (
        <div key={l.rank} className="line" onClick={() => onPick?.(l.pv)} title="Varyantı tahtada dene">
          <span className="score">{formatScore(l.score)}</span>
          {formatLine(analysis.fen, pvToSan(analysis.fen, l.pv.slice(0, maxMoves)))}
        </div>
      ))}
      <div className="muted small">derinlik {analysis.depth}</div>
    </div>
  );
}
