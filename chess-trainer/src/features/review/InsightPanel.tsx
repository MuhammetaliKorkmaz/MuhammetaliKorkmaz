/**
 * "Neden?" paneli: bir hamlenin değerlendirmesi, çürütmesi, daha iyi alternatif
 * ve (isteğe bağlı) Claude açıklaması.
 */
import { useEffect, useState } from 'react';
import { useApp, useProfileRating } from '@/app/AppContext';
import type { MoveInsight } from '@/domain/explain/insight';
import { explainWithTemplate } from '@/domain/explain/templateExplainer';
import { explainInsight, humanMoveStats } from '@/application/explainMove';
import { CLASS_LABEL, CONCEPT_LABEL, MOTIF_LABEL } from '@/i18n/tr';
import { formatScore } from '@/domain/analysis/eval';
import { Explanation } from '@/ui/components/Explanation';

export function InsightPanel({ insight, onTryLine }: { insight: MoveInsight; onTryLine: (fen: string, pv: string[]) => void }) {
  const { services, settings } = useApp();
  const rating = useProfileRating();
  const [human, setHuman] = useState<MoveInsight['human']>();
  const [humanError, setHumanError] = useState('');
  const [aiText, setAiText] = useState<{ text: string; note?: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [question, setQuestion] = useState('');

  // Pozisyon değişince ek verileri sıfırla
  useEffect(() => {
    setHuman(undefined);
    setHumanError('');
    setAiText(null);
    setQuestion('');
  }, [insight.fenBefore, insight.played.uci]);

  const full: MoveInsight = { ...insight, human };

  const loadHuman = async () => {
    try {
      setHumanError('');
      setHuman({ rating, moves: await humanMoveStats(services.human, insight.fenBefore, rating) });
    } catch (e) {
      setHumanError(e instanceof Error ? e.message : String(e));
    }
  };

  const askClaude = async () => {
    setAiBusy(true);
    const res = await explainInsight(full, services.explainer(settings), { rating, question });
    setAiText({ text: res.text, note: res.error ? `Claude'a ulaşılamadı (${res.error}); şablon açıklama gösteriliyor.` : undefined });
    setAiBusy(false);
  };

  const allMotifs = [...insight.played.motifs, ...(insight.refutation?.motifs ?? [])];
  const concepts = [...new Map(insight.played.concepts.map((c) => [c.kind, c])).values()];
  const motifs = allMotifs.some((m) => m.kind === 'checkmate') ? allMotifs.filter((m) => m.kind === 'checkmate') : allMotifs;

  return (
    <div className="panel stack">
      <div className="row">
        <h2 style={{ margin: 0 }} className={`c-${insight.classification}`}>
          {insight.moveLabel} — {CLASS_LABEL[insight.classification]}
        </h2>
        <span className="muted small">
          {formatScore(insight.evalBefore)} → {formatScore(insight.evalAfter)}
          {insight.winPercentLoss >= 1 ? ` · kazanma şansı −%${Math.round(insight.winPercentLoss)}` : ''}
        </span>
      </div>
      {(motifs.length > 0 || concepts.length > 0) && (
        <div className="row" style={{ gap: 6 }}>
          {[...new Set(motifs.map((m) => m.kind))].map((k) => (
            <span key={k} className="badge">{MOTIF_LABEL[k]}</span>
          ))}
          {concepts.map((c) => (
            <span key={c.kind} className={`badge ${c.polarity === 'good' ? 'win' : 'loss'}`}>
              {c.polarity === 'good' ? '＋' : '−'} {CONCEPT_LABEL[c.kind]}
            </span>
          ))}
        </div>
      )}

      <Explanation text={aiText?.text ?? explainWithTemplate(full)} />
      {aiText?.note && <div className="small error">{aiText.note}</div>}

      <div className="row small">
        {insight.refutation && (
          <button onClick={() => onTryLine(insight.fenBefore, insight.played.uciLine)}>
            Rakibin cevabını tahtada oynat
          </button>
        )}
        {insight.best && (
          <button onClick={() => onTryLine(insight.fenBefore, insight.best!.uciLine)}>Daha iyi hamleyi oynat</button>
        )}
        <button onClick={() => void loadHuman()}>{rating} reytingde insanlar ne oynuyor?</button>
      </div>
      {humanError && <div className="small error">Lichess verisi alınamadı: {humanError}. Ayarlar'dan Lichess tokeni eklemeyi dene.</div>}

      <div className="stack" style={{ gap: 6 }}>
        <div className="row">
          <input
            style={{ flex: 1 }}
            placeholder={settings.useClaude ? 'Claude\'a sor: ör. "Neden at yerine fil?"' : 'Claude kapalı (Ayarlar)'}
            value={question}
            disabled={!settings.useClaude}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button className="primary" disabled={!settings.useClaude || aiBusy} onClick={() => void askClaude()}>
            {aiBusy ? 'Düşünüyor…' : 'Claude ile açıkla'}
          </button>
        </div>
      </div>
    </div>
  );
}
