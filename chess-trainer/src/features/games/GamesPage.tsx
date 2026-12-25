import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp, useJobs, useSyncState } from '@/app/AppContext';
import { pgnToGames } from '@/application/importGames';
import type { Color, GameRecord, TimeClass, UserOutcome } from '@/domain/types';
import { OUTCOME_LABEL, TIME_CLASS_LABEL } from '@/i18n/tr';
import { simplifyOpeningName } from '@/domain/openings/repertoire';
import { openingName } from '@/i18n/openingNames.tr';
import { Modal, Progress, Segmented, Side } from '@/ui/components/Common';
import { Icon } from '@/ui/components/Icon';
import { EmptyState, LoadingState } from '@/ui/components/States';

/** Son kontrolün sonucu. Kendiliğinden yapılan kontrollerde hata sessizce, tek satırda söylenir. */
function SyncStatus({ profileId }: { profileId: string }) {
  const { settings } = useApp();
  const { busy, progress, results } = useSyncState();
  const last = results[profileId];
  if (busy === profileId && progress && progress.total > 1) {
    return <div className="stack" role="status"><span className="small">{progress.archive.split('/').slice(-2).reverse().join('/')} indiriliyor, {progress.index}/{progress.total} ay, {progress.added} yeni oyun</span><Progress value={progress.index} total={progress.total} /></div>;
  }
  if (!last) return null;
  if (last.error && last.manual) return <div className="notice bad" role="status">Oyunlar getirilemedi: {last.error}</div>;
  if (last.added || last.manual) return <div className="notice good" role="status">{last.added ? `${last.added} yeni oyun eklendi.` : 'Yeni oyun yok. Az önce bitirdiğin oyunu Chess.com gecikmeli yayımlayabilir.'}</div>;
  const time = new Date(last.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return <p className="small muted" role="status">{last.error ? `Saat ${time} kontrolünde Chess.com'a ulaşılamadı, yeniden denenecek.` : `Chess.com ${time} itibarıyla kontrol edildi, yeni oyun yok.`}{settings.autoSync ? '' : ' Otomatik getirme Ayarlar\'da kapalı.'}</p>;
}

function PgnImportModal({ onClose }: { onClose: () => void }) {
  const { services, profile } = useApp();
  const [text, setText] = useState('');
  const [color, setColor] = useState<Color>('w');
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  if (!profile) return null;
  const doImport = async () => {
    const { games, errors } = pgnToGames(text, profile, color);
    const added = await services.repos.games.upsertMany(games);
    setMsg({ text: errors ? `${added} oyun eklendi, ${errors} oyun okunamadı. Okunamayanlarda başlık satırlarını ve hamleleri kontrol et.` : `${added} oyun eklendi.`, bad: errors > 0 });
    if (!errors) setText('');
  };
  return (
    <Modal title="PGN ekle" onClose={onClose}>
      <p className="muted small">Bir veya birden çok oyunu yapıştır. Adın eşleşirse rengin kendiliğinden bulunur.</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="PGN metni" placeholder={'[White "..."]\n[Black "..."]\n\n1. e4 e5 2. Nf3 ...'} />
      {msg && <div className={`notice ${msg.bad ? 'warn' : 'good'}`} role="status">{msg.text}</div>}
      <div className="row">
        <span className="small">Adım eşleşmezse rengim</span>
        <Segmented label="Rengim" value={color} onChange={setColor} options={[['w', 'Beyaz'], ['b', 'Siyah']]} />
        <span className="spacer" />
        <button className="primary" onClick={() => void doImport()} disabled={!text.trim()}>Oyunları ekle</button>
      </div>
    </Modal>
  );
}

export function GamesPage() {
  const { services, profile } = useApp();
  const navigate = useNavigate();
  const jobs = useJobs();
  const busy = useSyncState().busy !== undefined;
  const canSync = !!profile?.chessComUsername;
  const games = useLiveQuery(() => (profile ? services.repos.games.byProfile(profile.id) : []), [profile?.id]);
  const [color, setColor] = useState<'' | Color>('');
  const [outcome, setOutcome] = useState<'' | UserOutcome>('');
  const [timeClass, setTimeClass] = useState<'' | TimeClass>('');
  const [query, setQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const list = useMemo(() => games ?? [], [games]);
  const filtered = useMemo(() => {
    const q = query.toLocaleLowerCase('tr');
    return list.filter((g) =>
      (!color || g.userColor === color) && (!outcome || g.outcome === outcome) && (!timeClass || g.timeClass === timeClass) &&
      (!q || `${g.white} ${g.black} ${g.openingName ?? ''} ${openingName(g.openingName ?? '')} ${g.eco ?? ''}`.toLocaleLowerCase('tr').includes(q)));
  }, [list, color, outcome, timeClass, query]);

  const analyzed = list.filter((g) => g.accuracy !== undefined);
  const score = list.length ? Math.round((list.reduce((s, g) => s + (g.outcome === 'win' ? 1 : g.outcome === 'draw' ? 0.5 : 0), 0) / list.length) * 100) : 0;
  const acc = analyzed.length ? Math.round(analyzed.reduce((s, g) => s + g.accuracy!, 0) / analyzed.length) : undefined;
  const waiting = filtered.filter((g) => !g.analyzedDepth && !jobs.queued.includes(g.id) && jobs.running?.gameId !== g.id);
  const batch = Math.min(10, waiting.length);

  if (!games) return <LoadingState what="Oyunların okunuyor" />;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Oyunlar</h1>
          <p>{list.length === 0 ? 'Oyunlarını ekle; analiz, açılış ve antrenman buradan beslenir.' : `${list.length} oyunda puanın %${score}${acc !== undefined ? `, analiz edilen ${analyzed.length} oyunda ortalama isabetin %${acc}` : ''}.`}</p>
        </div>
        <span className="spacer" />
        <button onClick={() => setImportOpen(true)}><Icon name="upload" size={17} />PGN ekle</button>
        {canSync
          ? <button className="primary" onClick={() => void services.sync.sync(profile!.id, true)} disabled={busy}><Icon name="sync" size={17} />{busy ? 'Getiriliyor…' : 'Yeni oyunları getir'}</button>
          : <Link className="btn primary" to="/settings">Chess.com adını gir</Link>}
      </header>

      {profile && canSync && <SyncStatus profileId={profile.id} />}
      {jobs.lastError && <div className="notice bad" role="alert">Son analiz tamamlanamadı: {jobs.lastError}</div>}

      {list.length === 0 ? (
        <EmptyState title="Henüz oyun yok" action={<button className="primary" onClick={() => setImportOpen(true)}>PGN yapıştır</button>}>Ayarlar'a Chess.com kullanıcı adını yazarsan oyunların tek düğmeyle gelir. İstersen PGN de yapıştırabilirsin.</EmptyState>
      ) : (
        <section className="stack">
          <div className="row">
            <input placeholder="Rakip veya açılış ara" aria-label="Rakip veya açılış ara" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: 220 }} />
            <Segmented label="Renk" value={color} onChange={setColor} options={[['', 'İki renk'], ['w', 'Beyaz'], ['b', 'Siyah']]} />
            <Segmented label="Sonuç" value={outcome} onChange={setOutcome} options={[['', 'Hepsi'], ['win', 'Galibiyet'], ['loss', 'Yenilgi'], ['draw', 'Beraberlik']]} />
            <select value={timeClass} aria-label="Süre" onChange={(e) => setTimeClass(e.target.value as never)}>
              <option value="">Tüm süreler</option>
              {(['bullet', 'blitz', 'rapid', 'daily'] as const).map((t) => <option key={t} value={t}>{TIME_CLASS_LABEL[t]}</option>)}
            </select>
            <span className="spacer" />
            {batch > 0 && <button onClick={() => services.jobs.enqueue(waiting.slice(0, 10).map((g) => g.id))}>{batch} oyunu analiz et</button>}
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="Bu süzgece uyan oyun yok" action={<button onClick={() => { setColor(''); setOutcome(''); setTimeClass(''); setQuery(''); }}>Süzgeci temizle</button>} />
          ) : (
            <table>
              <thead><tr><th>Rakip</th><th>Sonuç</th><th>Açılış</th><th>Süre</th><th>Tarih</th><th style={{ textAlign: 'right' }}>İsabet</th></tr></thead>
              <tbody>
                {filtered.slice(0, 300).map((g) => (
                  <GameRow key={g.id} g={g} status={jobs.running?.gameId === g.id ? 'analiz ediliyor' : jobs.queued.includes(g.id) ? 'sırada' : undefined} onOpen={() => navigate(`/games/${encodeURIComponent(g.id)}`)} />
                ))}
              </tbody>
            </table>
          )}
          {filtered.length > 300 && <p className="small muted">İlk 300 oyun gösteriliyor, toplam {filtered.length}. Daraltmak için ara.</p>}
        </section>
      )}
      {importOpen && <PgnImportModal onClose={() => setImportOpen(false)} />}
    </div>
  );
}

