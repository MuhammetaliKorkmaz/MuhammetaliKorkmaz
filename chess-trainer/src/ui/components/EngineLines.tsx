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
  if (!analysis) return <p className="muted small section">Motor hesaplıyor…</p>;
  if (!analysis.lines[0]?.pv.length) return <p className="muted small section">Oyun bitti; oynanacak hamle yok.</p>;
  return (
    <div onMouseLeave={() => onHover?.(null)}>
      {analysis.lines.map((l) => (
        <button key={l.rank} className="line-btn" onClick={() => onPick?.(l.pv)} onMouseEnter={() => onHover?.(l.pv)} onFocus={() => onHover?.(l.pv)} onBlur={() => onHover?.(null)} title="Üzerine gel: tahtada önizle. Tıkla: dene.">
          <b>{formatScore(l.score)}</b>
          <span>{formatLine(analysis.fen, pvToSan(analysis.fen, l.pv.slice(0, maxMoves)))}</span>
        </button>
      ))}
    </div>
  );
}
