/**
 * Açılış çalışması. Oturum mantığı domain/openings/studySession.ts'te; burada tahta, ses, gecikme ve anlatım var.
 *  /study?line=<kimlik>  tek hat        /study?queue=due  sırası gelen tüm hatlar
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { useCatalog, useStudyLines } from '@/app/useStudy';
import { memoryLookup, type LineView } from '@/application/openingStudy';
import type { OpeningCatalog } from '@/domain/openings/catalog';
import { LEVELS, levelOf, lineMastery, memoryId, ownMoves, remember, type LineMastery, type MoveMemory } from '@/domain/openings/mastery';
import { moveIdea } from '@/domain/openings/ideas';
import { answer, isOwnTurn, learned, playReply, reveals, startStudy, takeHint, type StudyState } from '@/domain/openings/studySession';
import { applyUci, moveNumberLabel, parseUci, START_FEN } from '@/domain/chess/notation';
import { fill } from '@/domain/explain/phrasing';
import { STUDY } from '@/i18n/phrases.tr';
import { openingName } from '@/i18n/openingNames.tr';
import { playSound } from '@/audio/player';
import { Board } from '@/ui/board/Board';
import { LayerToggleBar, useLayerToggles } from '@/ui/board/layers';
import { moveFlash } from '@/ui/board/overlays';
import type { BoardArrow, SquareMarks } from '@/ui/board/types';
import { Progress, SoundToggle } from '@/ui/components/Common';
import { Icon } from '@/ui/components/Icon';
import { Karo } from '@/ui/components/Karo';
import { EmptyState, ErrorState, LoadingState } from '@/ui/components/States';
import { WhyWrong } from '@/features/review/WhyWrong';

/** Taş yerine oturduktan sonra rakibin cevabına kadar geçen süre (ms) */
const REPLY_DELAY = 520;

export function StudyPage() {
  const [search] = useSearchParams();
  const { catalog, error } = useCatalog();
  const { views } = useStudyLines(catalog);
  const wanted = search.get('line');
  // Sıra oturum başında donar: çalıştıkça liste değişmesin
  const [queue, setQueue] = useState<string[]>();
  const [at, setAt] = useState(0);
  useEffect(() => (setQueue(undefined), setAt(0)), [wanted]);
  useEffect(() => {
    if (queue || !views) return;
    setQueue(wanted ? [wanted] : views.filter((v) => v.mastery.due > 0 || v.mastery.unseen > 0)
      .sort((a, b) => b.mastery.due - a.mastery.due || a.mastery.percent - b.mastery.percent).map((v) => v.line.id));
  }, [views, queue, wanted]);

  if (error) return <ErrorState title="Açılış veritabanı yüklenemedi." detail={error} />;
  if (!views || !queue || !catalog) return <LoadingState what="Hat hazırlanıyor" />;
  const view = views.find((v) => v.line.id === queue[at]);
  if (!view) {
    return at > 0
      ? <EmptyState title="Bugünkü sıra bitti." action={<Link className="btn primary" to="/">Panoya dön</Link>}>{queue.length} açılış çalıştın. Tekrar zamanı gelenler panoda işaretlenecek.</EmptyState>
      : <EmptyState title="Çalışılacak hat yok." action={<Link className="btn primary" to="/openings">Açılış seç</Link>}>Tekrar zamanı gelen açılışın yok ya da bu hat çalışmadan çıkarılmış.</EmptyState>;
  }
  return <LineStudy key={`${view.line.id}${at}`} view={view} catalog={catalog} position={{ at, total: queue.length }} onNext={() => setAt((i) => i + 1)} />;
}

type Feedback = { kind: 'wrong' | 'alternative'; uci: string; san: string; fen: string; name?: string };

