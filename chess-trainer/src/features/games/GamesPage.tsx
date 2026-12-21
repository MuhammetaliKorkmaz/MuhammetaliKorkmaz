import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp, useJobs } from '@/app/AppContext';
import { syncChessCom, pgnToGames, type SyncProgress } from '@/application/importGames';
import type { Color, GameRecord, TimeClass, UserOutcome } from '@/domain/types';
import { OUTCOME_LABEL, TIME_CLASS_LABEL } from '@/i18n/tr';
import { simplifyOpeningName } from '@/domain/openings/repertoire';
import { Progress } from '@/ui/components/Explanation';
import { Icon } from '@/ui/components/Icon';
import { Modal } from '@/ui/components/Modal';

function useSync() {
  const { services, profile } = useApp();
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const sync = async () => {
    if (!profile) return;
    setBusy(true);
    setMsg(null);
    try {
      const { added } = await syncChessCom(profile, { client: services.chessCom, repos: services.repos }, setProgress);
      setMsg({ text: added ? `${added} yeni oyun eklendi.` : 'Yeni oyun yok, her şey güncel.' });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), error: true });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };
  return { sync, busy, progress, msg, canSync: !!profile?.chessComUsername };
}

function PgnImportModal({ onClose }: { onClose: () => void }) {
  const { services, profile } = useApp();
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
  return (
    <Modal title="PGN içe aktar" onClose={onClose}>
      <div className="stack">
        <span className="small muted">Bir veya birden çok oyunu PGN olarak yapıştır. Oyuncu adı eşleşirse rengin otomatik bulunur.</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={'[Event "..."]\n[White "..."]\n...\n\n1. e4 e5 2. Nf3 ...'} autoFocus />
        <div className="row">
          <span className="small muted">İsim eşleşmezse benim rengim:</span>
          <div className="segmented">
            <button className={color === 'w' ? 'on' : ''} onClick={() => setColor('w')}>Beyaz</button>
            <button className={color === 'b' ? 'on' : ''} onClick={() => setColor('b')}>Siyah</button>
          </div>
          <span className="spacer" />
          {msg && <span className="small ok">{msg}</span>}
          <button className="primary" onClick={() => void doImport()} disabled={!text.trim()}>İçe aktar</button>
        </div>
      </div>
    </Modal>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="segmented">
      {options.map(([v, label]) => (
        <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

export function GamesPage() {
  const { services, profile } = useApp();
  const navigate = useNavigate();
  const jobs = useJobs();
  const { sync, busy, progress, msg, canSync } = useSync();
  const games = useLiveQuery(() => (profile ? services.repos.games.byProfile(profile.id) : []), [profile?.id]);
  const [color, setColor] = useState<'' | Color>('');
  const [outcome, setOutcome] = useState<'' | UserOutcome>('');
  const [timeClass, setTimeClass] = useState<'' | TimeClass>('');
  const [query, setQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const list = games ?? [];
  const filtered = useMemo(
    () =>
      list.filter(
        (g) =>
          (!color || g.userColor === color) &&
          (!outcome || g.outcome === outcome) &&
          (!timeClass || g.timeClass === timeClass) &&
          (!query || `${g.white} ${g.black} ${g.openingName ?? ''} ${g.eco ?? ''}`.toLowerCase().includes(query.toLowerCase())),
      ),
    [list, color, outcome, timeClass, query],
  );

  const stats = useMemo(() => {
    const analyzed = list.filter((g) => g.accuracy !== undefined);
    const score = list.length ? Math.round(((list.filter((g) => g.outcome === 'win').length + list.filter((g) => g.outcome === 'draw').length / 2) / list.length) * 100) : 0;
    const acc = analyzed.length ? Math.round(analyzed.reduce((s, g) => s + g.accuracy!, 0) / analyzed.length) : undefined;
    return { total: list.length, analyzed: analyzed.length, score, acc };
  }, [list]);

  const unanalyzed = filtered.filter((g) => !g.analyzedDepth && !jobs.queued.includes(g.id) && jobs.running?.gameId !== g.id);
  const analyze = (n: number) => services.jobs.enqueue(unanalyzed.slice(0, n).map((g) => g.id));

  if (!games) return <div className="page muted">Yükleniyor…</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Oyunlarım</h1>
        <span className="sub">{profile?.chessComUsername ? `Chess.com: ${profile.chessComUsername}` : 'Chess.com kullanıcı adı girilmemiş'}</span>
        <span className="spacer" />
        <button onClick={() => setImportOpen(true)}><Icon name="upload" size={16} /> PGN ekle</button>
        <button className="primary" onClick={() => void sync()} disabled={busy || !canSync} title={canSync ? '' : "Ayarlar'dan Chess.com kullanıcı adını gir"}>
          <Icon name="sync" size={16} /> {busy ? 'Getiriliyor…' : 'Yeni oyunları getir'}
        </button>
      </div>

      {(progress || msg) && (
        <div className={`callout ${msg?.error ? 'warn' : ''} small`}>
          {progress ? (
            <div className="stack" style={{ gap: 6 }}>
              <span>Ay {progress.index}/{progress.total} indiriliyor ({progress.archive.split('/').slice(-2).join('/')}) — {progress.added} yeni oyun</span>
              <Progress value={progress.index} total={progress.total} />
            </div>
          ) : (
            msg?.text
          )}
        </div>
      )}

      <div className="kpis">
        <div className="kpi"><span className="value">{stats.total}</span><span className="label">Oyun</span></div>
        <div className="kpi"><span className="value">%{stats.score}</span><span className="label">Puan yüzdesi</span></div>
        <div className="kpi"><span className="value">{stats.acc !== undefined ? `%${stats.acc}` : '—'}</span><span className="label">Ortalama isabet</span></div>
        <div className="kpi">
          <span className="value">{stats.analyzed}<span className="small muted"> / {stats.total}</span></span>
          <span className="label">Analiz edildi</span>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="row" style={{ position: 'relative' }}>
            <input placeholder="Rakip veya açılış ara…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: 220, paddingLeft: 32 }} />
            <span style={{ position: 'absolute', left: 10, top: 9, color: 'var(--muted)' }}><Icon name="search" size={16} /></span>
          </div>
          <Segmented value={color} onChange={setColor} options={[['', 'Tümü'], ['w', 'Beyaz'], ['b', 'Siyah']]} />
          <Segmented value={outcome} onChange={setOutcome} options={[['', 'Tümü'], ['win', 'Galibiyet'], ['loss', 'Yenilgi'], ['draw', 'Beraberlik']]} />
          <select value={timeClass} onChange={(e) => setTimeClass(e.target.value as never)}>
            <option value="">Tüm süreler</option>
            {(['bullet', 'blitz', 'rapid', 'daily'] as const).map((t) => <option key={t} value={t}>{TIME_CLASS_LABEL[t]}</option>)}
          </select>
          <span className="spacer" />
          <button className="sm" disabled={!unanalyzed.length} onClick={() => analyze(10)}><Icon name="bolt" size={15} /> 10 oyunu analiz et</button>
          <button className="sm ghost" disabled={!unanalyzed.length} onClick={() => analyze(50)}>50</button>
        </div>
        {filtered.length === 0 ? (
          <div className="empty">
            <span className="big">♟</span>
            {list.length === 0 ? (
              <>
                <span>Henüz oyun yok.</span>
                <span className="small">Chess.com'dan oyunlarını getir veya PGN yapıştır.</span>
              </>
            ) : (
              <span>Filtreye uyan oyun yok.</span>
            )}
          </div>
        ) : (
          <table>
            <thead>
              <tr><th style={{ width: 6, padding: 0 }} /><th>Rakip</th><th>Sonuç</th><th>Açılış</th><th>Süre</th><th>Tarih</th><th style={{ textAlign: 'right' }}>İsabet</th></tr>
            </thead>
            <tbody>
              {filtered.slice(0, 300).map((g) => (
                <GameRow key={g.id} g={g} status={jobs.running?.gameId === g.id ? 'running' : jobs.queued.includes(g.id) ? 'queued' : undefined} onOpen={() => navigate(`/games/${encodeURIComponent(g.id)}`)} />
              ))}
            </tbody>
          </table>
        )}
        {filtered.length > 300 && <div className="card-pad small muted">İlk 300 oyun gösteriliyor ({filtered.length} toplam).</div>}
      </div>
      {importOpen && <PgnImportModal onClose={() => setImportOpen(false)} />}
    </div>
  );
}

function GameRow({ g, status, onOpen }: { g: GameRecord; status?: 'running' | 'queued'; onOpen: () => void }) {
  const opp = g.userColor === 'w' ? { name: g.black, elo: g.blackElo } : { name: g.white, elo: g.whiteElo };
  const stripe = g.outcome === 'win' ? 'var(--win)' : g.outcome === 'loss' ? 'var(--loss)' : 'var(--draw)';
  return (
    <tr className="clickable" onClick={onOpen}>
      <td style={{ padding: 0, width: 4, background: stripe }} />
      <td>
        <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
          <span className="piece-dot" style={{ background: g.userColor === 'w' ? '#eef0f3' : '#1c2029' }} title={g.userColor === 'w' ? 'Beyazla oynadın' : 'Siyahla oynadın'} />
          <b style={{ fontWeight: 600 }}>{opp.name}</b>
          <span className="muted small">{opp.elo ?? ''}</span>
        </div>
      </td>
      <td><span className={`badge ${g.outcome}`}>{OUTCOME_LABEL[g.outcome]}</span></td>
      <td className="small" style={{ color: 'var(--text-2)', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {simplifyOpeningName(g.openingName) ?? g.eco ?? '—'}
      </td>
      <td className="small muted">{TIME_CLASS_LABEL[g.timeClass]}</td>
      <td className="small muted">{new Date(g.playedAt).toLocaleDateString('tr-TR')}</td>
      <td style={{ textAlign: 'right' }}>
        {status === 'running' ? (
          <span className="small muted">analiz ediliyor…</span>
        ) : status === 'queued' ? (
          <span className="small muted">kuyrukta</span>
        ) : g.accuracy !== undefined ? (
          <b style={{ color: g.accuracy >= 85 ? 'var(--win)' : g.accuracy >= 70 ? 'var(--text)' : 'var(--mistake)' }}>%{Math.round(g.accuracy)}</b>
        ) : g.analyzedDepth ? (
          <span className="small muted">✓</span>
        ) : (
          <span className="small muted">—</span>
        )}
      </td>
    </tr>
  );
}
