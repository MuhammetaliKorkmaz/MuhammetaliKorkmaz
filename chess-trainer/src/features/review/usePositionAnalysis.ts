/**
 * Bir pozisyonun analizini getirir: önce kayıtlı oyun analizinden, sonra oturum önbelleğinden,
 * yoksa canlı motordan (derinlik arttıkça güncellenerek).
 */
import { useEffect, useState } from 'react';
import type { AnalysisEngine } from '@/domain/ports';
import type { PositionAnalysis } from '@/domain/types';
import { positionKey } from '@/domain/chess/notation';

export class AnalysisCache {
  private map = new Map<string, PositionAnalysis>();
  get(fen: string, minDepth: number, minLines: number) {
    const a = this.map.get(positionKey(fen));
    return a && a.depth >= minDepth && a.lines.length >= Math.min(minLines, 1) ? a : undefined;
  }
  put(a: PositionAnalysis) {
    const prev = this.map.get(positionKey(a.fen));
    if (!prev || prev.depth <= a.depth) this.map.set(positionKey(a.fen), a);
  }
}

export function usePositionAnalysis(
  fen: string | undefined,
  deps: { engine: () => AnalysisEngine; cache: AnalysisCache; depth: number; multiPv: number },
): PositionAnalysis | undefined {
  const { engine, cache, depth, multiPv } = deps;
  const [result, setResult] = useState<PositionAnalysis | undefined>(() => (fen ? cache.get(fen, depth, multiPv) : undefined));

  useEffect(() => {
    if (!fen) {
      setResult(undefined);
      return;
    }
    const cached = cache.get(fen, depth, multiPv);
    if (cached) {
      setResult(cached);
      return;
    }
    setResult(undefined);
    const ctrl = new AbortController();
    engine()
      .analyze(fen, {
        depth,
        multiPv,
        signal: ctrl.signal,
        onUpdate: (partial) => !ctrl.signal.aborted && setResult(partial),
      })
      .then((a) => {
        cache.put(a);
        if (!ctrl.signal.aborted) setResult(a);
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [fen, engine, cache, depth, multiPv]);

  return result;
}
