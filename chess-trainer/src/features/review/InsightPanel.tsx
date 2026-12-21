/**
 * "Neden?" paneli: bir hamlenin değerlendirmesi, çürütmesi ve daha iyi alternatifi.
 * Açıklama metni hazır cümle bankasından üretilir (src/i18n/phrases.tr.ts).
 * Varyant düğmelerinin üzerine gelince tahtada önizleme yapılır.
 */
import { useEffect, useState } from 'react';
import { useApp, useProfileRating } from '@/app/AppContext';
import type { MoveInsight } from '@/domain/explain/insight';
import { explainWithTemplate } from '@/domain/explain/templateExplainer';
import { humanMoveStats } from '@/application/explainMove';
import { CLASS_LABEL, CONCEPT_LABEL, MOTIF_LABEL } from '@/i18n/tr';
import { isError } from '@/domain/analysis/classify';
import { ClassBadge } from '@/ui/components/ClassBadge';
import { formatScore } from '@/domain/analysis/eval';
import { Explanation } from '@/ui/components/Explanation';
import { Icon } from '@/ui/components/Icon';

interface Props {
  insight: MoveInsight;
  /** Varyantı tahtada dene (deneme moduna geçer) */
  onTryLine: (fen: string, pv: string[]) => void;
  /** Varyantı tahtada geçici önizle (null = kapat) */
  onPreview?: (fen: string | null, pv: string[] | null) => void;
}

export function ClassIcon({ cls }: { cls: MoveInsight['classification'] }) {
  return <ClassBadge cls={cls} size={26} />;
}

export function InsightPanel({ insight, onTryLine, onPreview }: Props) {
  const { services } = useApp();
  const rating = useProfileRating();
  const [human, setHuman] = useState<MoveInsight['human']>();
  const [humanState, setHumanState] = useState<'idle' | 'loading' | string>('idle');

  useEffect(() => {
    setHuman(undefined);
    setHumanState('idle');
  }, [insight.fenBefore, insight.played.uci]);

  const full: MoveInsight = { ...insight, human };

  const loadHuman = async () => {
    setHumanState('loading');
    try {
      setHuman({ rating, moves: await humanMoveStats(services.human, insight.fenBefore, rating) });
      setHumanState('idle');
    } catch (e) {
      setHumanState(e instanceof Error ? e.message : String(e));
    }
  };

  // Rakibin cevabındaki motifler sadece hatalı hamlede anlamlı ("bunu oynarsan rakip şunu yapar")
  const allMotifs = [...insight.played.motifs, ...(isError(insight.classification) ? insight.refutation?.motifs ?? [] : [])];
  const motifs = allMotifs.some((m) => m.kind === 'checkmate') ? allMotifs.filter((m) => m.kind === 'checkmate') : allMotifs;
  const concepts = [...new Map(insight.played.concepts.map((c) => [c.kind, c])).values()];
  const preview = (pv: string[] | null) => onPreview?.(pv ? insight.fenBefore : null, pv);

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="insight-head">
        <ClassIcon cls={insight.classification} />
        <span className={`title c-${insight.classification}`}>{insight.moveLabel}</span>
        <span className="muted">{CLASS_LABEL[insight.classification]}</span>
        <span className="spacer" />
        <span className="small muted mono">
          {formatScore(insight.evalBefore)} → {formatScore(insight.evalAfter)}
        </span>
      </div>

      {(motifs.length > 0 || concepts.length > 0) && (
        <div className="chips">
          {[...new Set(motifs.map((m) => m.kind))].map((k) => (
            <span key={k} className="badge">{MOTIF_LABEL[k]}</span>
          ))}
          {concepts.map((c) => (
            <span key={c.kind} className={`badge ${c.polarity === 'good' ? 'good' : 'bad'}`}>
              {c.polarity === 'good' ? '＋' : '−'} {CONCEPT_LABEL[c.kind]}
            </span>
          ))}
        </div>
      )}

      <Explanation text={explainWithTemplate(full)} />

      <div className="row">
        {insight.refutation && insight.classification !== 'best' && insight.classification !== 'book' && (
          <button
            className="sm"
            onMouseEnter={() => preview(insight.played.uciLine)}
            onMouseLeave={() => preview(null)}
            onClick={() => onTryLine(insight.fenBefore, insight.played.uciLine)}
          >
            <Icon name="target" size={15} /> Rakibin cevabı
          </button>
        )}
        {insight.best && (
          <button
            className="sm"
            onMouseEnter={() => preview(insight.best!.uciLine)}
            onMouseLeave={() => preview(null)}
            onClick={() => onTryLine(insight.fenBefore, insight.best!.uciLine)}
          >
            <Icon name="lightbulb" size={15} /> Daha iyisi: {insight.best.san}
          </button>
        )}
        <button className="sm ghost" onClick={() => void loadHuman()} disabled={humanState === 'loading'}>
          {humanState === 'loading' ? 'Yükleniyor…' : `${rating} reytingde ne oynanıyor?`}
        </button>
      </div>
      {humanState !== 'idle' && humanState !== 'loading' && (
        <div className="small error">Lichess verisi alınamadı ({humanState}). Ayarlar'dan Lichess tokeni eklemeyi dene.</div>
      )}
    </div>
  );
}
