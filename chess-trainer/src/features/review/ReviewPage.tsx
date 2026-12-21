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
import { ChessBoard, type BoardArrow, type SquareMarks } from '@/ui/components/ChessBoard';
import { EvalBar } from '@/ui/components/EvalBar';
import { EvalGraph } from '@/ui/components/EvalGraph';
import { MoveList } from '@/ui/components/MoveList';
import { EngineLines } from '@/ui/components/EngineLines';
import { Progress } from '@/ui/components/Explanation';
import { Icon } from '@/ui/components/Icon';
import { BoardLegend, LayerToggleBar, SoundToggle, useLayerToggles } from '@/ui/components/BoardLayers';
import { lineSteps, moveFlash, threatLayer } from '@/ui/board/overlays';
import { CLASS_LABEL, OUTCOME_LABEL } from '@/i18n/tr';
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
  const game = useLiveQuery(() => services.repos.games.get(gameId), [gameId]);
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

  if (game === undefined) return <div className="page muted">Yükleniyor…</div>;
  if (!game || !parsed) return <div className="page">Oyun bulunamadı. <Link to="/games">Oyunlara dön</Link></div>;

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
      {/* ---------------- Tahta ---------------- */}
      <div className="board-col">
        <PlayerStrip game={game} color={orientation === 'w' ? 'b' : 'w'} />
        <div className="board-frame">
          <EvalBar score={current?.fen === currentFen ? current?.lines[0]?.score : undefined} orientation={orientation} />
          <ChessBoard fen={boardFen} orientation={orientation} arrows={arrows} marks={marks} lastMove={lastMoveSquares} moveBadge={moveBadge} flash={flash} onMove={preview ? undefined : onBoardMove} />
        </div>
        <PlayerStrip game={game} color={orientation} />
        <div className="board-toolbar">
          <button className="icon" title="Başa (↑)" onClick={() => (variation ? setVariation({ ...variation, index: 0 }) : goto(0))}><Icon name="first" /></button>
          <button className="icon" title="Geri (←)" onClick={() => step(-1)}><Icon name="prev" /></button>
          <button className="icon" title="İleri (→)" onClick={() => step(1)}><Icon name="next" /></button>
          <button className="icon" title="Sona (↓)" onClick={() => (variation ? setVariation({ ...variation, index: variation.moves.length }) : goto(total))}><Icon name="last" /></button>
          <button className="icon ghost" title="Tahtayı çevir (F)" onClick={() => setFlipped((f) => !f)}><Icon name="flip" /></button>
          <SoundToggle />
          <span className="spacer" />
          <LayerToggleBar toggles={toggles} onToggle={toggle} />
        </div>
        <BoardLegend toggles={toggles} showLineHint />
      </div>

      {/* ---------------- Panel ---------------- */}
      <div className="panel-col">
        <div className="card stack" style={{ gap: 8, padding: '10px 14px' }}>
          <div className="row">
            <Link to="/games" className="btn ghost sm"><Icon name="back" size={15} /> Oyunlar</Link>
            <span className={`badge ${game.outcome}`}>{OUTCOME_LABEL[game.outcome]}</span>
            {summary && <span className="badge" title="Senin isabetin">İsabet %{summary.accuracy}</span>}
            <span className="spacer" />
            {analysis && running && (
              <span className="small muted">Yeniden analiz… {running.done}/{running.total}</span>
            )}
            {analysis && !running && (
              <button className="ghost sm" disabled={queued} title="Güncel kurallar ve ayarlardaki derinlikle yeniden analiz et" onClick={() => services.jobs.enqueue([game.id])}>
                <Icon name="sync" size={14} /> {queued ? 'Kuyrukta…' : 'Yeniden analiz'}
              </button>
            )}
            {game.url && <a className="btn ghost sm" href={game.url} target="_blank" rel="noreferrer"><Icon name="external" size={15} /> Chess.com</a>}
          </div>
          <OpeningLine game={game} deviation={deviation} state={deviationState} onCheck={() => void checkBook()} onJump={goto} />
        </div>

        {variation ? (
          <div className="callout row">
            <Icon name="bolt" size={16} />
            <span style={{ flex: 1 }}>
              <b>Deneme modu</b> · {formatLine(varFens[0]!, pvToSan(varFens[0]!, variation.moves.slice(0, variation.index))) || 'tahtada bir hamle oyna'}
            </span>
            <button className="sm primary" onClick={() => setVariation(null)}>Ana oyuna dön</button>
          </div>
        ) : null}

        <div className="card">
          {analysis ? (
            <div className="card-pad stack" style={{ gap: 10 }}>
              <EvalGraph moves={analysis.moves} current={variation ? variation.basePly : ply} userColor={game.userColor} onSelect={goto} />
              <div className="row" style={{ gap: 6 }}>
                {summary && (
                  <details className="summary-box" style={{ flex: '1 1 100%' }}>
                    <summary>
                      Oyun incelemesi · {summary.counts.blunders} büyük hata, {summary.counts.mistakes} hata, {summary.counts.misses} kaçırılan fırsat
                    </summary>
                    <p>{summary.text}</p>
                    <ReviewTable game={game} analysis={analysis} />
                  </details>
                )}
              </div>
              {errors.length > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  <span className="eyebrow">Hataların</span>
                  {errors.map((m) => (
                    <button key={m.ply} className={`sm c-${m.classification}`} onClick={() => goto(m.ply)}>
                      {moveNumberLabel(m.ply)}{m.san}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : running ? (
            <div className="card-pad stack" style={{ gap: 8 }}>
              <span className="small">Analiz ediliyor… hamle {running.done}/{running.total}</span>
              <Progress value={running.done} total={running.total} />
            </div>
          ) : (
            <div className="card-pad row">
              <button className="primary" disabled={queued} onClick={() => services.jobs.enqueue([game.id])}>
                <Icon name="bolt" size={16} /> {queued ? 'Kuyrukta…' : 'Oyunu analiz et'}
              </button>
              <span className="small muted">Tüm hamleler değerlendirilir, hataların işaretlenir ve antrenman kartları üretilir.</span>
            </div>
          )}
          <div style={{ maxHeight: 116, overflow: 'auto', borderTop: '1px solid var(--border)' }}>
            <MoveList moves={moveItems} current={variation ? -1 : ply} onSelect={goto} />
          </div>
        </div>

        <div className="card card-pad grow" style={{ minHeight: 200 }}>
          {insight ? (
            <InsightPanel insight={insight} onTryLine={tryLine} onPreview={(fen, pv) => setPreview(fen && pv ? { fen, pv } : null)} />
          ) : lastMove ? (
            <div className="muted small">Hamle değerlendiriliyor…</div>
          ) : (
            <div className="stack muted small" style={{ gap: 6 }}>
              <span>◀ ▶ (veya klavye okları) ile hamleler arasında gez; grafikte bir noktaya tıklayarak o ana atla.</span>
              <span>Tahtada farklı bir hamle oynayarak "ya şunu oynasaydım?" sorusunu dene. Bir taşa tıklayınca etki alanını görürsün.</span>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header" style={{ padding: '8px 14px' }}>
            <span className="eyebrow">Bu pozisyonda motor</span>
            <span className="spacer" />
            <span className="small muted">{current?.fen === currentFen && current ? `derinlik ${current.depth}` : ''}</span>
          </div>
          <div style={{ padding: 6 }}>
            <EngineLines
              analysis={current?.fen === currentFen ? current : undefined}
              onPick={(pv) => currentFen && tryLine(currentFen, pv)}
              onHover={(pv) => setPreview(pv && currentFen ? { fen: currentFen, pv } : null)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Chess.com incelemesindeki gibi: her sınıftan kaç hamle (beyaz / siyah). */
function ReviewTable({ game, analysis }: { game: GameRecord; analysis: GameAnalysis }) {
  const count = (cls: MoveClass, color: Color) => analysis.moves.filter((m) => m.classification === cls && m.color === color).length;
  return (
    <div className="review-table" style={{ marginTop: 10 }}>
      <span />
      <span />
      <span className="hdr" title={game.white}>Beyaz</span>
      <span className="hdr" title={game.black}>Siyah</span>
      {CLASS_ORDER.map((cls) => (
        <Fragment key={cls}>
          <span className={`lbl c-${cls}`}>{CLASS_LABEL[cls]}</span>
          <ClassBadge cls={cls} size={18} />
          <span className={`num c-${cls}`}>{count(cls, 'w')}</span>
          <span className={`num c-${cls}`}>{count(cls, 'b')}</span>
        </Fragment>
      ))}
      <span className="lbl">İsabet</span>
      <span />
      <span className="num">{analysis.accuracy.w}</span>
      <span className="num">{analysis.accuracy.b}</span>
    </div>
  );
}

function PlayerStrip({ game, color }: { game: GameRecord; color: Color }) {
  const name = color === 'w' ? game.white : game.black;
  const elo = color === 'w' ? game.whiteElo : game.blackElo;
  const me = color === game.userColor;
  return (
    <div className="player-strip">
      <span className="piece-dot" style={{ background: color === 'w' ? '#eef0f3' : '#1c2029' }} />
      <b>{name}</b>
      <span>{elo ?? ''}</span>
      {me && <span className="badge">sen</span>}
    </div>
  );
}

function OpeningLine({ game, deviation, state, onCheck, onJump }: { game: GameRecord; deviation: BookDeviation | null | undefined; state: string; onCheck: () => void; onJump: (ply: number) => void }) {
  return (
    <div className="row small" style={{ gap: 8 }}>
      <Icon name="book" size={15} />
      <span className="muted">{deviation?.openingName ?? game.openingName ?? game.eco ?? 'Açılış'}</span>
      {deviation === undefined ? (
        <button className="sm ghost" onClick={onCheck} disabled={state === 'loading'}>
          {state === 'loading' ? 'Kitap kontrol ediliyor…' : 'Kitaptan nerede çıkıldı?'}
        </button>
      ) : deviation === null ? (
        <span className="badge">Kitap hamleleri oynandı</span>
      ) : (
        <span>
          · Kitaptan çıkış{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); onJump(deviation.ply); }}>
            {moveNumberLabel(deviation.ply)}{deviation.san}
          </a>{' '}
          <span className="muted">({deviation.by === game.userColor ? 'sen' : 'rakip'}; kitapta {deviation.bookMoves.slice(0, 3).map((b) => b.san).join(', ')})</span>
        </span>
      )}
      {state !== 'idle' && state !== 'loading' && <span className="error">Lichess'e ulaşılamadı ({state})</span>}
    </div>
  );
}
