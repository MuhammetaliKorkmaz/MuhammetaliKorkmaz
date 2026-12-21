import type { PositionAnalysis } from '@/domain/types';
import { formatScore } from '@/domain/analysis/eval';
import { formatLine, pvToSan } from '@/domain/chess/notation';

interface Props {
  analysis?: PositionAnalysis;
  /** Varyanta tıklanınca: tahtada oynat */
  onPick?: (pv: string[]) => void;
  /** Varyantın üzerine gelince: tahtada önizle (null = önizlemeyi kaldır) */
  onHover?: (pv: string[] | null) => void;
  maxMoves?: number;
}

/** Motor adayları. Üzerine gelince varyant tahtada numaralı oklarla önizlenir. */
export function EngineLines({ analysis, onPick, onHover, maxMoves = 8 }: Props) {
  if (!analysis) return <div className="muted small" style={{ padding: '6px 10px' }}>Motor düşünüyor…</div>;
  if (analysis.lines.length === 0 || !analysis.lines[0]!.pv.length) return <div className="muted small" style={{ padding: '6px 10px' }}>Oyun bitti.</div>;
  return (
    <div onMouseLeave={() => onHover?.(null)}>
      {analysis.lines.map((l, i) => (
        <div key={l.rank} className="line" onClick={() => onPick?.(l.pv)} onMouseEnter={() => onHover?.(l.pv)} title="Üzerine gel: tahtada önizle · Tıkla: dene">
          <span className="rank">{i + 1}</span>
          <span className="score">{formatScore(l.score)}</span>
          <span className="moves">{formatLine(analysis.fen, pvToSan(analysis.fen, l.pv.slice(0, maxMoves)))}</span>
        </div>
      ))}
    </div>
  );
}
