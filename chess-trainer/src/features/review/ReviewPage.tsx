/**
 * Oyun inceleme — uygulamanın ana ekranı.
 * Sol: tahta (oklar, tehditler, etki parlaması), değerlendirme çubuğu, gezinme.
 * Sağ: oyun başlığı, değerlendirme grafiği, hamle listesi, "neden?" açıklaması, motor adayları.
 * Hepsi tek ekranda, kaydırmadan görünür.
 * Deneme modu: tahtada farklı bir hamle oyna → motor rakibin en iyi cevabını gösterir.
 */
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp, useJobs } from '@/app/AppContext';
import { applyUci, formatLine, moveNumberLabel, parsePgn, parseUci, pvToSan } from '@/domain/chess/notation';
import { buildMoveInsight } from '@/domain/explain/insight';
import { summarizeGame } from '@/domain/explain/gameSummary';
import { gameDeviation } from '@/application/explainMove';
import type { BookDeviation } from '@/domain/openings/deviation';
import type { Color, GameAnalysis, GameRecord, MoveClass } from '@/domain/types';
import { CLASS_ORDER } from '@/domain/analysis/classify';
import { ClassBadge } from '@/ui/components/ClassBadge';
import { Board } from '@/ui/board/Board';
import type { BoardArrow, SquareMarks } from '@/ui/board/types';
import { EvalBar } from '@/ui/components/EvalBar';
import { EvalGraph } from '@/ui/components/EvalGraph';
import { MoveList } from '@/ui/components/MoveList';
import { EngineLines } from '@/ui/components/EngineLines';
import { Progress, Side, SoundToggle } from '@/ui/components/Common';
import { EmptyState, LoadingState } from '@/ui/components/States';
import { Icon } from '@/ui/components/Icon';
import { BoardLegend, LayerToggleBar, useLayerToggles } from '@/ui/board/layers';
import { lineSteps, moveFlash, threatLayer } from '@/ui/board/overlays';
import { CLASS_LABEL, OUTCOME_LABEL } from '@/i18n/tr';
import { openingName } from '@/i18n/openingNames.tr';
import { AnalysisCache, usePositionAnalysis } from './usePositionAnalysis';
import { InsightPanel } from './InsightPanel';

interface Variation {
  /** Varyantın başladığı ana hat pozisyonu (ply indeksi) */
  basePly: number;
  moves: string[];
  /** Kaç hamlesi oynandı (0 = başlangıç) */
  index: number;
}

