/**
 * Antrenman: kendi oyunlarındaki hatalardan üretilen kartlar, aralıklı tekrarla.
 * Yanlış bir hamle oynanırsa "bunu oynarsan rakip şunu yapar" açıklaması canlı motorla gösterilir.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '@/app/AppContext';
import type { CardKind, TrainingCard } from '@/domain/types';
import { review, type ReviewGrade } from '@/domain/training/srs';
import { evaluateAnswer } from '@/application/explainMove';
import type { AnswerResult } from '@/domain/training/cards';
import { applyUci, moveNumberLabel, parseUci, pvToSan } from '@/domain/chess/notation';
import { buildMoveInsight } from '@/domain/explain/insight';
import { CARD_KIND_LABEL } from '@/i18n/tr';
import { ChessBoard } from '@/ui/components/ChessBoard';
import { Explanation } from '@/ui/components/Explanation';
import { InsightPanel } from '@/features/review/InsightPanel';
import { AnalysisCache, usePositionAnalysis } from '@/features/review/usePositionAnalysis';

const SESSION_SIZE = 20;

export function TrainingPage() {
  const { services, profile } = useApp();
  const [search, setSearch] = useSearchParams();
  const kind = (search.get('kind') as CardKind | null) ?? undefined;
  const [now] = useState(() => Date.now());
  const all = useLiveQuery(() => (profile ? services.repos.cards.byProfile(profile.id) : []), [profile?.id]);
  const [session, setSession] = useState<TrainingCard[] | null>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setSession(null);
    setIndex(0);
  }, [profile?.id, kind]);

  const due = useMemo(
    () =>
      (all ?? [])
        .filter((c) => c.srs.due <= now && (!kind || c.kind === kind))
        .sort((a, b) => a.srs.due - b.srs.due || b.winPercentLoss - a.winPercentLoss),
    [all, now, kind],
  );

  if (!all) return <p className="muted">Yükleniyor…</p>;

  const counts = (['opening', 'mistake', 'missed-tactic'] as CardKind[]).map((k) => ({
    k,
    total: all.filter((c) => c.kind === k).length,
    due: all.filter((c) => c.kind === k && c.srs.due <= now).length,
  }));

  if (session && session[index]) {
    return (
      <CardSession
        key={session[index]!.id}
        card={session[index]!}
        position={`${index + 1}/${session.length}`}
        onDone={() => setIndex((i) => i + 1)}
        onQuit={() => setSession(null)}
      />
    );
  }

  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <h1>Antrenman</h1>
      {session && <div className="panel ok">Oturum bitti! 🎉 {session.length} kart çalıştın.</div>}
      <p className="muted">
        Kartlar, analiz ettiğin oyunlardaki kendi hatalarından otomatik üretilir. Doğru bildiğin kartlar giderek daha seyrek,
        yanlış yaptıkların daha sık karşına çıkar.
      </p>
      <div className="row">
        <button className={!kind ? 'primary' : ''} onClick={() => setSearch({})}>Hepsi</button>
        {counts.map(({ k, total, due: d }) => (
          <button key={k} className={kind === k ? 'primary' : ''} onClick={() => setSearch({ kind: k })}>
            {CARD_KIND_LABEL[k]} · {d}/{total}
          </button>
        ))}
      </div>
      <div className="panel row">
        <div className="kpi"><span className="muted small">Bugün sırası gelen</span><b>{due.length}</b></div>
        <span style={{ flex: 1 }} />
        <button className="primary" disabled={!due.length} onClick={() => { setSession(due.slice(0, SESSION_SIZE)); setIndex(0); }}>
          Çalışmaya başla ({Math.min(SESSION_SIZE, due.length)} kart)
        </button>
      </div>
      {all.length === 0 && (
        <p className="muted">Henüz kart yok. <Link to="/games">Oyunlar</Link> sayfasından birkaç oyunu analiz et.</p>
      )}
    </div>
  );
}

function CardSession({ card, position, onDone, onQuit }: { card: TrainingCard; position: string; onDone: () => void; onQuit: () => void }) {
  const { services, settings } = useApp();
  const [answer, setAnswer] = useState<{ uci: string; result: AnswerResult | 'checking' } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const cache = useMemo(() => new AnalysisCache(), []);

  const fenAfterAnswer = answer ? applyUci(card.fen, answer.uci)?.fen : undefined;
  const engineDeps = { engine: services.liveEngine, cache, depth: settings.analysisDepth, multiPv: settings.multiPv };
  const wrongAnswer = answer && answer.result !== 'checking' && answer.result !== 'correct';
  const before = usePositionAnalysis(wrongAnswer ? card.fen : undefined, engineDeps);
  const after = usePositionAnalysis(wrongAnswer ? fenAfterAnswer : undefined, engineDeps);

  const insight = useMemo(() => {
    if (!answer || !before?.lines.length || !after?.lines.length || after.fen !== fenAfterAnswer) return undefined;
    return buildMoveInsight({ fenBefore: card.fen, playedUci: answer.uci, before, after });
  }, [answer, before, after, card.fen, fenAfterAnswer]);

  const onMove = async (uci: string) => {
    if (answer) return;
    setAnswer({ uci, result: 'checking' });
    const result = await evaluateAnswer(card, uci, services.liveEngine(), { depth: settings.analysisDepth, acceptWithin: 3 });
    setAnswer({ uci, result });
  };

  const grade = async (g: ReviewGrade) => {
    await services.repos.cards.put({ ...card, srs: review(card.srs, g, Date.now()) });
    onDone();
  };

  const answered = answer && answer.result !== 'checking';
  const best = parseUci(card.acceptedUci[0]!);
  const arrows = answered ? [{ from: best.from, to: best.to, color: 'rgba(47,191,159,0.85)' }] : [];
  const answerSan = answer ? pvToSan(card.fen, [answer.uci])[0] : undefined;

  return (
    <div className="stack">
      <div className="row">
        <button className="ghost" onClick={onQuit}>← Bitir</button>
        <h1 style={{ margin: 0 }}>{CARD_KIND_LABEL[card.kind]} · {position}</h1>
        {card.openingName && <span className="muted small">{card.openingName}</span>}
        <Link className="small" to={`/games/${encodeURIComponent(card.gameId)}?ply=${card.ply}`}>Oyunda gör</Link>
      </div>
      <div className="grid-2">
        <ChessBoard
          fen={answer && fenAfterAnswer ? fenAfterAnswer : card.fen}
          orientation={card.sideToMove}
          movableColor={card.sideToMove}
          onMove={answer ? undefined : (u) => void onMove(u)}
          arrows={arrows}
          highlight={answer ? parseUci(answer.uci) : undefined}
        />
        <div className="stack">
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>
              {card.sideToMove === 'w' ? 'Beyaz' : 'Siyah'} oynar — {moveNumberLabel(card.ply)} daha iyisini bul
            </h2>
            <p className="muted small" style={{ margin: 0 }}>
              Oyunda burada <b>{card.playedSan}</b> oynadın ve kazanma şansın yaklaşık %{Math.round(card.winPercentLoss)} düştü.
              Önce rakibin tehditlerini, sonra kendi şah/taş alma/tehdit hamlelerini kontrol et.
            </p>
            {!answered && (
              <div className="row">
                {answer?.result === 'checking' && <span className="small">Kontrol ediliyor…</span>}
                <button className="ghost small" onClick={() => setShowHint(true)}>İpucu</button>
                {showHint && <Hint card={card} />}
                <button className="ghost small" onClick={() => setAnswer({ uci: card.playedUci, result: 'same-mistake' })}>Bilmiyorum, göster</button>
              </div>
            )}
          </div>

          {answered && (
            <div className="panel stack">
              {answer.result === 'correct' ? (
                <h2 className="ok" style={{ margin: 0 }}>✓ Doğru! {answerSan}</h2>
              ) : answer.result === 'same-mistake' ? (
                <h2 className="error" style={{ margin: 0 }}>Oyundaki hatayı tekrarladın ({answerSan}). Doğrusu: {card.bestSan}</h2>
              ) : (
                <h2 className="error" style={{ margin: 0 }}>✗ {answerSan} iyi değil. Doğrusu: {card.bestSan}</h2>
              )}
              <Explanation text={card.explanation} />
              <div className="row">
                <span className="muted small">Ne kadar iyi bildin?</span>
                <button onClick={() => void grade('again')}>Tekrar (10 dk)</button>
                <button onClick={() => void grade('hard')} disabled={answer.result !== 'correct'}>Zor</button>
                <button className={answer.result === 'correct' ? 'primary' : ''} onClick={() => void grade('good')} disabled={answer.result !== 'correct'}>İyi</button>
                <button onClick={() => void grade('easy')} disabled={answer.result !== 'correct'}>Kolay</button>
              </div>
            </div>
          )}

          {answered && answer.result === 'wrong' && (insight ? (
            <InsightPanel insight={insight} onTryLine={() => undefined} />
          ) : (
            <div className="panel muted small">Senin hamlen için motor çalışıyor…</div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** İpucu: doğru hamleyi yapacak taşın karesi. */
function Hint({ card }: { card: TrainingCard }) {
  const from = parseUci(card.acceptedUci[0]!).from;
  return <span className="small">{from} karesindeki taşa bak.</span>;
}
