// Satranç Antrenörü başlatıcısı (Windows / macOS / Linux).
// Çift tıklanan Baslat.bat / baslat.sh bu dosyayı çalıştırır ve sırasıyla:
//   1. GitHub'dan son sürümü indirir (git pull) — yerel değişiklikleri ezmez, başarısız olursa eski sürümle devam eder
//   2. Paket listesi değiştiyse (veya ilk açılışsa) paketleri kurar
//   3. Açık kalmış eski Satranç Antrenörü sunucusunu kapatır
//   4. Uygulamayı derler ve http://localhost:5180 adresinde başlatır
//   5. Uygulamayı kendi penceresinde açar (Edge/Chrome uygulama modu; yoksa varsayılan tarayıcı)
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 5180;
const URL_ = `http://localhost:${PORT}/`;
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';

const step = (msg) => console.log(`\n▶ ${msg}`);
const info = (msg) => console.log(`  ${msg}`);

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: isWin, ...opts });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

function has(cmd) {
  return run(isWin ? 'where' : 'which', [cmd]).ok;
}

// 1. Güncelleme
// Başlatıcının ve npm'in kendiliğinden değiştirebildiği, kullanıcının elle düzenlemediği dosyalar.
const MANAGED_FILES = ['package-lock.json', 'baslat.sh', 'Baslat.bat', 'Kisayol-Olustur.bat'];

function update() {
  step('Güncellemeler kontrol ediliyor…');
  if (process.env.SATRANC_NO_UPDATE) return info('Atlandı (SATRANC_NO_UPDATE).');
  if (!has('git')) return info('git kurulu değil; güncelleme atlandı. (https://git-scm.com adresinden kurabilirsin.)');
  if (!run('git', ['rev-parse', '--is-inside-work-tree']).ok) return info('Bu klasör bir git deposu değil; güncelleme atlandı.');

  // Windows "çalıştırılabilir" dosya iznini tutamaz; git bunu değişiklik sanıp güncellemeyi engellemesin.
  if (isWin) run('git', ['config', 'core.fileMode', 'false']);
  for (const f of MANAGED_FILES) run('git', ['checkout', '--', f]);

  if (!run('git', ['fetch', '--quiet'], { timeout: 60_000 }).ok) {
    return info('İnternete ulaşılamadı; mevcut sürümle devam ediliyor.');
  }
  const before = run('git', ['rev-parse', 'HEAD']).out;
  const upstream = run('git', ['rev-parse', '@{u}']);
  if (!upstream.ok) return info('Bu dal GitHub\'daki bir dala bağlı değil; güncelleme atlandı.');
  if (before === upstream.out) return info('Zaten en güncel sürüm.');
  if (!run('git', ['merge-base', '--is-ancestor', 'HEAD', '@{u}']).ok) {
    return info('Bu bilgisayarda GitHub\'da olmayan kayıtlar var; otomatik güncelleme yapılmadı.');
  }

  // Kullanıcının kendi değişiklikleri varsa önce güvenle kenara al (git stash).
  const dirty = run('git', ['status', '--porcelain', '--untracked-files=no']).out.length > 0;
  let stashed = false;
  if (dirty) stashed = run('git', ['stash', 'push', '-m', 'satranc-antrenoru: guncelleme oncesi otomatik yedek']).ok;

  // Hızlı ileri sarma; hâlâ "hayalet" değişiklik engelliyorsa (izlenen dosyalar zaten yedekte) sürümü eşitle.
  if (!run('git', ['merge', '--ff-only', '@{u}']).ok) run('git', ['reset', '--hard', '@{u}']);

  const after = run('git', ['rev-parse', 'HEAD']).out;
  if (after === before) {
    info('Güncelleme uygulanamadı; mevcut sürümle devam ediliyor.');
  } else {
    info('Yeni sürüm indirildi:');
    run('git', ['log', '--oneline', `${before}..${after}`]).out.split('\n').forEach((l) => info(`  • ${l.replace(/^\w+ /, '')}`));
  }

  if (stashed) {
    if (run('git', ['stash', 'pop']).ok) info('Senin yaptığın değişiklikler korundu.');
    else {
      run('git', ['reset', '--hard', 'HEAD']);
      info('Senin değişikliklerin yeni sürümle çakıştı; kaybolmadılar, hepsi yedekte duruyor ("git stash list" ile görebilirsin).');
    }
  }
}