export function ReviewPage() {
  const { id = '' } = useParams();
  const gameId = decodeURIComponent(id);
  const { services, settings } = useApp();
  const jobs = useJobs();
  const game = useLiveQuery(async () => (await services.repos.games.get(gameId)) ?? null, [gameId]);
  const analysis = useLiveQuery(() => services.repos.analyses.get(gameId), [gameId]);
  const parsed = useMemo(() => (game ? parsePgn(game.pgn) : undefined), [game]);
  const fens = useMemo(() => (parsed ? [parsed.startFen, ...parsed.moves.map((m) => m.fenAfter)] : []), [parsed]);

  const [search] = useSearchParams();
  const initialPly = Number(search.get('ply')) || 0;
  const [ply, setPly] = useState(initialPly);
  const [variation, setVariation] = useState<Variation | null>(null);
  const [preview, setPreview] = useState<{ fen: string; pv: string[] } | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [toggles, toggle] = useLayerToggles();
  const [deviation, setDeviation] = useState<BookDeviation | null | undefined>(undefined);
  const [deviationState, setDeviationState] = useState<'idle' | 'loading' | string>('idle');

  // Kayıtlı analizi oturum önbelleğine yükle → ana hat pozisyonları için motor tekrar çalışmaz
  const cache = useMemo(() => new AnalysisCache(), [gameId]);
  useEffect(() => {
    analysis?.moves.forEach((m) => {
      cache.put(m.before);
      cache.put(m.after);
    });
  }, [analysis, cache]);

  useEffect(() => {
    setPly(initialPly);
    setVariation(null);
    setDeviation(undefined);
    setDeviationState('idle');
  }, [gameId, initialPly]);
  useEffect(() => {
    if (game) void services.repos.deviations.get(game.id).then((d) => d !== undefined && setDeviation(d));
  }, [game, services]);

  const varFens = useMemo(() => {
    if (!variation) return [];
    const out: string[] = [fens[variation.basePly]!];
    for (const uci of variation.moves) {
      const next = applyUci(out[out.length - 1]!, uci);
      if (!next) break;
      out.push(next.fen);
    }
    return out;
  }, [variation, fens]);

  const currentFen = variation ? varFens[variation.index] : fens[ply];
  const lastMove = useMemo(() => {
    if (variation && variation.index > 0) return { fenBefore: varFens[variation.index - 1]!, uci: variation.moves[variation.index - 1]! };
    if (!variation && ply > 0 && parsed) return { fenBefore: fens[ply - 1]!, uci: parsed.moves[ply - 1]!.uci };
    return undefined;
  }, [variation, varFens, ply, parsed, fens]);

  const engineDeps = { engine: services.liveEngine, cache, depth: settings.analysisDepth, multiPv: settings.multiPv };
  const current = usePositionAnalysis(currentFen, engineDeps);
  const before = usePositionAnalysis(lastMove?.fenBefore, engineDeps);

  const insight = useMemo(() => {
    if (!lastMove || !before?.lines.length || !current?.lines.length) return undefined;
    if (before.fen !== lastMove.fenBefore || current.fen !== currentFen) return undefined;
    const mainPly = variation ? undefined : ply;
    const bookPly = deviation ? deviation.ply : undefined;
    return buildMoveInsight({
      fenBefore: lastMove.fenBefore,
      playedUci: lastMove.uci,
      before,
      after: current,
      ply: mainPly,
      book:
        mainPly !== undefined && deviation !== undefined
          ? {
              inBook: bookPly === undefined ? false : mainPly < bookPly,
              bookMovesSan: deviation && mainPly === bookPly ? deviation.bookMoves.map((b) => b.san) : [],
            }
          : undefined,
    });
  }, [lastMove, before, current, currentFen, deviation, variation, ply]);

  const total = fens.length - 1;
  const goto = useCallback((p: number) => {
    setVariation(null);
    setPreview(null);
    setPly(Math.max(0, Math.min(total, p)));
  }, [total]);
  const step = useCallback(
    (delta: number) => {
      setPreview(null);
      if (variation) {
        const next = variation.index + delta;
        if (next < 0) return setVariation(null);
        setVariation({ ...variation, index: Math.min(variation.moves.length, next) });
      } else setPly((p) => Math.max(0, Math.min(total, p + delta)));
    },
    [variation, total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowUp') goto(0);
      else if (e.key === 'ArrowDown') goto(total);
      else if (e.key === 'Escape') setVariation(null);
      else if (e.key === 'f') setFlipped((f) => !f);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, goto, total]);

  const onBoardMove = (uci: string) => {
    setPreview(null);
    if (!variation && parsed && parsed.moves[ply]?.uci === uci) return setPly(ply + 1);
    if (variation) {
      const moves = [...variation.moves.slice(0, variation.index), uci];
      setVariation({ ...variation, moves, index: moves.length });
    } else setVariation({ basePly: ply, moves: [uci], index: 1 });
  };

  const tryLine = (fen: string, pv: string[]) => {
    setPreview(null);
    if (variation) {
      const at = varFens.indexOf(fen);
      if (at >= 0) return setVariation({ ...variation, moves: [...variation.moves.slice(0, at), ...pv], index: at + 1 });
    }
    const basePly = fens.indexOf(fen);
    setVariation({ basePly: basePly >= 0 ? basePly : ply, moves: pv, index: 1 });
  };

  const checkBook = async () => {
    if (!game) return;
    setDeviationState('loading');
    try {
      setDeviation(await gameDeviation(game, { book: services.book, repos: services.repos }, settings.openingPlyLimit));
      setDeviationState('idle');
    } catch (e) {
      setDeviationState(e instanceof Error ? e.message : String(e));
    }
  };

  // ---- Tahta katmanları ----
  const boardFen = preview?.fen ?? currentFen ?? fens[0]!;
  const { arrows, marks } = useMemo(() => {
    if (preview) return lineSteps(preview.pv);
    const arrows: BoardArrow[] = [];
    const marks: SquareMarks = {};
    if (!currentFen || !game) return { arrows, marks };
    if (toggles.threats) arrows.push(...threatLayer(currentFen, game.userColor));
    return { arrows, marks };
  }, [preview, currentFen, toggles, game]);
  const flash = useMemo(
    () => (toggles.influence && lastMove && !preview ? { key: lastMove.fenBefore + lastMove.uci, marks: moveFlash(lastMove.fenBefore, lastMove.uci) } : undefined),
    [toggles.influence, lastMove, preview],
  );

  if (game === undefined) return <LoadingState what="Oyun açılıyor" />;
  if (!game || !parsed) return <EmptyState title="Bu oyun bulunamadı." action={<Link className="btn primary" to="/games">Oyunlara dön</Link>}>Silinmiş ya da başka bir oyuncuya ait olabilir.</EmptyState>;

  const orientation: Color = flipped ? (game.userColor === 'w' ? 'b' : 'w') : game.userColor;
  const running = jobs.running?.gameId === game.id ? jobs.running.progress : undefined;
  const queued = jobs.queued.includes(game.id);
  const moveItems = parsed.moves.map((m, i) => ({ ply: m.ply, san: m.san, classification: analysis?.moves[i]?.classification }));
  const summary = analysis ? summarizeGame(analysis, game.userColor, settings.openingPlyLimit) : undefined;
  const errors = analysis?.moves.filter((m) => m.color === game.userColor && (m.classification === 'mistake' || m.classification === 'miss' || m.classification === 'blunder')) ?? [];
  const lastMoveSquares = preview ? undefined : lastMove ? parseUci(lastMove.uci) : undefined;
  // Hamle rozeti: canlı değerlendirme (deneme modu dahil) veya kayıtlı analiz
  const badgeCls = insight?.classification ?? (!variation && ply > 0 ? analysis?.moves[ply - 1]?.classification : undefined);
  const moveBadge = lastMoveSquares && badgeCls ? { square: lastMoveSquares.to, cls: badgeCls } : undefined;

  return (
    <div className="workspace">
      <div className="board-col">
        <PlayerStrip game={game} color={orientation === 'w' ? 'b' : 'w'} />
        <div className="board-frame">
          <EvalBar score={current?.fen === currentFen ? current?.lines[0]?.score : undefined} orientation={orientation} />
          <Board fen={boardFen} orientation={orientation} arrows={arrows} marks={marks} lastMove={lastMoveSquares} badge={moveBadge} flash={flash} onMove={preview ? undefined : onBoardMove} />
        </div>
        <PlayerStrip game={game} color={orientation} />
        <div className="board-bar">
          <button className="icon" aria-label="Başa git" title="Başa (↑)" onClick={() => (variation ? setVariation({ ...variation, index: 0 }) : goto(0))}><Icon name="first" /></button>
          <button className="icon" aria-label="Önceki hamle" title="Geri (←)" onClick={() => step(-1)}><Icon name="prev" /></button>
          <button className="icon" aria-label="Sonraki hamle" title="İleri (→)" onClick={() => step(1)}><Icon name="next" /></button>
          <button className="icon" aria-label="Sona git" title="Sona (↓)" onClick={() => (variation ? setVariation({ ...variation, index: variation.moves.length }) : goto(total))}><Icon name="last" /></button>
          <button className="icon ghost" aria-label="Tahtayı çevir" title="Tahtayı çevir (F)" onClick={() => setFlipped((f) => !f)}><Icon name="flip" /></button>
          <SoundToggle />
          <span className="spacer" />
          <LayerToggleBar toggles={toggles} onToggle={toggle} />
        </div>
        <BoardLegend toggles={toggles} />
      </div>

      <div className="panel-col">
        <div className="section stack" style={{ gap: 6 }}>
          <div className="row">
            <Link to="/games" className="btn sm ghost"><Icon name="prev" size={15} />Oyunlar</Link>
            <span className={`badge ${game.outcome}`}>{OUTCOME_LABEL[game.outcome]}</span>
            {summary && <span className="badge">İsabet %{summary.accuracy}</span>}
            <span className="spacer" />
            {analysis && running && <span className="small muted">Yeniden analiz… {running.done}/{running.total}</span>}
            {analysis && !running && <button className="link small" disabled={queued} title="Güncel kurallar ve ayarlardaki derinlikle" onClick={() => services.jobs.enqueue([game.id])}>{queued ? 'Sırada' : 'Yeniden analiz'}</button>}
            {game.url && <a className="small" href={game.url} target="_blank" rel="noreferrer">Chess.com'da aç</a>}
          </div>
          <OpeningLine game={game} deviation={deviation} state={deviationState} onCheck={() => void checkBook()} onJump={goto} />
        </div>

        {variation && (
          <div className="section"><div className="notice">
            <span style={{ flex: 1 }}><b>Deneme</b> {formatLine(varFens[0]!, pvToSan(varFens[0]!, variation.moves.slice(0, variation.index))) || 'tahtada bir hamle oyna'}</span>
            <button className="sm primary" onClick={() => setVariation(null)}>Oyuna dön</button>
          </div></div>
        )}

        <div className="section stack">
          {analysis ? (
            <>
              <EvalGraph moves={analysis.moves} current={variation ? variation.basePly : ply} userColor={game.userColor} onSelect={goto} />
              {errors.length > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  <span className="label">Hataların</span>
                  {errors.map((m) => <button key={m.ply} className="sm mono" onClick={() => goto(m.ply)}><ClassBadge cls={m.classification} size={17} />{moveNumberLabel(m.ply)}{m.san}</button>)}
                </div>
              )}
              {summary && (
                <details>
                  <summary>Oyun özeti: {summary.counts.blunders} büyük hata, {summary.counts.mistakes} hata, {summary.counts.misses} kaçırılan fırsat</summary>
                  <p className="small" style={{ marginTop: 8, color: 'var(--text-2)' }}>{summary.text}</p>
                  <ReviewTable analysis={analysis} />
                </details>
              )}
            </>
          ) : running ? (
            <><span className="small">Analiz ediliyor, hamle {running.done}/{running.total}</span><Progress value={running.done} total={running.total} /></>
          ) : (
            <div className="row">
              <button className="primary" disabled={queued} onClick={() => services.jobs.enqueue([game.id])}>{queued ? 'Sırada' : 'Oyunu analiz et'}</button>
              <span className="small muted" style={{ flex: 1, minWidth: 200 }}>Hamleler değerlendirilir, hatalarından antrenman kartı çıkar.</span>
            </div>
          )}
        </div>

        <div className="section flush" style={{ maxHeight: 122, overflow: 'auto' }}>
          <MoveList moves={moveItems} current={variation ? -1 : ply} onSelect={goto} />
        </div>

        <div className="section grow">
          {insight ? (
            <InsightPanel insight={insight} onTryLine={tryLine} onPreview={(fen, pv) => setPreview(fen && pv ? { fen, pv } : null)} />
          ) : lastMove ? (
            <p className="muted small" role="status">Hamle değerlendiriliyor…</p>
          ) : (
            <p className="muted small">Klavyedeki ← → tuşlarıyla hamlelerde gez. Tahtada başka bir hamle oynarsan "ya bunu oynasaydım?" sorusunun cevabını görürsün.</p>
          )}
        </div>

        <div className="section flush">
          <div className="row" style={{ padding: '10px var(--space-4) 4px' }}>
            <span className="label">Motorun adayları</span><span className="spacer" />
            <span className="small muted">{current?.fen === currentFen && current ? `derinlik ${current.depth}` : ''}</span>
          </div>
          <EngineLines analysis={current?.fen === currentFen ? current : undefined} onPick={(pv) => currentFen && tryLine(currentFen, pv)} onHover={(pv) => setPreview(pv && currentFen ? { fen: currentFen, pv } : null)} />
        </div>
      </div>
    </div>
  );
}