function LineStudy({ view, catalog, position, onNext }: { view: LineView; catalog: OpeningCatalog; position: { at: number; total: number }; onNext: () => void }) {
  const { services, settings } = useApp();
  const { line } = view;
  const [round, setRound] = useState(0);
  const [before, setBefore] = useState<LineMastery>(view.mastery);
  const [state, setState] = useState<StudyState>(() => startStudy(line.moves, line.color, view.mastery.unseen > 0));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [toggles, toggle] = useLayerToggles();
  const own = useMemo(() => ownMoves(catalog, line.moves, line.color), [catalog, line]);
  // Hattın düğümleri ve pozisyonları (0 = başlangıç)
  const nodes = useMemo(() => catalog.path(catalog.find(line.moves)!.id), [catalog, line]);
  const fens = useMemo(() => nodes.reduce<string[]>((f, n) => [...f, applyUci(f[f.length - 1]!, n.uci)!.fen], [START_FEN]), [nodes]);
  const after = useRef(new Map<string, MoveMemory>());
  const [finalMastery, setFinal] = useState<LineMastery>();

  const fen = fens[Math.min(state.at, fens.length - 1)]!;
  const myTurn = isOwnTurn(state);
  const last = state.at > 0 ? nodes[state.at - 1] : undefined;
  const node = nodes[state.at];

  // Rakibin cevabı: taş yerine otursun, sonra gelsin
  useEffect(() => {
    if (myTurn || state.phase === 'done') return;
    const t = setTimeout(() => setState(playReply), learned(state) ? REPLY_DELAY * 3 : state.at === 0 ? REPLY_DELAY + 250 : REPLY_DELAY);
    return () => clearTimeout(t);
  }, [state, myTurn]);

  // Bitiş: ustalığı yeniden hesapla, aşama atladıysa ustalık sesi
  useEffect(() => {
    if (state.phase !== 'done') return;
    void services.repos.study.memories(line.profileId).then((all) => {
      const m = lineMastery(own, memoryLookup([...all.filter((x) => !after.current.has(x.id)), ...after.current.values()], line.profileId, line.color), Date.now());
      setFinal(m);
      setTimeout(() => playSound(levelOf(m.percent) > levelOf(before.percent) ? 'levelUp' : 'gameEnd'), 350);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase]);

  const record = async (quality: NonNullable<ReturnType<typeof answer>['record']>, step: { hash: string; uci: string }) => {
    const id = memoryId(line.profileId, line.color, step.hash, step.uci);
    const prev = after.current.get(id) ?? (await services.repos.study.memory(id));
    const next = remember(prev, { profileId: line.profileId, color: line.color, ...step }, quality, Date.now());
    after.current.set(id, next);
    await services.repos.study.putMemory(next);
  };

  const onMove = (uci: string): boolean => {
    if (!myTurn) return false;
    const played = applyUci(fen, uci)!;
    const result = answer(state, uci);
    const step = own.find((o) => o.index === state.at)!;
    if (result.kind === 'wrong') {
      // Kitaptaki başka bir devam yanlış sayılmaz: hat dışı ama doğru bir hamle
      const parent = state.at ? nodes[state.at - 1]!.id : 0;
      const other = catalog.children(parent).find((c) => c.uci === uci);
      if (other && state.phase === 'quiz' && !state.missed) {
        setFeedback({ kind: 'alternative', uci, san: played.san, fen, name: catalog.nameAt(other.id)?.name });
        return false;
      }
      playSound('wrong');
      setFeedback({ kind: 'wrong', uci, san: played.san, fen });
    } else {
      setFeedback(null);
      if (state.phase === 'quiz' && result.record) setTimeout(() => playSound('correct'), 130);
    }
    if (result.record) void record(result.record, step);
    setState(result.state);
    return result.kind === 'right';
  };

  const restart = () => {
    setBefore(finalMastery ?? before);
    setFinal(undefined);
    setFeedback(null);
    setRound((r) => r + 1);
    setState(startStudy(line.moves, line.color, false));
  };

  const idea = (i: number) => {
    const n = nodes[i]!;
    const reply = nodes[i + 1] ?? catalog.children(n.id)[0];
    const name = reply?.opening && reply.opening.name !== catalog.nameAt(n.id)?.name ? openingName(reply.opening.name) : undefined;
    return moveIdea(fens[i]!, n.uci, { sans: nodes.slice(0, i + 1).map((x) => x.san), reply: reply && { uci: reply.uci, san: reply.san, name } });
  };

  const show = myTurn && reveals(state) && node ? parseUci(node.uci) : undefined;
  const hintFrom = myTurn && state.hinted && !show && node ? parseUci(node.uci).from : undefined;
  const wrongTo = feedback?.kind === 'wrong' && feedback.fen === fen ? parseUci(feedback.uci).to : undefined;
  const marks: SquareMarks = { ...(hintFrom && { [hintFrom]: [{ kind: 'right' as const }] }), ...(wrongTo && { [wrongTo]: [{ kind: 'wrong' as const }] }) };
  const arrows: BoardArrow[] = show ? [{ from: show.from, to: show.to, kind: 'best' }] : [];
  const flash = toggles.influence && last ? { key: `${round}${state.phase}${state.at}`, marks: moveFlash(fens[state.at - 1]!, last.uci) } : undefined;
  const hide = state.phase === 'quiz';

  return (
    <div className="workspace">
      <div className="board-col">
        <div className="player-strip">
          <Link to="/" className="btn sm ghost"><Icon name="prev" size={15} />Pano</Link>
          <b>{line.color === 'w' ? 'Beyazsın' : 'Siyahsın'}</b>
          <span className="spacer" />
          {position.total > 1 && <span>{position.at + 1}/{position.total} açılış</span>}
        </div>
        <Board fen={fen} orientation={line.color} movableColor={line.color} onMove={myTurn ? onMove : undefined} arrows={arrows} marks={marks} flash={flash} lastMove={last && parseUci(last.uci)} />
        <div className="board-bar">
          <SoundToggle />
          <LayerToggleBar toggles={toggles} onToggle={toggle} only={['influence']} />
          <span className="spacer" />
          {state.phase === 'quiz' && myTurn && !state.missed && <button className="sm" disabled={state.hinted} onClick={() => setState(takeHint)}><Icon name="hint" size={16} />İpucu</button>}
        </div>
      </div>

      <div className="panel-col">
        <div className="section stack">
          <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <div><h2>{openingName(line.name)}</h2><span className="small muted">{line.eco}, {own.length} hamlen var</span></div>
          </div>
          <Progress value={state.phase === 'done' ? line.moves.length : state.at} total={line.moves.length} />
          <div className="mono small" aria-label="Hattın hamleleri" style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 8px' }}>
            {nodes.map((n, i) => (
              <span key={n.id} className={i >= state.at && hide ? 'muted' : ''} style={{ fontWeight: i === state.at - 1 ? 700 : 400 }}>
                {i % 2 === 0 && moveNumberLabel(i + 1)}{hide && i >= state.at ? '··' : n.san}
              </span>
            ))}
          </div>
        </div>

        {state.phase === 'done' ? (
          <Result before={before} after={finalMastery} state={state} onAgain={restart} onNext={position.at + 1 < position.total ? onNext : undefined} />
        ) : (
          <>
            <div className="section" aria-live="polite">
              <h3>{learned(state) ? 'Şimdi ezberden' : !myTurn ? 'Rakip oynuyor' : state.phase === 'learn' ? `Öğren: ${node!.san} oyna` : state.missed ? `Doğrusu ${node!.san}. Şimdi oyna` : 'Sıradaki hamlen ne?'}</h3>
              {state.phase === 'learn' && state.at < 2 && <p className="small muted" style={{ marginTop: 4 }}>Önce hattı göstererek oynuyoruz, ardından ezberden soracağım.</p>}
            </div>
            {feedback?.kind === 'alternative' && <div className="section"><div className="notice">{fill(STUDY.alternative, { san: feedback.san, name: feedback.name ? openingName(feedback.name) : 'kitap devamı' })}</div></div>}
            {feedback?.kind === 'wrong' && feedback.fen === fen && (
              <div className="section stack">
                <div className="notice bad">{fill(STUDY.wrongIntro, { san: feedback.san })}</div>
                <WhyWrong key={feedback.uci + fen} fen={fen} uci={feedback.uci} depth={settings.analysisDepth} />
              </div>
            )}
            {show && node && <IdeaBlock title={`${node.san} neden iyi?`} idea={idea(state.at)} />}
            {!show && last && <IdeaBlock title={`${moveNumberLabel(state.at)}${last.san} ${state.at % 2 === (line.color === 'w' ? 1 : 0) ? 'hamlenin' : 'hamlesinin'} fikri`} idea={idea(state.at - 1)} side={state.at % 2 === 1 ? 'Beyazın' : 'Siyahın'} />}
          </>
        )}
      </div>
    </div>
  );
}

function IdeaBlock({ title, idea, side }: { title: string; idea: { why: string; then?: string }; side?: string }) {
  return (
    <div className="section stack">
      <h3>{title}</h3>
      <div className="prose">
        <p>{idea.why}</p>
        {idea.then && <p>{idea.then}</p>}
      </div>
      {side && <span className="small muted">{side} gözünden anlatılıyor.</span>}
    </div>
  );
}

function Result({ before, after, state, onAgain, onNext }: { before: LineMastery; after?: LineMastery; state: StudyState; onAgain: () => void; onNext?: () => void }) {
  // Karo önce eski aşamasıyla görünür, sonra yenisine "pişer"
  const [level, setLevel] = useState(levelOf(before.percent));
  useEffect(() => {
    if (!after) return;
    const t = setTimeout(() => setLevel(levelOf(after.percent)), 350);
    return () => clearTimeout(t);
  }, [after]);
  const up = !!after && levelOf(after.percent) > levelOf(before.percent);
  return (
    <div className="section stack grow" role="status" style={{ gap: 'var(--space-4)' }}>
      <div className="row" style={{ gap: 'var(--space-5)', flexWrap: 'nowrap' }}>
        <Karo level={level} size={148} />
        <div className="stack">
          <span style={{ font: '700 var(--text-3xl)/1 var(--font-display)' }}>%{after?.percent ?? before.percent}</span>
          <span>{up ? <b>{LEVELS[levelOf(after.percent)]!.name} aşamasına geçti</b> : `${LEVELS[level]!.name} aşaması`}{after && after.percent !== before.percent && <span className="muted">, önce %{before.percent}</span>}</span>
          <span className="muted">{state.asked} hamlenin {state.correct} tanesini ilk denemede bildin.</span>
        </div>
      </div>
      {after && after.percent < 90 && (
        <p className="muted small">
          {after.known < after.total ? `Baştan kesintisiz bildiğin hamle: ${after.known}/${after.total}. ` : ''}
          {after.percent <= before.percent && state.correct === state.asked
            ? 'Bu hattı bugün zaten çalıştın; yüzde, tekrar zamanı geldiğinde artar.'
            : 'Tam ustalık için her hamleyi zamanı geldikçe dört kez doğru bilmen gerekir.'}
        </p>
      )}
      <div className="row">
        {onNext ? <button className="primary" onClick={onNext}>Sıradaki açılış<Icon name="next" size={16} /></button> : <Link className="btn primary" to="/">Panoya dön</Link>}
        <button onClick={onAgain}>Bir daha sor</button>
      </div>
    </div>
  );
}
