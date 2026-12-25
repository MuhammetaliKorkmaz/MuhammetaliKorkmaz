import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { THEMES, type Theme, type ThemeId } from '@/design/tokens';
import { setTheme, useThemeChoice, type ThemeChoice } from '@/design/theme';
import { playSound, setSoundPrefs, useSoundPrefs } from '@/audio/player';
import type { SoundName } from '@/audio/kit';
import { Karo } from '@/ui/components/Karo';
import { PieceArt } from '@/ui/board/Piece';
import { useApp } from '@/app/AppContext';
import type { Profile } from '@/domain/types';
import { exportBackup, importBackup, type BackupFile } from '@/storage/backup';

function Welcome() {
  return (
    <header className="row" style={{ gap: 'var(--space-5)', flexWrap: 'nowrap', alignItems: 'center' }}>
      <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 76px)' }}>{[4, 3, 2, 1].map((l) => <Karo key={l} level={l} size={76} />)}</span>
      <div>
        <h1>Kim çalışacak?</h1>
        <p style={{ marginTop: 10, color: 'var(--text-2)', maxWidth: '52ch' }}>
          Kendine (ve kardeşine) bir oyuncu ekle. Chess.com kullanıcı adını yazarsan oyunların da gelir. Her oyuncunun oyunları, kartları ve çini duvarı ayrı tutulur.
        </p>
      </div>
    </header>
  );
}