/** Her sınıftan kaç hamle (beyaz / siyah). */
function ReviewTable({ analysis }: { analysis: GameAnalysis }) {
  const count = (cls: MoveClass, color: Color) => analysis.moves.filter((m) => m.classification === cls && m.color === color).length;
  return (
    <div className="review-table num">
      <span /><span className="muted">Hamle türü</span><span className="c muted">Beyaz</span><span className="c muted">Siyah</span>
      {CLASS_ORDER.map((cls) => (
        <Fragment key={cls}>
          <ClassBadge cls={cls} size={20} /><span>{CLASS_LABEL[cls]}</span><span className="c">{count(cls, 'w')}</span><span className="c">{count(cls, 'b')}</span>
        </Fragment>
      ))}
      <span /><b>İsabet</b><span className="c">{analysis.accuracy.w}</span><span className="c">{analysis.accuracy.b}</span>
    </div>
  );
}

function PlayerStrip({ game, color }: { game: GameRecord; color: Color }) {
  return (
    <div className="player-strip">
      <Side color={color} />
      <b>{color === 'w' ? game.white : game.black}</b>
      <span className="num">{(color === 'w' ? game.whiteElo : game.blackElo) ?? ''}</span>
      {color === game.userColor && <span className="badge">sen</span>}
    </div>
  );
}

