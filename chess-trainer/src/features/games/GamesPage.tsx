import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp, useJobs } from '@/app/AppContext';
import { syncChessCom, pgnToGames, type SyncProgress } from '@/application/importGames';
import type { Color, GameRecord, TimeClass, UserOutcome } from '@/domain/types';
import { OUTCOME_LABEL, TIME_CLASS_LABEL } from '@/i18n/tr';
import { simplifyOpeningName } from '@/domain/openings/repertoire';
import { Progress } from '@/ui/components/Explanation';

function SyncPanel() {
  const { services, profile } = useApp();
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const sync = async () => {
    if (!profile) return;
    setBusy(true);
    setMsg('');
    try {
      const { added } = await syncChessCom(profile, { client: services.chessCom, repos: services.repos }, setProgress);
      setMsg(`${added} yeni oyun eklendi.`);
    } catch (e) {
      setMsg(`Hata: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <button className="primary" onClick={() => void sync()} disabled={busy || !profile?.chessComUsername}>
          {busy ? 'Senkronize ediliyor…' : 'Chess.com oyunlarını getir'}
        </button>
        {!profile?.chessComUsername && <span className="muted small">Ayarlar'dan Chess.com kullanıcı adını gir.</span>}
        {msg && <span className="small">{msg}</span>}
      </div>
      {progress && (
        <div className="small muted">
          Ay {progress.index}/{progress.total} ({progress.archive.split('/').slice(-2).join('/')}) — {progress.added} yeni oyun
          <Progress value={progress.index} total={progress.total} />
        </div>
      )}
    </div>
  );
}

function PgnImport() {
  const { services, profile } = useApp();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [color, setColor] = useState<Color>('w');
  const [msg, setMsg] = useState('');
  if (!profile) return null;
  const doImport = async () => {
    const { games, errors } = pgnToGames(text, profile, color);
    const added = await services.repos.games.upsertMany(games);
    setMsg(`${added} oyun eklendi${errors ? `, ${errors} oyun okunamadı` : ''}.`);
    setText('');
  };
  if (!open) return <button onClick={() => setOpen(true)}>PGN yapıştır</button>;
  return (
    <div className="panel stack">
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Bir veya birden çok PGN yapıştır…" />
      <div className="row">
        <label className="inline">
          İsim eşleşmezse benim rengim:
          <select value={color} onChange={(e) => setColor(e.target.value as Color)}>
            <option value="w">Beyaz</option>
            <option value="b">Siyah</option>
          </select>
        </label>
        <button className="primary" onClick={() => void doImport()} disabled={!text.trim()}>İçe aktar</button>
        <button className="ghost" onClick={() => setOpen(false)}>Kapat</button>
        {msg && <span className="small">{msg}</span>}
      </div>
    </div>
  );
}

function AnalysisStatus() {
  const { services } = useApp();
  const jobs = useJobs();
  if (!jobs.running && !jobs.queued.length && !jobs.lastError) return null;
  return (
    <div className="panel small stack" style={{ gap: 6 }}>
      {jobs.running && (
        <>
          <div>
            Analiz ediliyor: hamle {jobs.running.progress.done}/{jobs.running.progress.total} · kuyrukta {jobs.queued.length} oyun ·{' '}
            {jobs.newCards} yeni antrenman kartı
          </div>
          <Progress value={jobs.running.progress.done} total={jobs.running.progress.total} />
          <div><button className="ghost" onClick={() => services.jobs.cancelAll()}>Durdur</button></div>
        </>
      )}
      {jobs.lastError && <div className="error">Son hata: {jobs.lastError}</div>}
    </div>
  );
}

export function GamesPage() {
  const { services, profile } = useApp();
  const navigate = useNavigate();
  const games = useLiveQuery(() => (profile ? services.repos.games.byProfile(profile.id) : []), [profile?.id]) ?? [];
  const [color, setColor] = useState<'' | Color>('');
  const [outcome, setOutcome] = useState<'' | UserOutcome>('');
  const [timeClass, setTimeClass] = useState<'' | TimeClass>('');
  const [onlyUnanalyzed, setOnlyUnanalyzed] = useState(false);

  const filtered = useMemo(
    () =>
      games.filter(
        (g) =>
          (!color || g.userColor === color) &&
          (!outcome || g.outcome === outcome) &&
          (!timeClass || g.timeClass === timeClass) &&
          (!onlyUnanalyzed || !g.analyzedDepth),
      ),
    [games, color, outcome, timeClass, onlyUnanalyzed],
  );

  const analyzeVisible = (n: number) =>
    services.jobs.enqueue(filtered.filter((g) => !g.analyzedDepth).slice(0, n).map((g) => g.id));

  const opponent = (g: GameRecord) => (g.userColor === 'w' ? `${g.black} (${g.blackElo ?? '?'})` : `${g.white} (${g.whiteElo ?? '?'})`);

  return (
    <div className="stack">
      <h1>{profile?.name} — Oyunlar</h1>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <SyncPanel />
        <PgnImport />
      </div>
      <AnalysisStatus />
      <div className="row">
        <select value={color} onChange={(e) => setColor(e.target.value as never)}>
          <option value="">Tüm renkler</option>
          <option value="w">Beyazla</option>
          <option value="b">Siyahla</option>
        </select>
        <select value={outcome} onChange={(e) => setOutcome(e.target.value as never)}>
          <option value="">Tüm sonuçlar</option>
          {(['win', 'loss', 'draw'] as const).map((o) => <option key={o} value={o}>{OUTCOME_LABEL[o]}</option>)}
        </select>
        <select value={timeClass} onChange={(e) => setTimeClass(e.target.value as never)}>
          <option value="">Tüm süreler</option>
          {(['bullet', 'blitz', 'rapid', 'daily'] as const).map((t) => <option key={t} value={t}>{TIME_CLASS_LABEL[t]}</option>)}
        </select>
        <label className="inline"><input type="checkbox" checked={onlyUnanalyzed} onChange={(e) => setOnlyUnanalyzed(e.target.checked)} /> Sadece analiz edilmemiş</label>
        <span className="spacer" style={{ flex: 1 }} />
        <button onClick={() => analyzeVisible(10)}>Listedeki 10 oyunu analiz et</button>
        <button onClick={() => analyzeVisible(50)}>50 oyunu analiz et</button>
      </div>
      <div className="panel">
        {filtered.length === 0 ? (
          <p className="muted">Henüz oyun yok. Chess.com'dan getir veya PGN yapıştır.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Tarih</th><th>Renk</th><th>Rakip</th><th>Sonuç</th><th>Açılış</th><th>Süre</th><th>Analiz</th></tr>
            </thead>
            <tbody>
              {filtered.slice(0, 300).map((g) => (
                <tr key={g.id} className="clickable" onClick={() => navigate(`/games/${encodeURIComponent(g.id)}`)}>
                  <td className="small">{new Date(g.playedAt).toLocaleDateString('tr-TR')}</td>
                  <td>{g.userColor === 'w' ? '⚪' : '⚫'}</td>
                  <td>{opponent(g)}</td>
                  <td><span className={`badge ${g.outcome}`}>{OUTCOME_LABEL[g.outcome]}</span></td>
                  <td className="small">{simplifyOpeningName(g.openingName) ?? g.eco ?? '—'}</td>
                  <td className="small">{TIME_CLASS_LABEL[g.timeClass]}</td>
                  <td className="small">{g.analyzedDepth ? `✓ d${g.analyzedDepth}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {filtered.length > 300 && <p className="muted small">İlk 300 oyun gösteriliyor ({filtered.length} toplam).</p>}
      </div>
    </div>
  );
}
