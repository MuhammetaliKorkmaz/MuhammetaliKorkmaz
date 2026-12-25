/**
 * Açılışlar ekranı.
 *  Atlas:        tüm ECO açılışları (arama + ağaç), her varyantın ustalığı, fikirler, çalışmaya ekleme
 *  Repertuvarım: kendi oyunlarından hamle ağacı · Hatalarım: tekrar eden açılış hataları · Sonuçlarım: istatistik
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '@/app/AppContext';
import { useAddLine, useCatalog, useStudyLines } from '@/app/useStudy';
import { memoryLookup } from '@/application/openingStudy';
import type { CatalogNode, Opening, OpeningCatalog } from '@/domain/openings/catalog';
import { levelOf, lineId, lineMastery, ownMoves } from '@/domain/openings/mastery';
import { moveIdea } from '@/domain/openings/ideas';
import { buildRepertoire, findNode, openingStats, scorePercent, type RepertoireNode } from '@/domain/openings/repertoire';
import { openingMistakes } from '@/domain/openings/deviation';
import { applyUci, moveNumberLabel, parseUci, positionKey, pvToSan, START_FEN } from '@/domain/chess/notation';
import type { Color, GameAnalysis, GameRecord, MoveAnalysis } from '@/domain/types';
import { openingName } from '@/i18n/openingNames.tr';
import { CLASS_LABEL } from '@/i18n/tr';
import { Board } from '@/ui/board/Board';
import type { BoardArrow } from '@/ui/board/types';
import { Segmented, Side, SoundToggle, WdlBar } from '@/ui/components/Common';
import { Icon } from '@/ui/components/Icon';
import { Karo } from '@/ui/components/Karo';
import { EmptyState, ErrorState, LoadingState } from '@/ui/components/States';

type Tab = 'atlas' | 'mine' | 'mistakes' | 'stats';
const TABS: [Tab, string][] = [['atlas', 'Atlas'], ['mine', 'Repertuvarım'], ['mistakes', 'Hatalarım'], ['stats', 'Sonuçlarım']];

/** Bir ekranın tahtaya verdikleri */
interface BoardView {
  fen: string;
  lastUci?: string;
  arrows: BoardArrow[];
  onMove: (uci: string) => boolean;
  back?: () => void;
  forward?: () => void;
}

export function OpeningsPage() {
  const [search, setSearch] = useSearchParams();
  const tab = (search.get('tab') as Tab | null) ?? 'atlas';
  const [color, setColor] = useState<Color>('w');
  const { catalog, error } = useCatalog();
  if (error) return <ErrorState title="Açılış veritabanı yüklenemedi." detail={error} action={<button onClick={() => location.reload()}>Yeniden dene</button>} />;
  if (!catalog) return <LoadingState what="Açılış atlası açılıyor" />;
  const shared = { color, setColor, tabs: <Tabs value={tab} onChange={(t) => setSearch(t === 'atlas' ? {} : { tab: t })} /> };
  return tab === 'atlas' ? <Atlas {...shared} catalog={catalog} /> : <OwnGames {...shared} tab={tab} />;
}

interface Shared {
  color: Color;
  setColor: (c: Color) => void;
  tabs: React.ReactNode;
}

function Tabs({ value, onChange }: { value: Tab; onChange: (t: Tab) => void }) {
  return <div className="tabs" role="tablist">{TABS.map(([t, label]) => <button key={t} role="tab" aria-selected={value === t} onClick={() => onChange(t)}>{label}</button>)}</div>;
}

function Frame({ board, color, setColor, children }: { board: BoardView; color: Color; setColor: (c: Color) => void; children: React.ReactNode }) {
  return (
    <div className="workspace">
      <div className="board-col">
        <div className="player-strip"><Segmented label="Çalıştığın renk" value={color} onChange={setColor} options={[['w', 'Beyazla'], ['b', 'Siyahla']]} /></div>
        <Board fen={board.fen} orientation={color} lastMove={board.lastUci ? parseUci(board.lastUci) : undefined} arrows={board.arrows} onMove={board.onMove} />
        <div className="board-bar">
          <button className="icon" aria-label="Bir hamle geri" title="Geri" disabled={!board.back} onClick={board.back}><Icon name="prev" /></button>
          <button className="icon" aria-label="Ana devamı oyna" title="Ana devam" disabled={!board.forward} onClick={board.forward}><Icon name="next" /></button>
          <SoundToggle />
          <span className="small muted">Tahtada hamle yaparak da ilerleyebilirsin.</span>
        </div>
      </div>
      <div className="panel-col">{children}</div>
    </div>
  );
}

/* ================= Atlas ================= */

const PAGE = 40;

