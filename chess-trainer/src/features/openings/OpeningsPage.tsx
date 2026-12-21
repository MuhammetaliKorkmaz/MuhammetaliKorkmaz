/**
 * Açılış çalışması: kendi oyunlarından repertuvar ağacı, kitapla karşılaştırma,
 * açılış istatistikleri ve tekrar eden açılış hataları.
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '@/app/AppContext';
import { buildRepertoire, findNode, openingStats, scorePercent, type RepertoireNode } from '@/domain/openings/repertoire';
import { openingMistakes } from '@/domain/openings/deviation';
import { moveNumberLabel, parseUci, positionKey, pvToSan, sideToMove } from '@/domain/chess/notation';
import type { BookPosition } from '@/domain/ports';
import type { Color, GameAnalysis, GameRecord, MoveAnalysis } from '@/domain/types';
import { ChessBoard } from '@/ui/components/ChessBoard';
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

export function OpeningsPage() {
  const data = useProfileData();
  const { settings } = useApp();
  const [color, setColor] = useState<Color>('w');
  const [path, setPath] = useState('');

  const tree = useMemo(
    () => (data ? buildRepertoire(data.games, color, { maxPly: settings.openingPlyLimit, analyses: data.analyses }) : undefined),
    [data, color, settings.openingPlyLimit],
  );
  const node = tree ? findNode(tree, path) ?? tree.root : undefined;

  if (!data || !tree || !node) return <p className="muted">Yükleniyor…</p>;

  const crumbs: RepertoireNode[] = [];
  if (path) {
    let n: RepertoireNode | undefined = tree.root;
    for (const u of path.split(' ')) {
      n = n?.children.find((c) => c.uci === u);
      if (n) crumbs.push(n);
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <h1 style={{ margin: 0 }}>Açılışlar</h1>
        <button className={color === 'w' ? 'primary' : ''} onClick={() => { setColor('w'); setPath(''); }}>Beyazla</button>
        <button className={color === 'b' ? 'primary' : ''} onClick={() => { setColor('b'); setPath(''); }}>Siyahla</button>
        <Link to="/training?kind=opening" className="btn">Açılış kartlarını çalış →</Link>
      </div>

      <div className="grid-2">
        <div className="stack">
          <ChessBoard fen={node.fen} orientation={color} highlight={node.uci ? parseUci(node.uci) : undefined} />
          <div className="small">
            <a href="#" onClick={(e) => { e.preventDefault(); setPath(''); }}>Başlangıç</a>
            {crumbs.map((c) => (
              <span key={c.path}>
                {' '}
                <a href="#" onClick={(e) => { e.preventDefault(); setPath(c.path); }}>{moveNumberLabel(c.ply)}{c.san}</a>
              </span>
            ))}
          </div>
        </div>

        <div className="stack">
          <TreeTable node={node} color={color} onSelect={setPath} />
          <BookCompare node={node} color={color} />
        </div>
      </div>

      <RecurringMistakes games={data.games} analyses={data.analyses} limit={settings.openingPlyLimit} />
      <StatsTable games={data.games} />
    </div>
  );
}

function TreeTable({ node, color, onSelect }: { node: RepertoireNode; color: Color; onSelect: (path: string) => void }) {
  const myTurn = sideToMove(node.fen) === color;
  return (
    <div className="panel stack">
      <h3 style={{ margin: 0 }}>
        {myTurn ? 'Senin hamlen — burada ne oynamışsın?' : 'Rakibin hamlesi — rakipler ne oynamış?'} ({node.games} oyun, puanın %{scorePercent(node)})
      </h3>
      {node.children.length === 0 ? (
        <p className="muted small">Bu noktadan sonra veri yok (oyun sayısı veya açılış sınırı).</p>
      ) : (
        <table>
          <thead>
            <tr><th>Hamle</th><th>Oyun</th><th>Puan</th><th>G/B/M</th>{myTurn && <th>Ort. kayıp</th>}</tr>
          </thead>
          <tbody>
            {node.children.map((c) => (
              <tr key={c.uci} className="clickable" onClick={() => onSelect(c.path)}>
                <td><b>{moveNumberLabel(c.ply)}{c.san}</b></td>
                <td>{c.games}</td>
                <td className={scorePercent(c) >= 55 ? 'ok' : scorePercent(c) <= 40 ? 'error' : ''}>%{scorePercent(c)}</td>
                <td className="small muted">{c.wins}/{c.draws}/{c.losses}</td>
                {myTurn && (
                  <td className={c.avgLoss !== undefined && c.avgLoss >= 8 ? 'error' : 'muted'}>
                    {c.avgLoss !== undefined ? `%${c.avgLoss.toFixed(1)}` : '—'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {myTurn && <p className="muted small">"Ort. kayıp": analiz edilmiş oyunlarda bu hamlenin kazanma şansından ortalama ne kadar götürdüğü. Kırmızı olanlar çalışılmalı.</p>}
    </div>
  );
}

function BookCompare({ node, color }: { node: RepertoireNode; color: Color }) {
  const { services } = useApp();
  const [book, setBook] = useState<{ fen: string; pos: BookPosition } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const shown = book?.fen === node.fen ? book.pos : undefined;
  const myTurn = sideToMove(node.fen) === color;

  const load = async () => {
    setBusy(true);
    setError('');
    try {
      setBook({ fen: node.fen, pos: await services.book.lookup(node.fen) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const mine = new Map(node.children.map((c) => [c.uci, c]));
  return (
    <div className="panel stack">
      <div className="row">
        <h3 style={{ margin: 0 }}>Kitap (ustalar)</h3>
        <button onClick={() => void load()} disabled={busy}>{busy ? 'Yükleniyor…' : 'Bu pozisyonda kitapta ne oynanıyor?'}</button>
      </div>
      {error && <div className="error small">{error}. Ayarlar'dan Lichess tokeni eklemeyi dene.</div>}
      {shown && (
        <>
          {shown.opening && <div className="small muted">{shown.opening.eco} {shown.opening.name}</div>}
          {shown.moves.length === 0 ? (
            <div className="small muted">Bu pozisyon ustalar veritabanında yok — kitaptan çıkılmış.</div>
          ) : (
            <table>
              <thead><tr><th>Hamle</th><th>Usta oyunu</th><th>Beyaz/Berabere/Siyah</th><th>Sen</th></tr></thead>
              <tbody>
                {shown.moves.slice(0, 8).map((m) => (
                  <tr key={m.uci}>
                    <td><b>{m.san}</b></td>
                    <td>{m.games}</td>
                    <td className="small muted">
                      %{Math.round((m.white / m.games) * 100)} / %{Math.round((m.draws / m.games) * 100)} / %{Math.round((m.black / m.games) * 100)}
                    </td>
                    <td className="small">{mine.get(m.uci) ? `${mine.get(m.uci)!.games} oyun` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {myTurn && node.children[0] && shown.moves.length > 0 && !shown.moves.some((m) => m.uci === node.children[0]!.uci) && (
            <div className="small" style={{ color: 'var(--inaccuracy)' }}>
              En sık oynadığın {node.children[0].san} ustalar kitabında yok. Bu pozisyonu analiz edip kitap hamlelerinden birini öğrenmeyi düşün.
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

  return (
    <div className="panel stack">
      <h2 style={{ margin: 0 }}>Açılış hataların</h2>
      {groups.length === 0 ? (
        <p className="muted small">Analiz edilmiş oyunlarda açılış hatası bulunamadı. Oyunlar sayfasından birkaç oyunu analiz et.</p>
      ) : (
        <table>
          <thead><tr><th>Hamle no / açılış</th><th>Kaç kez</th><th>Oynadıkların</th><th>Daha iyisi</th><th /></tr></thead>
          <tbody>
            {groups.slice(0, 30).map((grp) => {
              const first = grp.items[0]!.move;
              const played = [...new Set(grp.items.map((i) => i.move.san))].join(', ');
              const best = first.before.lines[0];
              return (
                <tr key={grp.fen} className="clickable" onClick={() => navigate(`/games/${encodeURIComponent(grp.items[0]!.game.id)}?ply=${first.ply}`)}>
                  <td className="small">{moveNumberLabel(first.ply)} <span className="muted">{grp.items[0]!.game.openingName ?? grp.items[0]!.game.eco ?? ''}</span></td>
                  <td><b>{grp.items.length}</b></td>
                  <td className={`c-${first.classification}`}>{played} <span className="small muted">({CLASS_LABEL[first.classification]})</span></td>
                  <td>{best ? <b>{pvToSan(first.fenBefore, best.pv.slice(0, 1))[0]}</b> : '—'}</td>
                  <td className="small">incele →</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function StatsTable({ games }: { games: GameRecord[] }) {
  const stats = useMemo(() => openingStats(games), [games]);
  if (!stats.length) return null;
  return (
    <div className="panel stack">
      <h2 style={{ margin: 0 }}>Açılış istatistikleri</h2>
      <table>
        <thead><tr><th>Açılış</th><th>Renk</th><th>Oyun</th><th>Puan</th><th>G/B/M</th></tr></thead>
        <tbody>
          {stats.slice(0, 40).map((s) => (
            <tr key={s.key}>
              <td>{s.name}</td>
              <td>{s.color === 'w' ? '⚪' : '⚫'}</td>
              <td>{s.games}</td>
              <td className={scorePercent(s) >= 55 ? 'ok' : scorePercent(s) <= 40 ? 'error' : ''}>%{scorePercent(s)}</td>
              <td className="small muted">{s.wins}/{s.draws}/{s.losses}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

