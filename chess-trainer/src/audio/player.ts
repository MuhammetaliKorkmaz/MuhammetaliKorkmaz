/** Ses çalar: ses düzeyi, sessize alma ve tarayıcının ses bağlamı. Hangi sesin nasıl duyulduğu kit.ts'te. */
import { useSyncExternalStore } from 'react';
import { KIT, type SoundName } from './kit';

export interface SoundPrefs {
  muted: boolean;
  /** 0-100 */
  volume: number;
}

const KEY = 'sound-prefs';
const listeners = new Set<() => void>();
let prefs = load();
let ac: AudioContext | null = null;
let master: GainNode | null = null;

function load(): SoundPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<SoundPrefs> | null;
    // Önceki sürümün aç/kapa tercihi korunur
    if (!saved) return { muted: localStorage.getItem('board-sound') === 'off', volume: 70 };
    return { muted: !!saved.muted, volume: Math.max(0, Math.min(100, Number(saved.volume ?? 70))) };
  } catch {
    return { muted: false, volume: 70 };
  }
}

/** Kulak logaritmik duyar: %50 yarı yükseklikte duyulsun diye karesel eğri. */
const gainOf = (p: SoundPrefs) => (p.muted ? 0 : (p.volume / 100) ** 2);

export function setSoundPrefs(changes: Partial<SoundPrefs>) {
  prefs = { ...prefs, ...changes };
  localStorage.setItem(KEY, JSON.stringify(prefs));
  if (ac && master) master.gain.setTargetAtTime(gainOf(prefs), ac.currentTime, 0.01);
  listeners.forEach((l) => l());
}

export function useSoundPrefs(): SoundPrefs {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => prefs);
}

export function playSound(name: SoundName) {
  if (gainOf(prefs) === 0) return;
  try {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = gainOf(prefs);
      // Üst üste binen sesler patlamasın
      master.connect(ac.createDynamicsCompressor()).connect(ac.destination);
    }
    if (ac.state === 'suspended') void ac.resume();
    KIT[name]({ ac, to: master! }, ac.currentTime + 0.005);
  } catch {
    /* Ses desteklenmiyorsa uygulama sessiz çalışır */
  }
}
