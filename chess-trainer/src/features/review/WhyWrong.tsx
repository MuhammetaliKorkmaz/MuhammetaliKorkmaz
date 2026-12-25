import { useMemo } from 'react';
import { useApp } from '@/app/AppContext';
import { applyUci } from '@/domain/chess/notation';
import { buildMoveInsight } from '@/domain/explain/insight';
import { InsightPanel } from './InsightPanel';
import { AnalysisCache, usePositionAnalysis } from './usePositionAnalysis';

/** Oynanan yanlış hamle neden zayıf? Motor kısaca bakar, mevcut "neden" açıklaması kullanılır. */
export function WhyWrong({ fen, uci, depth }: { fen: string; uci: string; depth: number }) {
  const { services } = useApp();
  const cache = useMemo(() => new AnalysisCache(), []);
  const deps = { engine: services.liveEngine, cache, depth, multiPv: 3 };
  const afterFen = useMemo(() => applyUci(fen, uci)!.fen, [fen, uci]);
  const before = usePositionAnalysis(fen, deps);
  const after = usePositionAnalysis(afterFen, deps);
  const insight = useMemo(() => (before?.lines.length && after?.lines.length && after.fen === afterFen ? buildMoveInsight({ fenBefore: fen, playedUci: uci, before, after }) : undefined), [before, after, fen, uci, afterFen]);
  if (!insight) return <p className="small muted" role="status">Hamlenin zayıf yanı hesaplanıyor…</p>;
  return <InsightPanel insight={insight} />;
}
