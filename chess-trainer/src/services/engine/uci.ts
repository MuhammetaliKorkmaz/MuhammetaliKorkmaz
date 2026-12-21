/**
 * UCI protokol çıktısını çözümleyen saf fonksiyonlar (Worker'dan bağımsız, test edilebilir).
 */
import type { Color, EngineLine, Score } from '@/domain/types';

export interface UciInfo {
  depth: number;
  multipv: number;
  /** Sırası gelen tarafın bakış açısından skor (UCI standardı) */
  score: Score;
  pv: string[];
}

export function parseInfoLine(line: string): UciInfo | null {
  if (!line.startsWith('info ') || !line.includes(' pv ') || !line.includes(' score ')) return null;
  const tokens = line.split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let score: Score | null = null;
  let pv: string[] = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'depth') depth = Number(tokens[++i]);
    else if (t === 'multipv') multipv = Number(tokens[++i]);
    else if (t === 'score') {
      const kind = tokens[++i];
      const value = Number(tokens[++i]);
      if (kind === 'cp') score = { kind: 'cp', value };
      else if (kind === 'mate') score = { kind: 'mate', value };
      // "lowerbound/upperbound" ara sonuçları güvenilmez; atla
      if (tokens[i + 1] === 'lowerbound' || tokens[i + 1] === 'upperbound') return null;
    } else if (t === 'pv') {
      pv = tokens.slice(i + 1).filter(Boolean);
      break;
    }
  }
  if (!score || pv.length === 0) return null;
  return { depth, multipv, score, pv };
}

export function parseBestMove(line: string): string | null {
  const m = /^bestmove (\S+)/.exec(line);
  return m ? m[1]! : null;
}

/** Sırası gelen tarafın skorunu beyaz açısına çevirir. */
export function toWhitePov(score: Score, sideToMove: Color): Score {
  if (sideToMove === 'w') return score;
  return { kind: score.kind, value: -score.value } as Score;
}

/** Biriken info satırlarından derinliğe göre en güncel MultiPV listesi. */
export class LineCollector {
  private readonly lines = new Map<number, EngineLine>();
  constructor(private readonly sideToMove: Color) {}

  push(info: UciInfo): void {
    this.lines.set(info.multipv, {
      rank: info.multipv,
      depth: info.depth,
      score: toWhitePov(info.score, this.sideToMove),
      pv: info.pv,
    });
  }

  snapshot(): EngineLine[] {
    return [...this.lines.values()].sort((a, b) => a.rank - b.rank);
  }

  get depth(): number {
    return this.lines.get(1)?.depth ?? 0;
  }
}