// 2. Paket kurulumu (sadece gerektiğinde)
function lockHash() {
  const lock = join(ROOT, 'package-lock.json');
  return existsSync(lock) ? createHash('sha256').update(readFileSync(lock)).digest('hex') : 'none';
}

function install() {
  const marker = join(ROOT, 'node_modules', '.satranc-install-hash');
  const hash = lockHash();
  if (existsSync(marker) && readFileSync(marker, 'utf8') === hash) return;
  step(existsSync(join(ROOT, 'node_modules')) ? 'Paketler güncelleniyor…' : 'İlk kurulum yapılıyor, bu birkaç dakika sürebilir…');
  // npm ci, package-lock.json dosyasını değiştirmez → sonraki git pull çakışmaz.
  let r = spawnSync(npm, ['ci', '--no-audit', '--no-fund'], { cwd: ROOT, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) r = spawnSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: ROOT, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) throw new Error('Paketler kurulamadı. İnternet bağlantını kontrol edip tekrar dene.');
  writeFileSync(marker, hash);
}

// 3. Eski sunucuyu kapat
async function isOurServerRunning() {
  try {
    const res = await fetch(`${URL_}manifest.webmanifest`, { signal: AbortSignal.timeout(1500) });
    return res.ok && (await res.text()).includes('Satranç Antrenörü');
  } catch {
    return false;
  }
}

function pidsOnPort() {
  if (isWin) {
    const r = run('netstat', ['-ano', '-p', 'tcp']);
    return [...new Set(r.out.split('\n').filter((l) => l.includes(`:${PORT} `) && /LISTENING/i.test(l)).map((l) => l.trim().split(/\s+/).pop()))];
  }
  const r = run('lsof', ['-ti', `tcp:${PORT}`, '-sTCP:LISTEN']);
  return r.ok ? r.out.split('\n').filter(Boolean) : [];
}

async function stopOldServer() {
  if (!(await isOurServerRunning())) return;
  step('Açık kalmış eski sürüm kapatılıyor…');
  for (const pid of pidsOnPort()) {
    if (Number(pid) === process.pid) continue;
    if (isWin) run('taskkill', ['/PID', pid, '/F']);
    else run('kill', [pid]);
  }
  for (let i = 0; i < 20 && (await isOurServerRunning()); i++) await new Promise((r) => setTimeout(r, 250));
  if (await isOurServerRunning()) {
    throw new Error(`Eski sürüm kapatılamadı. Açık olan diğer "Baslat" penceresini kapatıp tekrar dene (port ${PORT}).`);
  }
}

// 4. Derle ve başlat
async function buildAndServe() {
  const vite = await import(pathToFileURL(join(ROOT, 'node_modules', 'vite', 'dist', 'node', 'index.js')).href);
  step('Uygulama hazırlanıyor…');
  await vite.build({ root: ROOT, logLevel: 'warn' });
  const server = await vite.preview({ root: ROOT, logLevel: 'warn', preview: { port: PORT, strictPort: true, open: false } });
  return server;
}

// 5. Pencereyi aç
function findBrowser() {
  if (isWin) {
    const pf = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
    const candidates = pf.flatMap((p) => [
      join(p, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ]);
    return candidates.find(existsSync);
  }
  if (process.platform === 'darwin') {
    return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'].find(existsSync);
  }
  return ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'].find(has);
}

function openWindow() {
  if (process.env.SATRANC_NO_OPEN) return;
  const browser = findBrowser();
  if (browser) {
    // Uygulama modu: adres çubuğu olmayan, kendi penceresi olan bir "masaüstü uygulaması" gibi açılır.
    spawn(browser, [`--app=${URL_}`, '--window-size=1400,950'], { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  const opener = isWin ? ['cmd', ['/c', 'start', '', URL_]] : process.platform === 'darwin' ? ['open', [URL_]] : ['xdg-open', [URL_]];
  try {
    spawn(opener[0], opener[1], { detached: true, stdio: 'ignore' }).unref();
  } catch {
    info(`Tarayıcıda şu adresi aç: ${URL_}`);
  }
}

async function main() {
  console.log('♞ Satranç Antrenörü');
  update();
  install();
  await stopOldServer();
  const server = await buildAndServe();
  openWindow();
  console.log(`\n✔ Uygulama açıldı: ${URL_}`);
  console.log('  Bu pencere açık kaldığı sürece uygulama çalışır. Kapatmak için bu pencereyi kapat.');
  const shutdown = () => server.close().finally(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  console.error(`\n✖ ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