function Atlas({ catalog, color, setColor, tabs }: Shared & { catalog: OpeningCatalog }) {
  const { profile, services } = useApp();
  const navigate = useNavigate();
  const { views, memories } = useStudyLines(catalog);
  const add = useAddLine(catalog);
  const [nodeId, setNodeId] = useState(0);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [note, setNote] = useState('');
  const go = (id: number) => { setNodeId(id); setQuery(''); setLimit(PAGE); setNote(''); };

  const now = useMemo(() => Date.now(), [memories]);
  const percent = useMemo(() => {
    const lookup = memoryLookup(memories, profile?.id ?? '', color);
    const cache = new Map<number, number>();
    return (id: number) => {
      let p = cache.get(id);
      // Çalışmaya eklense çalışılacak hattın tamamı ölçülür; yoksa yalnız ortak ilk hamleleri bilinen,
      // hiç çalışılmamış bir varyant %100 görünürdü
      if (p === undefined) cache.set(id, (p = lineMastery(ownMoves(catalog, catalog.moves(catalog.studyNode(id, color).id), color), lookup, now).percent));
      return p;
    };
  }, [memories, profile?.id, color, catalog, now]);

  const node = catalog.node(nodeId);
  const path = catalog.path(nodeId);
  const children = catalog.children(nodeId);
  const fens = useMemo(() => path.reduce<string[]>((f, n) => [...f, applyUci(f[f.length - 1]!, n.uci)!.fen], [START_FEN]), [nodeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = catalog.nameAt(nodeId);
  const under = useMemo(() => catalog.openingsUnder(nodeId).filter((o) => o.node !== nodeId), [catalog, nodeId]);
  const results = useMemo(() => (query.trim() ? catalog.search(query, openingName, 120) : undefined), [catalog, query]);
  const target = nodeId ? catalog.studyNode(nodeId, color) : undefined;
  const inStudy = target && profile && views?.some((v) => v.line.id === lineId(profile.id, color, catalog.moves(target.id)));
  const reply = children[0];
  const idea = nodeId ? moveIdea(fens[fens.length - 2]!, node.uci, {
    sans: path.map((n) => n.san),
    reply: reply && { uci: reply.uci, san: reply.san, name: reply.opening && reply.opening.name !== name?.name ? openingName(reply.opening.name) : undefined },
  }) : undefined;
  const top = Math.max(1, ...children.map((c) => c.weight));

  const study = async () => {
    const id = await add(nodeId, color);
    if (id) navigate(`/study?line=${encodeURIComponent(id)}`);
  };

  return (
    <Frame color={color} setColor={setColor} board={{
      fen: fens[fens.length - 1]!, lastUci: node.uci || undefined,
      arrows: children.slice(0, 5).map((c) => ({ ...parseUci(c.uci), kind: 'book', strength: 0.35 + 0.65 * (c.weight / top) })),
      onMove: (uci) => {
        const c = children.find((x) => x.uci === uci);
        if (c) go(c.id);
        else setNote('Bu hamleden sonra veritabanında adı olan bir açılış yok.');
        return !!c;
      },
      back: nodeId ? () => go(node.parent) : undefined,
      forward: reply ? () => go(reply.id) : undefined,
    }}>
      {tabs}
      <div className="section"><input style={{ width: '100%' }} type="search" value={query} onChange={(e) => (setQuery(e.target.value), setLimit(PAGE))} aria-label="Açılış ara" placeholder="Ad, ECO kodu ya da hamle: Sicilya, B90, e4 c5" /></div>

      {results ? (
        results.length ? <Variations list={results.slice(0, limit)} catalog={catalog} percent={percent} onPick={go} more={results.length > limit ? () => setLimit(limit + PAGE) : undefined} />
          : <EmptyState title={`"${query}" bulunamadı`}>Türkçe ya da İngilizce adı, ECO kodunu (C50) veya hamleleri (d4 Nf6 c4) deneyebilirsin.</EmptyState>
      ) : (
        <>
          <div className="section stack">
            {nodeId > 0 && (
              <nav className="row mono small" aria-label="Hamle yolu" style={{ gap: '2px 8px' }}>
                <button className="link small" onClick={() => go(0)}>Baş</button>
                {path.map((n, i) => <button key={n.id} className="link small" aria-current={n.id === nodeId ? 'step' : undefined} style={n.id === nodeId ? { color: 'var(--text)', textDecoration: 'none' } : undefined} onClick={() => go(n.id)}>{i % 2 === 0 && moveNumberLabel(i + 1)}{n.san}</button>)}
              </nav>
            )}
            <div className="row" style={{ flexWrap: 'nowrap', gap: 'var(--space-4)', alignItems: 'flex-start' }}>
              {nodeId > 0 && <Karo level={levelOf(percent(nodeId))} size={64} />}
              <div>
                <h2>{name ? openingName(name.name) : nodeId ? 'Adı olmayan ara pozisyon' : `${catalog.openings.length} açılış ve varyant`}</h2>
                <span className="small muted">{nodeId ? `${name?.eco ?? ''}, ustalık %${percent(nodeId)}, altında ${under.length} varyant` : 'Bir ilk hamle seç ya da ara. Ok ne kadar koyuysa o devamın o kadar çok varyantı var.'}</span>
              </div>
            </div>
            {idea && <div className="prose"><p><b className="mono">{node.san}</b> {idea.why}</p>{idea.then && <p>{idea.then}</p>}</div>}
            {note && <div className="notice warn" role="status">{note}</div>}
            {target && (
              <div className="row">
                <button className="primary" onClick={() => void study()}><Icon name={inStudy ? 'play' : 'plus'} size={17} />{inStudy ? 'Bu hattı çalış' : 'Hattı çalışmaya ekle'}</button>
                {inStudy && <button className="ghost" onClick={() => void services.repos.study.removeLine(lineId(profile!.id, color, catalog.moves(target.id)))}>Çalışmadan çıkar</button>}
                <span className="small muted">{color === 'w' ? 'Beyazla' : 'Siyahla'} {ownMoves(catalog, catalog.moves(target.id), color).length} hamle{target.id !== nodeId && ', ana devamla tamamlanır'}</span>
              </div>
            )}
          </div>
          {children.length > 0 && <Continuations list={children} catalog={catalog} percent={percent} color={color} fen={fens[fens.length - 1]!} onPick={go} />}
          {nodeId > 0 && under.length > 0 && <Variations title="Bu pozisyondan doğan varyantlar" list={under.slice(0, limit)} catalog={catalog} percent={percent} onPick={go} more={under.length > limit ? () => setLimit(limit + PAGE) : undefined} />}
        </>
      )}
    </Frame>
  );
}

function Continuations({ list, catalog, percent, color, fen, onPick }: { list: CatalogNode[]; catalog: OpeningCatalog; percent: (id: number) => number; color: Color; fen: string; onPick: (id: number) => void }) {
  const mine = (fen.split(' ')[1] === 'w') === (color === 'w');
  return (
    <div className="section flush">
      <table>
        <thead><tr><th>{mine ? 'Senin hamlen' : 'Rakibin hamlesi'}</th><th>Nereye gider</th><th>Varyant</th><th>Ustalık</th></tr></thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id} className="clickable" onClick={() => onPick(c.id)}>
              <td><button className="link mono">{moveNumberLabel(c.ply)}{c.san}</button></td>
              <td className="small">{c.opening ? openingName(c.opening.name) : <span className="muted">{openingName(catalog.nameAt(c.id)?.name ?? '')}</span>}</td>
              <td className="num muted">{c.weight}</td><td className="num"><b>%{percent(c.id)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Variations({ title, list, catalog, percent, onPick, more }: { title?: string; list: Opening[]; catalog: OpeningCatalog; percent: (id: number) => number; onPick: (id: number) => void; more?: () => void }) {
  return (
    <div className="section" style={{ paddingTop: title ? undefined : 0 }}>
      {title && <h3>{title}</h3>}
      {list.map((o) => (
        <button key={`${o.eco}${o.name}${o.node}`} className="line-row" onClick={() => onPick(o.node)}>
          <Karo level={levelOf(percent(o.node))} />
          <span style={{ minWidth: 0 }}><b>{openingName(o.name)}</b><span className="small muted mono" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.eco} {catalog.path(o.node).map((n, i) => (i % 2 === 0 ? moveNumberLabel(i + 1) : '') + n.san).join(' ')}</span></span>
          <span className="pct num">%{percent(o.node)}</span>
        </button>
      ))}
      {more && <button className="ghost" style={{ marginTop: 10 }} onClick={more}>Daha fazla göster</button>}
    </div>
  );
}

/* ================= Kendi oyunların ================= */

function OwnGames({ tab, color, setColor, tabs }: Shared & { tab: Tab }) {
  const { services, profile, settings } = useApp();
  const data = useLiveQuery(async () => {
    if (!profile) return { games: [] as GameRecord[], analyses: new Map<string, GameAnalysis>() };
    const games = await services.repos.games.byProfile(profile.id);
    return { games, analyses: await services.repos.analyses.byGameIds(games.filter((g) => g.analyzedDepth).map((g) => g.id)) };
  }, [profile?.id]);
  const [path, setPath] = useState('');
  const tree = useMemo(() => (data ? buildRepertoire(data.games, color, { maxPly: settings.openingPlyLimit, analyses: data.analyses }) : undefined), [data, color, settings.openingPlyLimit]);
  if (!data || !tree) return <LoadingState what="Oyunlarından repertuvar çıkarılıyor" />;
  const node = findNode(tree, path) ?? tree.root;
  const max = Math.max(1, ...node.children.map((c) => c.games));
  return (
    <Frame color={color} setColor={(c) => (setColor(c), setPath(''))} board={{
      fen: node.fen, lastUci: node.uci || undefined,
      arrows: node.children.slice(0, 6).map((c) => ({ ...parseUci(c.uci), kind: 'mine', strength: 0.35 + 0.65 * (c.games / max) })),
      onMove: (uci) => {
        const c = node.children.find((x) => x.uci === uci);
        if (c) setPath(c.path);
        return !!c;
      },
      back: path ? () => setPath(path.split(' ').slice(0, -1).join(' ')) : undefined,
      forward: node.children[0] ? () => setPath(node.children[0]!.path) : undefined,
    }}>
      {tabs}
      {tab === 'mine' && <OwnTree node={node} color={color} onSelect={setPath} />}
      {tab === 'mistakes' && <RecurringMistakes games={data.games} analyses={data.analyses} limit={settings.openingPlyLimit} />}
      {tab === 'stats' && <StatsTable games={data.games} />}
    </Frame>
  );
}

function OwnTree({ node, color, onSelect }: { node: RepertoireNode; color: Color; onSelect: (path: string) => void }) {
  const mine = (node.fen.split(' ')[1] === 'w') === (color === 'w');
  if (!node.games) return <EmptyState title={`${color === 'w' ? 'Beyazla' : 'Siyahla'} oyunun yok`} action={<Link className="btn" to="/games">Oyun ekle</Link>}>Repertuvarın, oynadığın oyunlardan kendiliğinden çıkar.</EmptyState>;
  return (
    <>
      <div className="section row"><b>{mine ? 'Burada ne oynamışsın?' : 'Rakiplerin ne oynamış?'}</b><span className="spacer" /><span className="small muted num">{node.games} oyun, puanın %{scorePercent(node)}</span></div>
      {node.children.length === 0 ? <p className="section muted small">Oyunların bu noktadan sonra ayrılıyor ya da açılış sınırına geldin.</p> : (
        <table>
          <thead><tr><th>Hamle</th><th>Oyun</th><th>Sonuçlar</th><th>Puan</th>{mine && <th title="Analiz edilmiş oyunlarda kazanma şansından ortalama kayıp">Ort. kayıp</th>}</tr></thead>
          <tbody>
            {node.children.map((c) => (
              <tr key={c.uci} className="clickable" onClick={() => onSelect(c.path)}>
                <td><button className="link mono">{moveNumberLabel(c.ply)}{c.san}</button></td><td className="num">{c.games}</td><td><WdlBar w={c.wins} d={c.draws} l={c.losses} /></td>
                <td className={`num ${scorePercent(c) >= 55 ? 'ok' : scorePercent(c) <= 40 ? 'error' : ''}`}>%{scorePercent(c)}</td>
                {mine && <td className={`num ${(c.avgLoss ?? 0) >= 8 ? 'error' : 'muted'}`}>{c.avgLoss !== undefined ? `%${c.avgLoss.toFixed(1)}` : 'analiz yok'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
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
    return <EmptyState title="Tekrar eden hata yok" action={<Link className="btn" to="/games">Oyunlara git</Link>}>Analiz edilmiş oyunlarında açılış hatası bulunamadı. Daha çok oyun analiz ettikçe burası dolar.</EmptyState>;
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
                <span className="mono">{moveNumberLabel(first.ply)}</span> <span className="muted">{openingName(grp.items[0]!.game.openingName ?? grp.items[0]!.game.eco ?? '')}</span>
              </td>
              <td><b>{grp.items.length}</b></td>
              <td className={`c-${first.classification} mono`}>{played} <span className="small muted">({CLASS_LABEL[first.classification]})</span></td>
              <td className="mono ok"><b>{best ? pvToSan(first.fenBefore, best.pv.slice(0, 1))[0] : ''}</b></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function StatsTable({ games }: { games: GameRecord[] }) {
  const stats = useMemo(() => openingStats(games), [games]);
  if (!stats.length) return <EmptyState title="Henüz oyun yok" action={<Link className="btn" to="/games">Oyun ekle</Link>} />;
  return (
    <table>
      <thead><tr><th>Açılış</th><th>Renk</th><th>Oyun</th><th>Sonuçlar</th><th>Puan</th></tr></thead>
      <tbody>
        {stats.slice(0, 50).map((s) => (
          <tr key={s.key}>
            <td>{openingName(s.name)}</td>
            <td><Side color={s.color} /></td>
            <td>{s.games}</td>
            <td><WdlBar w={s.wins} d={s.draws} l={s.losses} /></td>
            <td className={scorePercent(s) >= 55 ? 'ok' : scorePercent(s) <= 40 ? 'error' : ''}>%{scorePercent(s)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