function GameRow({ g, status, onOpen }: { g: GameRecord; status?: string; onOpen: () => void }) {
  const opp = g.userColor === 'w' ? { name: g.black, elo: g.blackElo } : { name: g.white, elo: g.whiteElo };
  const opening = simplifyOpeningName(g.openingName);
  return (
    <tr className="clickable" onClick={onOpen}>
      <td><span className="row" style={{ flexWrap: 'nowrap' }}><Side color={g.userColor} /><button className="link" style={{ color: 'inherit' }}>{opp.name}</button><span className="muted small num">{opp.elo ?? ''}</span></span></td>
      <td><span className={`badge ${g.outcome}`}>{OUTCOME_LABEL[g.outcome]}</span></td>
      <td>{opening ? openingName(opening) : g.eco ?? <span className="muted">bilinmiyor</span>}</td>
      <td className="small muted">{TIME_CLASS_LABEL[g.timeClass]}</td>
      <td className="small muted num">{new Date(g.playedAt).toLocaleDateString('tr-TR')}</td>
      <td className="num" style={{ textAlign: 'right' }}>{status ? <span className="small muted">{status}</span> : g.accuracy !== undefined ? <b className={g.accuracy >= 85 ? 'ok' : g.accuracy < 65 ? 'error' : ''}>%{Math.round(g.accuracy)}</b> : <span className="small muted">analiz yok</span>}</td>
    </tr>
  );
}