function AppearanceSection() {
  const choice = useThemeChoice();
  const options: [ThemeChoice, string, string, Theme][] = [
    ...(Object.entries(THEMES) as [ThemeId, Theme][]).map(([id, t]) => [id, t.label, t.description, t] as [ThemeChoice, string, string, Theme]),
    ['system', 'Sisteme uy', 'Bilgisayarın açık/koyu ayarını izler', THEMES.sir],
  ];
  return (
    <section className="stack" style={{ borderTop: '2px solid var(--text)', paddingTop: 14 }}>
      <h2>Görünüm</h2>
      <div className="row" role="radiogroup" aria-label="Tema" style={{ alignItems: 'stretch' }}>
        {options.map(([id, label, description, t]) => (
          <button key={id} role="radio" aria-checked={choice === id} onClick={() => setTheme(id)}
            style={{ display: 'grid', gap: 8, justifyItems: 'start', padding: 12, width: 218, whiteSpace: 'normal', textAlign: 'left', borderWidth: 2, borderColor: choice === id ? 'var(--action)' : 'var(--line)' }}>
            {id === 'system' ? (
              <span style={{ display: 'flex' }}>{Object.values(THEMES).slice(0, 2).map((x) => <i key={x.label} style={{ width: 88, height: 44, background: x.colors.ground, boxShadow: `inset 0 -14px ${x.colors.action}` }} />)}</span>
            ) : (
              <span style={{ display: 'flex', background: t.colors.ground, padding: '0 0 0 44px' }}>
                {([['n', 'w'], ['q', 'b'], ['p', 'w']] as const).map(([type, color], i) => <i key={type} style={{ width: 44, height: 44, background: i % 2 ? t.colors['sq-light'] : t.colors['sq-dark'] }}><PieceArt type={type} color={color} /></i>)}
              </span>
            )}
            <span>{label}</span><span className="small muted" style={{ fontWeight: 400 }}>{description}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

const SAMPLES: [SoundName, string][] = [['move', 'Hamle'], ['capture', 'Alma'], ['check', 'Şah'], ['castle', 'Rok'], ['promotion', 'Terfi'], ['gameEnd', 'Oyun sonu'], ['correct', 'Doğru'], ['wrong', 'Yanlış'], ['levelUp', 'Ustalık artışı']];

function SoundSection() {
  const { muted, volume } = useSoundPrefs();
  return (
    <section className="stack" style={{ borderTop: '2px solid var(--text)', paddingTop: 14 }}>
      <h2>Ses</h2>
      <div className="row" style={{ gap: 'var(--space-5)' }}>
        <label className="field">Ses düzeyi (%{volume})
          <input type="range" min={0} max={100} step={5} value={volume} disabled={muted} style={{ width: 240 }} onChange={(e) => setSoundPrefs({ volume: Number(e.target.value) })} onPointerUp={() => playSound('move')} onKeyUp={() => playSound('move')} />
        </label>
        <label className="row"><input type="checkbox" checked={muted} onChange={(e) => setSoundPrefs({ muted: e.target.checked })} />Sessiz</label>
      </div>
      <div className="row" aria-label="Sesleri dinle">{SAMPLES.map(([name, label]) => <button key={name} className="sm" disabled={muted || volume === 0} onClick={() => playSound(name)}>{label}</button>)}</div>
    </section>
  );
}

function ProfilesSection() {
  const { services, profiles, profile, setActiveProfile } = useApp();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');

  const add = async () => {
    if (!name.trim()) return;
    const p: Profile = {
      id: crypto.randomUUID(),
      name: name.trim(),
      chessComUsername: username.trim() || undefined,
      syncedArchives: [],
      createdAt: Date.now(),
    };
    await services.repos.profiles.put(p);
    await setActiveProfile(p.id);
    setName('');
    setUsername('');
  };

  return (
    <section className="stack" style={{ borderTop: '2px solid var(--text)', paddingTop: 14 }}>
      <h2>Oyuncular</h2>
      <p className="muted small">Her oyuncunun (sen ve kardeşin) oyunları, analizleri ve antrenman kartları ayrı tutulur.</p>
      {profiles.length > 0 && (
        <table>
          <thead>
            <tr><th>İsim</th><th>Chess.com kullanıcı adı</th><th>Son senkron</th><th /></tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td><span className="row"><b>{p.name}</b> {p.id === profile?.id && <span className="badge good">etkin</span>}</span></td>
                <td>
                  <input
                    defaultValue={p.chessComUsername}
                    placeholder="kullanıcı adı" aria-label={`${p.name} için Chess.com kullanıcı adı`}
                    onBlur={(e) => void services.repos.profiles.update(p.id, { chessComUsername: e.target.value.trim() || undefined })}
                  />
                </td>
                <td className="muted small">{p.lastSyncAt ? new Date(p.lastSyncAt).toLocaleString('tr-TR') : 'henüz yok'}</td>
                <td>
                  <button
                    className="sm danger"
                    onClick={() => {
                      if (confirm(`${p.name} ve tüm verileri silinsin mi?`)) void services.repos.profiles.remove(p.id);
                    }}
                  >
                    Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="row">
        <input placeholder="İsim (ör. Ali)" aria-label="İsim" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Chess.com kullanıcı adı (isteğe bağlı)" aria-label="Chess.com kullanıcı adı" size={34} value={username} onChange={(e) => setUsername(e.target.value)} />
        <button className="primary" onClick={() => void add()} disabled={!name.trim()}>Oyuncu ekle</button>
      </div>
    </section>
  );
}

function AnalysisSection() {
  const { settings, updateSettings } = useApp();
  return (
    <section className="stack" style={{ borderTop: '2px solid var(--text)', paddingTop: 14 }}>
      <h2>Analiz</h2>
      <label className="row">
        <input type="checkbox" checked={settings.autoSync} onChange={(e) => void updateSettings({ autoSync: e.target.checked })} />
        Yeni Chess.com oyunlarımı kendiliğinden getir ve analiz et
      </label>
      <div className="row">
        <label className="field">
          Motor derinliği ({settings.analysisDepth})
          <input type="range" min={8} max={22} value={settings.analysisDepth} onChange={(e) => void updateSettings({ analysisDepth: Number(e.target.value) })} />
        </label>
        <label className="field">
          Gösterilen aday sayısı
          <select value={settings.multiPv} onChange={(e) => void updateSettings({ multiPv: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="field">
          Açılış kaç yarım hamle sürsün
          <input type="number" min={8} max={40} value={settings.openingPlyLimit} onChange={(e) => void updateSettings({ openingPlyLimit: Number(e.target.value) })} />
        </label>
      </div>
      <p className="muted small">Derinlik arttıkça analiz daha doğru ama daha yavaş olur. 14 iyi bir başlangıç.</p>
    </section>
  );
}

function LichessSection() {
  const { settings, updateSettings } = useApp();
  return (
    <section className="stack" style={{ borderTop: '2px solid var(--text)', paddingTop: 14 }}>
      <h2>Lichess (açılış kitabı)</h2>
      <label className="field">
        Kişisel erişim tokeni (isteğe bağlı; açılış veritabanı yanıt vermezse gerekir)
        <input type="password" style={{ width: 360 }} value={settings.lichessToken ?? ''} onChange={(e) => void updateSettings({ lichessToken: e.target.value || undefined })} />
      </label>
      <p className="muted small">lichess.org → Tercihler → API erişim tokenleri bölümünden, izin seçmeden oluşturabilirsin.</p>
    </section>
  );
}

function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');

  const download = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `satranc-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const upload = async (file: File) => {
    try {
      await importBackup(JSON.parse(await file.text()) as BackupFile);
      setMsg('Yedek yüklendi.');
    } catch (e) {
      setMsg(`Yedek yüklenemedi: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <section className="stack" style={{ borderTop: '2px solid var(--text)', paddingTop: 14 }}>
      <h2>Yedekleme</h2>
      <p className="muted small">Tüm veriler bu bilgisayarda (tarayıcının yerel veritabanında) tutulur. Başka bilgisayara taşımak veya yedeklemek için dosyaya aktar.</p>
      <div className="row">
        <button onClick={() => void download()}>Yedeği indir</button>
        <button onClick={() => fileRef.current?.click()}>Yedekten yükle</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
        {msg && <span className="small">{msg}</span>}
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { profiles, loaded } = useApp();
  const first = loaded && profiles.length === 0;
  return (
    <div className="page narrow">
      {first ? <Welcome /> : <header className="page-head"><h1>Ayarlar</h1><span className="spacer" /><Link className="btn primary" to="/">Panoya git</Link></header>}
      <ProfilesSection />
      <AppearanceSection />
      <SoundSection />
      <AnalysisSection />
      <LichessSection />
      <BackupSection />
      <p className="small muted">Açılış veritabanı: lichess-org/chess-openings (CC0). Motor: Stockfish (GPL v3). Yazı tipleri: Kufam ve Atkinson Hyperlegible (OFL). Taş seti ve sesler bu uygulama için yapıldı.</p>
    </div>
  );
}
