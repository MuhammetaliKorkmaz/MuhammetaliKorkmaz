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
import { ChessBoard, type BoardArrow, type SquareMarks } from '@/ui/components/ChessBoard';
import { Explanation, Progress } from '@/ui/components/Explanation';
import { Icon } from '@/ui/components/Icon';
import { BoardLegend, LayerToggleBar, SoundToggle, useLayerToggles } from '@/ui/components/BoardLayers';
import { ARROW, lineSteps, moveFlash, threatLayer } from '@/ui/board/overlays';
import { InsightPanel } from '@/features/review/InsightPanel';
import { AnalysisCache, usePositionAnalysis } from '@/features/review/usePositionAnalysis';

const SESSION_SIZE = 20;
const KINDS: CardKind[] = ['opening', 'mistake', 'missed-tactic'];
const KIND_HINT: Record<CardKind, string> = {
  opening: 'Açılışta yaptığın hatalar',
  mistake: 'Orta oyun ve oyun sonu hataların',
  'missed-tactic': 'Rakibin hatasını cezalandıramadığın anlar',
};

export function TrainingPage() {
  const { services, profile } = useApp();
  const [search, setSearch] = useSearchParams();
  const kind = (search.get('kind') as CardKind | null) ?? undefined;
  const [now] = useState(() => Date.now());
  const all = useLiveQuery(() => (profile ? services.repos.cards.byProfile(profile.id) : []), [profile?.id]);
  const [session, setSession] = useState<TrainingCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState({ correct: 0, wrong: 0 });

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

  if (!all) return <div className="page muted">Yükleniyor…</div>;

  if (session && session[index]) {
    return (
      <CardSession
        key={session[index]!.id}
        card={session[index]!}
        position={{ index, total: session.length }}
        onDone={(correct) => {
          setResults((r) => ({ correct: r.correct + (correct ? 1 : 0), wrong: r.wrong + (correct ? 0 : 1) }));
          setIndex((i) => i + 1);
        }}
        onQuit={() => setSession(null)}
      />
    );
  }

  const start = () => {
    setSession(due.slice(0, SESSION_SIZE));
    setIndex(0);
    setResults({ correct: 0, wrong: 0 });
  };

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <div className="page-header">
        <h1>Antrenman</h1>
        <span className="sub">Kendi hatalarından otomatik üretilen bulmacalar</span>
      </div>

      {session && (
        <div className="callout row">
          <span style={{ fontSize: 22 }}>🎉</span>
          <span>Oturum bitti: <b>{results.correct}</b> doğru, <b>{results.wrong}</b> tekrar edilecek.</span>
        </div>
      )}

      <div className="card card-pad row" style={{ gap: 18 }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="eyebrow">Bugün sırası gelen</span>
          <span style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1 }}>{due.length}</span>
          <span className="small muted">{kind ? CARD_KIND_LABEL[kind] : 'tüm kartlar'} · toplam {all.filter((c) => !kind || c.kind === kind).length}</span>
        </div>
        <span className="spacer" />
        <button className="primary" style={{ padding: '11px 20px', fontSize: 15 }} disabled={!due.length} onClick={start}>
          <Icon name="play" size={16} /> Çalışmaya başla ({Math.min(SESSION_SIZE, due.length)} kart)
        </button>
      </div>

      <div className="kpis">
        <button className={`kpi ${!kind ? 'on' : ''}`} style={{ textAlign: 'left', alignItems: 'flex-start', borderColor: !kind ? 'var(--accent)' : undefined }} onClick={() => setSearch({})}>
          <span className="label">Hepsi</span>
          <span className="value">{all.filter((c) => c.srs.due <= now).length}<span className="small muted"> / {all.length}</span></span>
          <span className="label">Tüm kart türleri</span>
        </button>
        {KINDS.map((k) => (
          <button key={k} className="kpi" style={{ textAlign: 'left', alignItems: 'flex-start', borderColor: kind === k ? 'var(--accent)' : undefined }} onClick={() => setSearch({ kind: k })}>
            <span className="label">{CARD_KIND_LABEL[k]}</span>
            <span className="value">
              {all.filter((c) => c.kind === k && c.srs.due <= now).length}
              <span className="small muted"> / {all.filter((c) => c.kind === k).length}</span>
            </span>
            <span className="label">{KIND_HINT[k]}</span>
          </button>
        ))}
      </div>

      {all.length === 0 && (
        <div className="card empty">
          <span className="big">♞</span>
          <span>Henüz kart yok. Kartlar, analiz ettiğin oyunlardaki hatalardan otomatik üretilir.</span>
          <Link to="/games" className="btn primary">Oyunlarına git</Link>
        </div>
      )}
    </div>
  );
}

