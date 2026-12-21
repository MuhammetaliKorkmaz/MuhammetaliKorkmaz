/**
 * Tahta sesleri — dosya kullanmadan Web Audio ile üretilir (internetsiz çalışır, telif sorunu yok).
 * Ahşap tahtaya taş konma hissi: kısa, filtrelenmiş gürültü + düşük tonlu bir vuruş.
 * Açık/kapalı tercihi tarayıcıda saklanır.
 */
export type SoundKind = 'select' | 'move' | 'capture' | 'check' | 'castle' | 'illegal';

const KEY = 'board-sound';
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
const listeners = new Set<(on: boolean) => void>();

export function isSoundOn(): boolean {
  return localStorage.getItem(KEY) !== 'off';
}

export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
  listeners.forEach((l) => l(on));
}

export function onSoundChange(l: (on: boolean) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    if (!noise) {
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  } catch {
    return null;
  }
}

/** Tek bir "tok" vuruş: gürültü patlaması (bant geçiren) + kısa sinüs gövde. */
function knock(ac: AudioContext, at: number, opts: { freq: number; body: number; gain: number; length: number }) {
  const out = ac.createGain();
  out.connect(ac.destination);

  const src = ac.createBufferSource();
  src.buffer = noise;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = opts.freq;
  band.Q.value = 1.4;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(opts.gain, at);
  ng.gain.exponentialRampToValueAtTime(0.001, at + opts.length);
  src.connect(band).connect(ng).connect(out);
  src.start(at);
  src.stop(at + opts.length + 0.02);

  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(opts.body, at);
  osc.frequency.exponentialRampToValueAtTime(opts.body * 0.6, at + opts.length);
  const og = ac.createGain();
  og.gain.setValueAtTime(opts.gain * 0.9, at);
  og.gain.exponentialRampToValueAtTime(0.001, at + opts.length * 0.9);
  osc.connect(og).connect(out);
  osc.start(at);
  osc.stop(at + opts.length);
}

function tone(ac: AudioContext, at: number, freq: number, gain: number, length: number) {
  const osc = ac.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(g).connect(ac.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

export function playSound(kind: SoundKind) {
  if (!isSoundOn()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  switch (kind) {
    case 'select':
      knock(ac, t, { freq: 2600, body: 520, gain: 0.08, length: 0.035 });
      break;
    case 'move':
      knock(ac, t, { freq: 1500, body: 190, gain: 0.5, length: 0.09 });
      break;
    case 'capture':
      knock(ac, t, { freq: 1100, body: 150, gain: 0.6, length: 0.08 });
      knock(ac, t + 0.045, { freq: 2200, body: 260, gain: 0.45, length: 0.09 });
      break;
    case 'castle':
      knock(ac, t, { freq: 1500, body: 190, gain: 0.45, length: 0.08 });
      knock(ac, t + 0.11, { freq: 1350, body: 170, gain: 0.45, length: 0.09 });
      break;
    case 'check':
      knock(ac, t, { freq: 1500, body: 190, gain: 0.5, length: 0.09 });
      tone(ac, t + 0.03, 880, 0.12, 0.22);
      break;
    case 'illegal':
      tone(ac, t, 220, 0.12, 0.15);
      break;
  }
}

/** chess.js hamle bilgisinden doğru sesi seçer. */
export function soundForMove(m: { flags: string; san: string }): SoundKind {
  if (m.san.includes('+') || m.san.includes('#')) return 'check';
  if (m.flags.includes('k') || m.flags.includes('q')) return 'castle';
  if (m.flags.includes('c') || m.flags.includes('e')) return 'capture';
  return 'move';
}
