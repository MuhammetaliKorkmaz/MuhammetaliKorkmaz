/**
 * Oyun inceleme: hamle hamle analiz, "neden?" açıklaması ve deneme (varyant) modu.
 * Deneme modu: tahtada farklı bir hamle oyna → motor rakibin en iyi cevabını gösterir
 * ("bunu oynarsan rakip şunu yapar").
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp, useJobs } from '@/app/AppContext';
import { applyUci, formatLine, parsePgn, parseUci, pvToSan } from '@/domain/chess/notation';
import { buildMoveInsight } from '@/domain/explain/insight';
import { summarizeGame } from '@/domain/explain/gameSummary';
import { gameDeviation } from '@/application/explainMove';
import type { BookDeviation } from '@/domain/openings/deviation';
import { ChessBoard, type BoardArrow } from '@/ui/components/ChessBoard';
import { EvalBar } from '@/ui/components/EvalBar';
import { MoveList } from '@/ui/components/MoveList';
import { EngineLines } from '@/ui/components/EngineLines';
import { Progress } from '@/ui/components/Explanation';
import { OUTCOME_LABEL } from '@/i18n/tr';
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
  const [deviation, setDeviation] = useState<BookDeviation | null | undefined>(undefined);
  const [deviationError, setDeviationError] = useState('');

  // Kayıtlı analizi oturum önbelleğine yükle → ana hat pozisyonları için motor tekrar çalışmaz
  const cache = useMemo(() => new AnalysisCache(), [gameId]);
  useEffect(() => {
    analysis?.moves.forEach((m) => {
      cache.put(m.before);
      cache.put(m.after);
    });
  }, [analysis, cache]);

  // Oyun (veya ?ply=) değişince başa/istenen hamleye git
  useEffect(() => {
    setPly(initialPly);
    setVariation(null);
    setDeviation(undefined);
  }, [gameId, initialPly]);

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
  // Şu anki pozisyona götüren hamle (açıklanacak hamle)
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
    const bookPly = deviation ? deviation.ply : undefined;
    const mainPly = variation ? undefined : ply;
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
  const step = useCallback(
    (delta: number) => {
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
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'Escape') setVariation(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const onBoardMove = (uci: string) => {
    if (!variation && parsed && parsed.moves[ply]?.uci === uci) return setPly(ply + 1);
    if (variation) {
      const moves = [...variation.moves.slice(0, variation.index), uci];
      setVariation({ ...variation, moves, index: moves.length });
    } else setVariation({ basePly: ply, moves: [uci], index: 1 });
  };

  const tryLine = (fen: string, pv: string[]) => {
    if (variation) {
      const at = varFens.indexOf(fen);
      if (at >= 0) {
        setVariation({ ...variation, moves: [...variation.moves.slice(0, at), ...pv], index: at + 1 });
        return;
      }
    }
    const basePly = fens.indexOf(fen);
    setVariation({ basePly: basePly >= 0 ? basePly : ply, moves: pv, index: 1 });
  };

  const checkBook = async () => {
    if (!game) return;
    setDeviationError('');
    try {
      setDeviation(await gameDeviation(game, { book: services.book, repos: services.repos }, settings.openingPlyLimit));
    } catch (e) {
      setDeviationError(e instanceof Error ? e.message : String(e));
    }
  };
  useEffect(() => {
    // Önbellekte varsa kitaptan çıkış bilgisini sessizce yükle
    if (game) void services.repos.deviations.get(game.id).then((d) => d !== undefined && setDeviation(d));
  }, [game, services]);

  if (game === undefined) return <p className="muted">Yükleniyor…</p>;
  if (!game || !parsed) return <p>Oyun bulunamadı. <Link to="/games">Oyunlara dön</Link></p>;

  const running = jobs.running?.gameId === game.id ? jobs.running.progress : undefined;
  const queued = jobs.queued.includes(game.id);
  const arrows: BoardArrow[] = [];
  const bestHere = current?.lines[0]?.pv[0];
  if (bestHere && current?.fen === currentFen) {
    const { from, to } = parseUci(bestHere);
    arrows.push({ from, to, color: 'rgba(47,191,159,0.85)' });
  }
  const highlight = lastMove ? parseUci(lastMove.uci) : undefined;
  const moveItems = parsed.moves.map((m, i) => ({ ply: m.ply, san: m.san, classification: analysis?.moves[i]?.classification }));

  return (
    <div className="stack">
      <div className="row">
        <Link to="/games">← Oyunlar</Link>
        <h1 style={{ margin: 0 }}>
          {game.white} ({game.whiteElo ?? '?'}) – {game.black} ({game.blackElo ?? '?'})
        </h1>
        <span className={`badge ${game.outcome}`}>{OUTCOME_LABEL[game.outcome]}</span>
        <span className="muted small">{game.openingName ?? game.eco}</span>
        {game.url && <a href={game.url} target="_blank" rel="noreferrer" className="small">Chess.com'da aç</a>}
      </div>

      <div className="grid-2">
        <div className="stack">
          <div className="board-wrap">
            <EvalBar score={current?.lines[0]?.score} orientation={game.userColor} />
            <ChessBoard fen={currentFen ?? fens[0]!} orientation={game.userColor} arrows={arrows} highlight={highlight} onMove={onBoardMove} />
          </div>
          <div className="row">
            <button onClick={() => (variation ? setVariation(null) : setPly(0))}>⏮</button>
            <button onClick={() => step(-1)}>◀</button>
            <button onClick={() => step(1)}>▶</button>
            <button onClick={() => (variation ? setVariation({ ...variation, index: variation.moves.length }) : setPly(total))}>⏭</button>
            {variation && <button className="primary" onClick={() => setVariation(null)}>Ana oyuna dön (Esc)</button>}
          </div>
          {variation && (
            <div className="panel small">
              <b>Deneme modu:</b> {formatLine(varFens[0]!, pvToSan(varFens[0]!, variation.moves.slice(0, variation.index)))}
              <div className="muted">Tahtada istediğin hamleyi oyna; motor rakibin en iyi cevabını ve sonucunu gösterir.</div>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="panel stack" style={{ gap: 8 }}>
            {analysis ? (
              <div className="stack small" style={{ gap: 4 }}>
                <div className="row">
                  <span>İsabet — Beyaz: <b>{analysis.accuracy.w}</b> · Siyah: <b>{analysis.accuracy.b}</b></span>
                  <span className="muted">(derinlik {analysis.depth})</span>
                </div>
                <div>{summarizeGame(analysis, game.userColor, settings.openingPlyLimit).text}</div>
              </div>
            ) : running ? (
              <div className="small">Analiz ediliyor… {running.done}/{running.total}<Progress value={running.done} total={running.total} /></div>
            ) : (
              <div className="row">
                <button className="primary" disabled={queued} onClick={() => services.jobs.enqueue([game.id])}>
                  {queued ? 'Kuyrukta…' : 'Oyunu analiz et'}
                </button>
                <span className="muted small">Tüm hamleleri sınıflandırır ve hatalarından antrenman kartı üretir.</span>
              </div>
            )}
            <MoveList moves={moveItems} current={variation ? -1 : ply} onSelect={(p) => { setVariation(null); setPly(p); }} />
            <ErrorJumper analysisMoves={analysis?.moves} userColor={game.userColor} onJump={(p) => { setVariation(null); setPly(p); }} />
          </div>

          <OpeningInfo deviation={deviation} error={deviationError} onCheck={() => void checkBook()} onJump={(p) => { setVariation(null); setPly(p); }} />

          {insight ? (
            <InsightPanel insight={insight} onTryLine={tryLine} />
          ) : lastMove ? (
            <div className="panel muted small">Hamle değerlendiriliyor…</div>
          ) : (
            <div className="panel muted small">Bir hamle seç veya ▶ ile ilerle. Tahtada farklı bir hamle oynayarak "ya şunu oynasaydım?" sorusunu deneyebilirsin.</div>
          )}

          <div className="panel stack">
            <h3>Bu pozisyonda motor</h3>
            <EngineLines analysis={current} onPick={(pv) => currentFen && tryLine(currentFen, pv)} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ErrorJumper({ analysisMoves, userColor, onJump }: { analysisMoves?: { ply: number; color: string; classification: string; san: string }[]; userColor: string; onJump: (ply: number) => void }) {
  if (!analysisMoves) return null;
  const errors = analysisMoves.filter((m) => m.color === userColor && (m.classification === 'mistake' || m.classification === 'blunder'));
  if (!errors.length) return <div className="small ok">Bu oyunda büyük hatan yok. 👏</div>;
  return (
    <div className="row small" style={{ gap: 6 }}>
      <span className="muted">Hataların:</span>
      {errors.map((m) => (
        <button key={m.ply} className={`c-${m.classification}`} onClick={() => onJump(m.ply)}>
          {Math.ceil(m.ply / 2)}{m.ply % 2 ? '.' : '...'}{m.san}
        </button>
      ))}
    </div>
  );
}

function OpeningInfo({ deviation, error, onCheck, onJump }: { deviation: BookDeviation | null | undefined; error: string; onCheck: () => void; onJump: (ply: number) => void }) {
  return (
    <div className="panel small stack" style={{ gap: 6 }}>
      <h3 style={{ margin: 0 }}>Açılış</h3>
      {deviation === undefined ? (
        <div className="row">
          <button onClick={onCheck}>Kitapla karşılaştır</button>
          <span className="muted">Ustalar veritabanında ilk nerede teoriden çıkıldığını bulur (Lichess).</span>
        </div>
      ) : deviation === null ? (
        <div className="muted">Açılış boyunca kitap hamleleri oynandı (veya pozisyon kitabın dışına doğal yoldan çıktı).</div>
      ) : (
        <div>
          {deviation.openingName && <div className="muted">{deviation.openingName}</div>}
          <span>
            Kitaptan çıkış:{' '}
            <a href="#" onClick={(e) => { e.preventDefault(); onJump(deviation.ply); }}>
              {Math.ceil(deviation.ply / 2)}{deviation.ply % 2 ? '.' : '...'}{deviation.san}
            </a>{' '}
            ({deviation.by === 'w' ? 'Beyaz' : 'Siyah'}). Kitapta: {deviation.bookMoves.map((b) => `${b.san} (${b.games})`).join(', ')}
          </span>
        </div>
      )}
      {error && <div className="error">Kitap verisi alınamadı: {error}. Ayarlar'dan Lichess tokeni ekleyebilirsin.</div>}
    </div>
  );
}