function CardSession({ card, position, onDone, onQuit }: { card: TrainingCard; position: { index: number; total: number }; onDone: (correct: boolean) => void; onQuit: () => void }) {
  const { services, settings } = useApp();
  const [answer, setAnswer] = useState<{ uci: string; result: AnswerResult | 'checking' } | null>(null);
  const [hint, setHint] = useState(false);
  const [preview, setPreview] = useState<{ fen: string; pv: string[] } | null>(null);
  const [toggles, toggle] = useLayerToggles();
  const cache = useMemo(() => new AnalysisCache(), []);

  const fenAfter = answer ? applyUci(card.fen, answer.uci)?.fen : undefined;
  const engineDeps = { engine: services.liveEngine, cache, depth: settings.analysisDepth, multiPv: settings.multiPv };
  const wrong = answer && answer.result !== 'checking' && answer.result !== 'correct';
  const before = usePositionAnalysis(wrong ? card.fen : undefined, engineDeps);
  const after = usePositionAnalysis(wrong ? fenAfter : undefined, engineDeps);

  const insight = useMemo(() => {
    if (!answer || !before?.lines.length || !after?.lines.length || after.fen !== fenAfter) return undefined;
    return buildMoveInsight({ fenBefore: card.fen, playedUci: answer.uci, before, after });
  }, [answer, before, after, card.fen, fenAfter]);

  const onMove = async (uci: string) => {
    if (answer) return;
    setAnswer({ uci, result: 'checking' });
    const result = await evaluateAnswer(card, uci, services.liveEngine(), { depth: settings.analysisDepth, acceptWithin: 3 });
    setAnswer({ uci, result });
  };

  const grade = async (g: ReviewGrade) => {
    await services.repos.cards.put({ ...card, srs: review(card.srs, g, Date.now()) });
    onDone(answer?.result === 'correct');
  };

  const answered = !!answer && answer.result !== 'checking';
  const answerSan = answer ? pvToSan(card.fen, [answer.uci])[0] : undefined;

  // Tahta: cevaptan önce sadece tehditler (istenirse); cevaptan sonra doğru (yeşil) ve senin hamlen (kırmızı)
  const boardFen = preview?.fen ?? card.fen;
  const { arrows, marks } = useMemo((): { arrows: BoardArrow[]; marks: SquareMarks } => {
    if (preview) return lineSteps(preview.pv);
    const arrows: BoardArrow[] = [];
    if (!answered && toggles.threats) arrows.push(...threatLayer(card.fen, card.sideToMove));
    if (answered) {
      const best = parseUci(card.acceptedUci[0]!);
      arrows.push({ from: best.from, to: best.to, color: ARROW.best });
      if (answer!.result !== 'correct') {
        const mine = parseUci(answer!.uci);
        arrows.push({ from: mine.from, to: mine.to, color: ARROW.played });
      }
    }
    return { arrows, marks: {} };
  }, [preview, answered, answer, card, toggles.threats]);
  const flash = useMemo(
    () => (answer && toggles.influence && !preview ? { key: answer.uci, marks: moveFlash(card.fen, answer.uci) } : undefined),
    [answer, toggles.influence, preview, card.fen],
  );

  return (
    <div className="workspace">
      <div className="board-col">
        <div className="player-strip">
          <button className="ghost sm" onClick={onQuit}><Icon name="back" size={15} /> Bitir</button>
          <span className="spacer" />
          <span>Kart {position.index + 1}/{position.total}</span>
          <div style={{ width: 120 }}><Progress value={position.index} total={position.total} /></div>
        </div>
        <div className="board-frame">
          <ChessBoard
            fen={boardFen}
            orientation={card.sideToMove}
            movableColor={card.sideToMove}
            onMove={answer || preview ? undefined : (u) => void onMove(u)}
            arrows={arrows}
            marks={marks}
            flash={flash}
          />
        </div>
        <div className="board-toolbar">
          <SoundToggle />
          <span className="spacer" />
          <LayerToggleBar toggles={toggles} onToggle={toggle} only={['threats', 'influence']} />
        </div>
        <BoardLegend toggles={toggles} only={['threats', 'influence']} />
      </div>

      <div className="panel-col">
        <div className="card card-pad stack" style={{ gap: 10 }}>
          <div className="row">
            <span className="badge">{CARD_KIND_LABEL[card.kind]}</span>
            {card.openingName && <span className="small muted">{card.openingName}</span>}
            <span className="spacer" />
            <Link className="btn ghost sm" to={`/games/${encodeURIComponent(card.gameId)}?ply=${card.ply}`}>Oyunda gör</Link>
          </div>
          <h2 style={{ fontSize: 20 }}>
            {card.sideToMove === 'w' ? 'Beyaz' : 'Siyah'} oynar — en iyi hamleyi bul
          </h2>
          <span className="muted">
            Oyunda burada <b style={{ color: 'var(--text)' }}>{moveNumberLabel(card.ply)}{card.playedSan}</b> oynadın ve kazanma şansın yaklaşık
            %{Math.round(card.winPercentLoss)} düştü.
          </span>
          {!answered && (
            <div className="row">
              {answer?.result === 'checking' ? (
                <span className="small muted">Kontrol ediliyor…</span>
              ) : (
                <>
                  <span className="small muted">Taşı sürükle veya tıkla-tıkla oyna.</span>
                  <span className="spacer" />
                  <button className="sm ghost" onClick={() => setHint(true)}><Icon name="lightbulb" size={15} /> İpucu</button>
                  <button className="sm ghost" onClick={() => setAnswer({ uci: card.playedUci, result: 'same-mistake' })}>Bilmiyorum</button>
                </>
              )}
            </div>
          )}
          {hint && !answered && (
            <div className="callout warn small">
              İpucu: {parseUci(card.acceptedUci[0]!).from} karesindeki taşa bak. Önce rakibin tehditlerini, sonra şah çeken ve taş alan hamleleri kontrol et.
            </div>
          )}
        </div>

        {answered && (
          <div className="card card-pad stack grow" style={{ gap: 12 }}>
            {answer.result === 'correct' ? (
              <h2 className="ok" style={{ fontSize: 18 }}>✓ Doğru! {answerSan}</h2>
            ) : answer.result === 'same-mistake' ? (
              <h2 className="error" style={{ fontSize: 18 }}>Oyundaki hata ({answerSan}). Doğrusu: {card.bestSan}</h2>
            ) : (
              <h2 className="error" style={{ fontSize: 18 }}>✗ {answerSan} iyi değil. Doğrusu: {card.bestSan}</h2>
            )}
            <Explanation text={card.explanation} />
            {answer.result === 'wrong' &&
              (insight ? (
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <span className="eyebrow">Senin hamlen neden olmadı?</span>
                  <div style={{ marginTop: 8 }}>
                    <InsightPanel insight={insight} onTryLine={() => undefined} onPreview={(fen, pv) => setPreview(fen && pv ? { fen, pv } : null)} />
                  </div>
                </div>
              ) : (
                <span className="small muted">Senin hamlen için motor çalışıyor…</span>
              ))}
          </div>
        )}

        {answered && (
          <div className="card card-pad row">
            <span className="small muted">Ne kadar iyi bildin?</span>
            <span className="spacer" />
            <button onClick={() => void grade('again')}>Tekrar (10 dk)</button>
            {answer.result === 'correct' && (
              <>
                <button onClick={() => void grade('hard')}>Zor</button>
                <button className="primary" onClick={() => void grade('good')}>İyi</button>
                <button onClick={() => void grade('easy')}>Kolay</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
