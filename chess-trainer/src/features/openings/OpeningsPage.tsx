/**
 * Açılış çalışması: kendi oyunlarından repertuvar ağacı, kitapla karşılaştırma,
 * tekrar eden açılış hataları ve açılış istatistikleri.
 * Tahtada: senin/rakiplerin bu pozisyonda oynadığı hamleler (sıklığa göre kalınlaşan oklar)
 * ve kitap hamleleri (mor). Tahtada bir hamle oynayarak ağaçta ilerlenebilir.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '@/app/AppContext';
import { buildRepertoire, findNode, openingStats, scorePercent, type RepertoireNode } from '@/domain/openings/repertoire';
import { openingMistakes } from '@/domain/openings/deviation';
import { moveNumberLabel, parseUci, positionKey, pvToSan, sideToMove } from '@/domain/chess/notation';
import type { BookPosition } from '@/domain/ports';
import type { Color, GameAnalysis, GameRecord, MoveAnalysis } from '@/domain/types';
import { ChessBoard, type BoardArrow } from '@/ui/components/ChessBoard';
import { Icon } from '@/ui/components/Icon';
import { SoundToggle } from '@/ui/components/BoardLayers';
import { CLASS_LABEL } from '@/i18n/tr';

function useProfileData() {
  const { services, profile } = useApp();
  return useLiveQuery(async () => {
    if (!profile) return { games: [] as GameRecord[], analyses: new Map<string, GameAnalysis>() };
    const games = await services.repos.games.byProfile(profile.id);
    const analyses = await services.repos.analyses.byGameIds(games.filter((g) => g.analyzedDepth).map((g) => g.id));
    return { games, analyses };
  }, [profile?.id]);
}

type Tab = 'tree' | 'mistakes' | 'stats';

export function OpeningsPage() {
  const data = useProfileData();
  const { services, settings } = useApp();
  const [color, setColor] = useState<Color>('w');
  const [path, setPath] = useState('');
  const [tab, setTab] = useState<Tab>('tree');
  const [hoverUci, setHoverUci] = useState<string | null>(null);
  const [book, setBook] = useState<{ fen: string; pos?: BookPosition; error?: string; loading?: boolean } | null>(null);

  const tree = useMemo(
    () => (data ? buildRepertoire(data.games, color, { maxPly: settings.openingPlyLimit, analyses: data.analyses }) : undefined),
    [data, color, settings.openingPlyLimit],
  );
  const node = tree ? findNode(tree, path) ?? tree.root : undefined;
  useEffect(() => setHoverUci(null), [path, color]);

  const arrows = useMemo(() => {
    if (!node) return [];
    const out: BoardArrow[] = [];
    const max = Math.max(1, ...node.children.map((c) => c.games));
    for (const c of node.children.slice(0, 6)) {
      const { from, to } = parseUci(c.uci);
      const alpha = hoverUci ? (c.uci === hoverUci ? 0.95 : 0.15) : 0.3 + 0.6 * (c.games / max);
      out.push({ from, to, color: `rgba(98, 140, 204, ${alpha.toFixed(2)})` });
    }
    const shownBook = book?.fen === node.fen ? book.pos : undefined;
    for (const m of shownBook?.moves.slice(0, 4) ?? []) {
      if (node.children.some((c) => c.uci === m.uci)) continue;
      const { from, to } = parseUci(m.uci);
      out.push({ from, to, color: `rgba(150, 120, 200, ${hoverUci && hoverUci !== m.uci ? 0.15 : 0.75})` });
    }
    return out;
  }, [node, hoverUci, book]);

  if (!data || !tree || !node) return <div className="page muted">Yükleniyor…</div>;

  const crumbs: RepertoireNode[] = [];
  if (path) {
    let n: RepertoireNode | undefined = tree.root;
    for (const u of path.split(' ')) {
      n = n?.children.find((c) => c.uci === u);
      if (n) crumbs.push(n);
    }
  }
  const goUp = () => setPath(crumbs.length > 1 ? crumbs[crumbs.length - 2]!.path : '');

  const loadBook = async () => {
    setBook({ fen: node.fen, loading: true });
    try {
      setBook({ fen: node.fen, pos: await services.book.lookup(node.fen) });
    } catch (e) {
      setBook({ fen: node.fen, error: e instanceof Error ? e.message : String(e) });
    }
  };

  const onBoardMove = (uci: string) => {
    const child = node.children.find((c) => c.uci === uci);
    if (child) setPath(child.path);
  };

  return (
    <div className="workspace">
      <div className="board-col">
        <div className="player-strip">
          <div className="segmented">
            <button className={color === 'w' ? 'on' : ''} onClick={() => { setColor('w'); setPath(''); }}>Beyazla</button>
            <button className={color === 'b' ? 'on' : ''} onClick={() => { setColor('b'); setPath(''); }}>Siyahla</button>
          </div>
          <span className="spacer" />
          <Link to="/training?kind=opening" className="btn sm">Açılış kartlarını çalış →</Link>
        </div>
        <div className="board-frame">
          <ChessBoard fen={node.fen} orientation={color} lastMove={node.uci ? parseUci(node.uci) : undefined} arrows={arrows} onMove={onBoardMove} />
        </div>
        <div className="board-toolbar">
          <button className="icon" title="Başa" onClick={() => setPath('')}><Icon name="first" /></button>
          <button className="icon" title="Geri" onClick={goUp}><Icon name="prev" /></button>
          <button className="icon" title="En sık oynanan devam" onClick={() => node.children[0] && setPath(node.children[0].path)}><Icon name="next" /></button>
          <SoundToggle />
          <span className="spacer" />
          <div className="legend">
            <span><i style={{ background: 'rgb(98,140,204)' }} />oyunlarındaki hamleler (kalın = sık)</span>
            <span><i style={{ background: 'rgb(150,120,200)' }} />kitapta olup senin oynamadıkların</span>
          </div>
        </div>
      </div>

      <div className="panel-col">
        <div className="card card-pad stack" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 4 }}>
            <button className={`sm ${!path ? 'primary' : 'ghost'}`} onClick={() => setPath('')}>Başlangıç</button>
            {crumbs.map((c) => (
              <button key={c.path} className={`sm ${c.path === path ? 'primary' : 'ghost'} mono`} onClick={() => setPath(c.path)}>
                {moveNumberLabel(c.ply)}{c.san}
              </button>
            ))}
          </div>
          <div className="row small muted">
            <span>{node.games} oyun</span>·<span>puanın %{scorePercent(node)}</span>
            <WdlBar w={node.wins} d={node.draws} l={node.losses} />
          </div>
        </div>

        <div className="card grow" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="tabs">
            <button className={tab === 'tree' ? 'on' : ''} onClick={() => setTab('tree')}>Repertuvar</button>
            <button className={tab === 'mistakes' ? 'on' : ''} onClick={() => setTab('mistakes')}>Tekrar eden hatalar</button>
            <button className={tab === 'stats' ? 'on' : ''} onClick={() => setTab('stats')}>İstatistik</button>
          </div>
          <div style={{ overflow: 'auto', flex: 1 }}>
            {tab === 'tree' && (
              <>
                <TreeTable node={node} color={color} onSelect={setPath} onHover={setHoverUci} />
                <BookCompare node={node} color={color} state={book?.fen === node.fen ? book : null} onLoad={() => void loadBook()} onHover={setHoverUci} />
              </>
            )}
            {tab === 'mistakes' && <RecurringMistakes games={data.games} analyses={data.analyses} limit={settings.openingPlyLimit} />}
            {tab === 'stats' && <StatsTable games={data.games} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function WdlBar({ w, d, l }: { w: number; d: number; l: number }) {
  const t = w + d + l || 1;
  return (
    <span title={`${w} galibiyet / ${d} beraberlik / ${l} yenilgi`} style={{ display: 'inline-flex', width: 110, height: 7, borderRadius: 4, overflow: 'hidden', background: 'var(--surface-3)' }}>
      <span style={{ width: `${(w / t) * 100}%`, background: 'var(--win)' }} />
      <span style={{ width: `${(d / t) * 100}%`, background: 'var(--draw)' }} />
      <span style={{ width: `${(l / t) * 100}%`, background: 'var(--loss)' }} />
    </span>
  );
}

function TreeTable({ node, color, onSelect, onHover }: { node: RepertoireNode; color: Color; onSelect: (path: string) => void; onHover: (uci: string | null) => void }) {
  const myTurn = sideToMove(node.fen) === color;
  return (
    <div>
      <div className="card-pad small muted" style={{ paddingBottom: 6 }}>
        {myTurn ? 'Sıra sende — bu pozisyonda ne oynamışsın?' : 'Sıra rakipte — rakiplerin ne oynamış?'}
      </div>
      {node.children.length === 0 ? (
        <div className="card-pad small muted">Bu noktadan sonra veri yok (oyun sayısı veya açılış sınırı).</div>
      ) : (
        <table onMouseLeave={() => onHover(null)}>
          <thead>
            <tr><th>Hamle</th><th>Oyun</th><th>Sonuçlar</th><th>Puan</th>{myTurn && <th title="Analiz edilmiş oyunlarda kazanma şansından ortalama kayıp">Ort. kayıp</th>}</tr>
          </thead>
          <tbody>
            {node.children.map((c) => (
              <tr key={c.uci} className="clickable" onClick={() => onSelect(c.path)} onMouseEnter={() => onHover(c.uci)}>
                <td className="mono"><b>{moveNumberLabel(c.ply)}{c.san}</b></td>
                <td>{c.games}</td>
                <td><WdlBar w={c.wins} d={c.draws} l={c.losses} /></td>
                <td className={scorePercent(c) >= 55 ? 'ok' : scorePercent(c) <= 40 ? 'error' : ''}>%{scorePercent(c)}</td>
                {myTurn && (
                  <td className={c.avgLoss !== undefined && c.avgLoss >= 8 ? 'error' : 'muted'}>{c.avgLoss !== undefined ? `%${c.avgLoss.toFixed(1)}` : '—'}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function BookCompare({ node, color, state, onLoad, onHover }: { node: RepertoireNode; color: Color; state: { pos?: BookPosition; error?: string; loading?: boolean } | null; onLoad: () => void; onHover: (uci: string | null) => void }) {
  const myTurn = sideToMove(node.fen) === color;
  const mine = new Map(node.children.map((c) => [c.uci, c]));
  const shown = state?.pos;
  return (
    <div className="card-pad stack" style={{ gap: 8, borderTop: '1px solid var(--border)' }}>
      <div className="row">
        <Icon name="book" size={16} />
        <span className="eyebrow">Kitap (ustalar)</span>
        <span className="spacer" />
        {!shown && <button className="sm" onClick={onLoad} disabled={state?.loading}>{state?.loading ? 'Yükleniyor…' : 'Kitapta ne oynanıyor?'}</button>}
      </div>
      {state?.error && <div className="error small">{state.error}. Ayarlar'dan Lichess tokeni eklemeyi dene.</div>}
      {shown && (
        <>
          {shown.opening && <div className="small muted">{shown.opening.eco} {shown.opening.name}</div>}
          {shown.moves.length === 0 ? (
            <div className="small muted">Bu pozisyon ustalar veritabanında yok — kitaptan çıkılmış.</div>
          ) : (
            <table onMouseLeave={() => onHover(null)}>
              <thead><tr><th>Hamle</th><th>Usta oyunu</th><th>Beyaz / Ber. / Siyah</th><th>Sen</th></tr></thead>
              <tbody>
                {shown.moves.slice(0, 8).map((m) => (
                  <tr key={m.uci} onMouseEnter={() => onHover(m.uci)}>
                    <td className="mono"><b>{m.san}</b></td>
                    <td>{m.games.toLocaleString('tr-TR')}</td>
                    <td><WdlBar w={m.white} d={m.draws} l={m.black} /></td>
                    <td className="small">{mine.get(m.uci) ? `${mine.get(m.uci)!.games} oyun` : <span className="muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {myTurn && node.children[0] && shown.moves.length > 0 && !shown.moves.some((m) => m.uci === node.children[0]!.uci) && (
            <div className="callout warn small">
              En sık oynadığın <b>{node.children[0].san}</b> ustalar kitabında yok. Kitap hamlelerinden birini öğrenmeyi düşün.
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Aynı açılış pozisyonunda tekrar tekrar yapılan hatalar — en değerli çalışma malzemesi. */
function RecurringMistakes({ games, analyses, limit }: { games: GameRecord[]; analyses: Map<string, GameAnalysis>; limit: number }) {
  const navigate = useNavigate();
  const groups = useMemo(() => {
    const map = new Map<string, { fen: string; items: { game: GameRecord; move: MoveAnalysis }[] }>();
    for (const g of games) {
      const a = analyses.get(g.id);
      if (!a) continue;
      for (const m of openingMistakes(a, g.userColor, limit)) {
        const key = positionKey(m.fenBefore);
        if (!map.has(key)) map.set(key, { fen: m.fenBefore, items: [] });
        map.get(key)!.items.push({ game: g, move: m });
      }
    }
    return [...map.values()].sort((a, b) => b.items.length - a.items.length || a.items[0]!.move.ply - b.items[0]!.move.ply);
  }, [games, analyses, limit]);

  if (groups.length === 0) {
    return <div className="empty small">Analiz edilmiş oyunlarda açılış hatası bulunamadı. Oyunlarım sayfasından birkaç oyunu analiz et.</div>;
  }
  return (
    <table>
      <thead><tr><th>Hamle</th><th>Kaç kez</th><th>Oynadıkların</th><th>Daha iyisi</th></tr></thead>
      <tbody>
        {groups.slice(0, 40).map((grp) => {
          const first = grp.items[0]!.move;
          const played = [...new Set(grp.items.map((i) => i.move.san))].join(', ');
          const best = first.before.lines[0];
          return (
            <tr key={grp.fen} className="clickable" onClick={() => navigate(`/games/${encodeURIComponent(grp.items[0]!.game.id)}?ply=${first.ply}`)}>
              <td className="small">
                <span className="mono">{moveNumberLabel(first.ply)}</span> <span className="muted">{grp.items[0]!.game.openingName ?? grp.items[0]!.game.eco ?? ''}</span>
              </td>
              <td><b>{grp.items.length}</b></td>
              <td className={`c-${first.classification} mono`}>{played} <span className="small muted">({CLASS_LABEL[first.classification]})</span></td>
              <td className="mono ok"><b>{best ? pvToSan(first.fenBefore, best.pv.slice(0, 1))[0] : '—'}</b></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function StatsTable({ games }: { games: GameRecord[] }) {
  const stats = useMemo(() => openingStats(games), [games]);
  if (!stats.length) return <div className="empty small">Henüz oyun yok.</div>;
  return (
    <table>
      <thead><tr><th>Açılış</th><th>Renk</th><th>Oyun</th><th>Sonuçlar</th><th>Puan</th></tr></thead>
      <tbody>
        {stats.slice(0, 50).map((s) => (
          <tr key={s.key}>
            <td>{s.name}</td>
            <td><span className="piece-dot" style={{ display: 'inline-block', background: s.color === 'w' ? '#eef0f3' : '#1c2029' }} /></td>
            <td>{s.games}</td>
            <td><WdlBar w={s.wins} d={s.draws} l={s.losses} /></td>
            <td className={scorePercent(s) >= 55 ? 'ok' : scorePercent(s) <= 40 ? 'error' : ''}>%{scorePercent(s)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
