/**
 * Ustalık panosu (ana ekran): çini duvarı, tekrar zamanı gelen / zayıf / en iyi bilinen açılışlar
 * ve oyunlardaki açılışların çalışmaya bağlanması.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '@/app/AppContext';
import { useAddLine, useCatalog, usePlayedOpenings, useStudyLines } from '@/app/useStudy';
import type { LineView } from '@/application/openingStudy';
import type { OpeningCatalog } from '@/domain/openings/catalog';
import { familyMastery, LEVELS, levelOf } from '@/domain/openings/mastery';
import type { PlayedOpening } from '@/domain/openings/trace';
import type { Color } from '@/domain/types';
import { openingName } from '@/i18n/openingNames.tr';
import { Side, WdlBar } from '@/ui/components/Common';
import { Icon } from '@/ui/components/Icon';
import { Karo } from '@/ui/components/Karo';
import { ErrorState, LoadingState } from '@/ui/components/States';

/** İlk kez açanlar için başlangıç önerileri: [hamleler, renk] */
const STARTERS: [string[], Color][] = [
  [['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], 'w'],
  [['d2d4', 'd7d5', 'c2c4'], 'w'],
  [['e2e4', 'c7c5'], 'b'],
  [['e2e4', 'c7c6'], 'b'],
  [['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7'], 'b'],
];

const lineUrl = (id: string) => `/study?line=${encodeURIComponent(id)}`;

function when(due: number | undefined): string {
  if (due === undefined) return 'henüz çalışılmadı';
  const days = Math.ceil((due - Date.now()) / 86_400_000);
  return due <= Date.now() ? 'tekrar zamanı' : days <= 1 ? 'yarın tekrar' : `${days} gün sonra tekrar`;
}

function LineRow({ v }: { v: LineView }) {
  const navigate = useNavigate();
  const { mastery: m, line } = v;
  return (
    <button className="line-row" onClick={() => navigate(lineUrl(line.id))}>
      <Karo level={levelOf(m.percent)} />
      <span>
        <b>{openingName(line.name)}</b>
        <span className="small muted row" style={{ gap: 6 }}><Side color={line.color} />{m.known}/{m.total} biliniyor, {when(m.unseen === m.total ? undefined : m.nextDue)}</span>
      </span>
      <span className="pct num">%{m.percent}</span>
    </button>
  );
}

export function HomePage() {
  const { services, profile } = useApp();
  const { catalog, error } = useCatalog();
  const { views } = useStudyLines(catalog);
  const played = usePlayedOpenings(catalog);
  const cards = useLiveQuery(async () => (profile ? (await services.repos.cards.due(profile.id, Date.now())).length : 0), [profile?.id]);

  if (error) return <div className="page"><ErrorState title="Açılış veritabanı yüklenemedi." detail={error} action={<button onClick={() => location.reload()}>Yeniden dene</button>} /></div>;
  if (!views || !catalog) return <div className="page"><LoadingState what="Karolar diziliyor" /></div>;

  const due = views.filter((v) => v.mastery.due > 0 || v.mastery.unseen > 0).sort((a, b) => b.mastery.due - a.mastery.due || a.mastery.percent - b.mastery.percent);
  const reviews = views.filter((v) => v.mastery.due > 0);
  const dueMoves = views.reduce((s, v) => s + v.mastery.due, 0);
  const best = views.filter((v) => v.mastery.percent >= 45).sort((a, b) => b.mastery.percent - a.mastery.percent).slice(0, 5);
  const weak = views.filter((v) => v.mastery.percent < 70 && !best.includes(v)).sort((a, b) => a.mastery.percent - b.mastery.percent).slice(0, 5);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{profile?.name} için çini duvarı</h1>
          <p>
            {views.length === 0
              ? 'Her açılış bir karo. Çalıştıkça ham bisküviden sırlı çiniye dönüşür; unuttukça rengi solar.'
              : dueMoves > 0
                ? `${reviews.length} açılışta ${dueMoves} hamle tekrar bekliyor.`
                : due.length > 0 ? `Tekrar bekleyen hamle yok. ${due.length} açılışta öğrenilecek yeni hamle var.` : 'Bugünlük tekrar bitti. Duvar yerli yerinde.'}
          </p>
        </div>
        <span className="spacer" />
        {due.length > 0 && <Link className="btn primary big" to="/study?queue=due"><Icon name="play" />{reviews.length ? 'Tekrara başla' : 'Yeni hamleleri öğren'}</Link>}
      </header>

      {views.length === 0 ? <Starters catalog={catalog} /> : <Wall views={views} />}

      {views.length > 0 && (
        <section className="mastery-cols" aria-label="Ustalık durumu">
          <div><h2>Tekrar zamanı</h2>{reviews.slice(0, 5).map((v) => <LineRow key={v.line.id} v={v} />)}{!reviews.length && <p className="muted small section">Şu an tekrar bekleyen açılış yok.</p>}</div>
          <div><h2>Zayıf kalanlar</h2>{weak.map((v) => <LineRow key={v.line.id} v={v} />)}{!weak.length && <p className="muted small section">%70'in altında açılışın kalmadı.</p>}</div>
          <div><h2>En iyi bildiklerin</h2>{best.map((v) => <LineRow key={v.line.id} v={v} />)}{!best.length && <p className="muted small section">%45'i geçen ilk açılışın burada görünecek.</p>}</div>
        </section>
      )}

      <section>
        <div className="row" style={{ alignItems: 'baseline', borderBottom: '2px solid var(--text)', paddingBottom: 8 }}>
          <h2>Oyunlarında oynadıkların</h2>
          <span className="spacer" />
          {!!cards && <Link to="/training">{cards} oyun hatası antrenman bekliyor</Link>}
        </div>
        {!played ? <LoadingState what="Oyunların açılışlara bağlanıyor" /> : played.length === 0 ? (
          <p className="muted section">Henüz oyun yok. <Link to="/games">Oyunlarını getir</Link>; hangi açılışta kaybettiğin ve kitaptan nerede çıktığın burada görünsün.</p>
        ) : (
          played.slice(0, 10).map((p) => <PlayedRow key={p.key} p={p} catalog={catalog} views={views} />)
        )}
      </section>
    </div>
  );
}

function Wall({ views }: { views: LineView[] }) {
  const navigate = useNavigate();
  const [shown, setShown] = useState<LineView | undefined>();
  const v = shown ?? views.find((x) => x.mastery.due > 0) ?? views[0]!;
  const blanks = Math.max(0, 23 - views.length);
  return (
    <section aria-label="Çalıştığın açılışlar">
      <div className="wall">
        {views.map((x) => (
          <button key={x.line.id} className="wall-tile" aria-label={`${openingName(x.line.name)}, ${x.line.color === 'w' ? 'beyaz' : 'siyah'}, yüzde ${x.mastery.percent}${x.mastery.due ? ', tekrar zamanı' : ''}`}
            onMouseEnter={() => setShown(x)} onFocus={() => setShown(x)} onClick={() => navigate(lineUrl(x.line.id))}>
            <Karo level={levelOf(x.mastery.percent)} />
            {x.mastery.due > 0 && <span className="due-flag" />}
          </button>
        ))}
        <button className="wall-tile add" onClick={() => navigate('/openings')}><Icon name="plus" />Açılış ekle</button>
        {Array.from({ length: blanks }, (_, i) => <span key={i} className="wall-tile blank"><Karo level={0} /></span>)}
      </div>
      <div className="wall-caption">
        <Side color={v.line.color} />
        <b>{openingName(v.line.name)}</b>
        <span className="num">%{v.mastery.percent}</span>
        <span className="muted small">{LEVELS[levelOf(v.mastery.percent)]!.name} aşaması, {when(v.mastery.unseen === v.mastery.total ? undefined : v.mastery.nextDue)}</span>
      </div>
    </section>
  );
}

function Starters({ catalog }: { catalog: OpeningCatalog }) {
  const add = useAddLine(catalog);
  const navigate = useNavigate();
  return (
    <section>
      <div className="wall" aria-hidden>{Array.from({ length: 12 }, (_, i) => <span key={i} className="wall-tile blank"><Karo level={0} /></span>)}</div>
      <div className="row" style={{ marginTop: 'var(--space-5)', justifyContent: 'space-between' }}>
        <h2>İlk karonu seç</h2>
        <Link to="/openings">Tüm açılışlara bak ({catalog.openings.length})</Link>
      </div>
      {STARTERS.map(([moves, color]) => {
        const node = catalog.find(moves)!;
        return (
          <button key={moves.join('') + color} className="line-row" onClick={() => void add(node.id, color).then((id) => id && navigate(lineUrl(id)))}>
            <Karo level={1} />
            <span><b>{openingName(catalog.nameAt(node.id)!.name)}</b><span className="small muted">{color === 'w' ? 'Beyazla' : 'Siyahla'}: <span className="mono">{catalog.path(node.id).map((n) => n.san).join(' ')}</span></span></span>
            <Icon name="play" />
          </button>
        );
      })}
    </section>
  );
}

function PlayedRow({ p, catalog, views }: { p: PlayedOpening; catalog: OpeningCatalog; views: LineView[] }) {
  const add = useAddLine(catalog);
  const navigate = useNavigate();
  const lines = views.filter((v) => v.line.color === p.color && v.opening?.family === p.family);
  // Çalışılacak yer: kitaptan çıktığın pozisyon; hiç çıkmadıysan son oyunda ulaşılan pozisyon
  const node = catalog.find(p.exit?.bookMoves ?? p.traces[0]!.bookMoves)!;
  const book = catalog.children(node.id).slice(0, 3).map((c) => c.san).join(', ');
  const covered = lines.some((v) => catalog.moves(node.id).every((m, i) => v.line.moves[i] === m));
  const exitNo = p.exit && Math.ceil(p.exit.ply / 2);
  const target = p.exit?.gameId ?? p.traces.find((t) => t.outcome === 'loss')?.gameId ?? p.traces[0]!.gameId;
  return (
    <div className="opening-row">
      <span className="row" style={{ flexWrap: 'nowrap' }}><Side color={p.color} /><span><b>{openingName(p.family)}</b><br /><span className="small muted">{lines.length ? `Ustalık %${familyMastery(lines.map((l) => l.mastery))}, ${lines.length} hat` : 'Çalışmada değil'}</span></span></span>
      <span><WdlBar w={p.wins} d={p.draws} l={p.losses} /><br /><span className="small muted num">{p.games} oyun, {p.losses} yenilgi</span></span>
      <span className="small">
        {p.exit
          ? <>{exitNo}. hamlede <b className="mono">{p.exit.san}</b> ile kitaptan çıktın{p.exit.times > 1 && ` (${p.exit.times} kez)`}{p.exit.losses > 0 && `, ${p.exit.losses} yenilgi`}. {book && <>Kitapta: <span className="mono">{book}</span></>}</>
          : <span className="muted">{p.traces[0]!.left ? <>Son oyunda rakip {Math.ceil(p.traces[0]!.left.ply / 2)}. hamlede <span className="mono">{p.traces[0]!.left.san}</span> ile kitaptan çıktı.</> : 'Oyunların kitap içinde kaldı.'}</span>}
      </span>
      <span className="row" style={{ justifyContent: 'flex-end' }}>
        <Link className="btn sm ghost" to={`/games/${encodeURIComponent(target)}${p.exit ? `?ply=${p.exit.ply}` : ''}`}>Oyunu aç</Link>
        {covered
          ? <span className="badge good"><Icon name="check" size={13} />Çalışmada</span>
          : <button className="sm" onClick={() => void add(node.id, p.color, target).then((id) => id && navigate(lineUrl(id)))}><Icon name="plus" size={15} />Hattı çalışmaya ekle</button>}
      </span>
    </div>
  );
}
