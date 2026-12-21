import { useRef, useState } from 'react';
import { useApp } from '@/app/AppContext';
import type { Profile } from '@/domain/types';
import { exportBackup, importBackup, type BackupFile } from '@/storage/backup';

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
    <section className="panel stack">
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
                <td>{p.name} {p.id === profile?.id && <span className="badge">etkin</span>}</td>
                <td>
                  <input
                    defaultValue={p.chessComUsername}
                    placeholder="kullanıcı adı"
                    onBlur={(e) => void services.repos.profiles.put({ ...p, chessComUsername: e.target.value.trim() || undefined })}
                  />
                </td>
                <td className="muted small">{p.lastSyncAt ? new Date(p.lastSyncAt).toLocaleString('tr-TR') : '—'}</td>
                <td>
                  <button
                    className="ghost"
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
        <input placeholder="İsim (ör. Ali)" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Chess.com kullanıcı adı (isteğe bağlı)" value={username} onChange={(e) => setUsername(e.target.value)} />
        <button className="primary" onClick={() => void add()} disabled={!name.trim()}>Oyuncu ekle</button>
      </div>
    </section>
  );
}

function AnalysisSection() {
  const { settings, updateSettings } = useApp();
  return (
    <section className="panel stack">
      <h2>Analiz</h2>
      <div className="row">
        <label>
          Motor derinliği ({settings.analysisDepth})
          <input type="range" min={8} max={22} value={settings.analysisDepth} onChange={(e) => void updateSettings({ analysisDepth: Number(e.target.value) })} />
        </label>
        <label>
          Gösterilecek varyant (MultiPV)
          <select value={settings.multiPv} onChange={(e) => void updateSettings({ multiPv: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label>
          Açılış sayılan yarım hamle
          <input type="number" min={8} max={40} value={settings.openingPlyLimit} onChange={(e) => void updateSettings({ openingPlyLimit: Number(e.target.value) })} />
        </label>
      </div>
      <p className="muted small">Derinlik arttıkça analiz daha doğru ama daha yavaş olur. 14 iyi bir başlangıç.</p>
    </section>
  );
}

function ExplainSection() {
  const { settings, updateSettings } = useApp();
  return (
    <section className="panel stack">
      <h2>Açıklamalar</h2>
      <p className="muted small">
        Tüm açıklamalar varsayılan olarak hazır Türkçe cümlelerle, internet ve API anahtarı olmadan üretilir
        (hamle değeri, çürütme varyantı, taktik motifler, konumsal prensipler). Cümleleri değiştirmek için
        <code> src/i18n/phrases.tr.ts</code> dosyasını düzenlemek yeterli.
      </p>
      <p className="muted small">
        İsteğe bağlı: Claude açıkken "Claude ile açıkla" düğmesi aynı motor verisini daha serbest bir dille anlatır ve
        sorularını cevaplar; hamleyi kendisi hesaplamaz. Anahtar sadece bu bilgisayarda saklanır.
      </p>
      <label className="inline">
        <input type="checkbox" checked={settings.useClaude} onChange={(e) => void updateSettings({ useClaude: e.target.checked })} />
        Claude düğmesini etkinleştir (isteğe bağlı)
      </label>
      <div className="row">
        <label>
          API anahtarı
          <input type="password" style={{ width: 360 }} value={settings.claudeApiKey ?? ''} placeholder="sk-ant-..." onChange={(e) => void updateSettings({ claudeApiKey: e.target.value || undefined })} />
        </label>
        <label>
          Model
          <input value={settings.claudeModel} onChange={(e) => void updateSettings({ claudeModel: e.target.value })} />
        </label>
      </div>
      <p className="muted small">Anahtarı console.anthropic.com adresinden alabilirsin.</p>
      <h2 style={{ marginTop: 10 }}>Lichess (açılış kitabı)</h2>
      <label>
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
      setMsg(`Hata: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <section className="panel stack">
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
  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <h1>Ayarlar</h1>
      <ProfilesSection />
      <AnalysisSection />
      <ExplainSection />
      <BackupSection />
    </div>
  );
}