function OpeningLine({ game, deviation, state, onCheck, onJump }: { game: GameRecord; deviation: BookDeviation | null | undefined; state: string; onCheck: () => void; onJump: (ply: number) => void }) {
  return (
    <div className="small stack" style={{ gap: 6 }}>
      <span className="row" style={{ gap: 6 }}>
        <b>{openingName(deviation?.openingName?.replace(/^[A-E]\d\d /, '') ?? game.openingName ?? game.eco ?? 'Açılış')}</b>
        {deviation === undefined ? (
          <button className="link small" onClick={onCheck} disabled={state === 'loading'}>{state === 'loading' ? 'Ustalar veritabanına bakılıyor…' : 'Ustalar burada ne oynuyor?'}</button>
        ) : deviation === null ? <span className="muted">Kitap hamleleri oynandı.</span> : (
          <span className="muted">
            Kitaptan <button className="link small mono" onClick={() => onJump(deviation.ply)}>{moveNumberLabel(deviation.ply)}{deviation.san}</button> ile {deviation.by === game.userColor ? 'sen' : 'rakip'} çıktı; ustalar: <span className="mono">{deviation.bookMoves.slice(0, 3).map((b) => b.san).join(', ')}</span>
          </span>
        )}
      </span>
      {state !== 'idle' && state !== 'loading' && <div className="notice warn">Lichess'e ulaşılamadı ({state}). İnternetini ya da Ayarlar'daki Lichess tokenini kontrol et.</div>}
    </div>
  );
}
