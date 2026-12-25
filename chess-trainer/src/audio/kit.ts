/**
 * "Seramik" ses seti — dosyasız, Web Audio ile sentezlenir.
 * Tek malzeme fikri: sırlı bir karoya dokunan taş. Her ses iki parçadan kurulur:
 *   clack: kısa gürültü vuruşu + karonun uyumsuz (inharmonik) titreşimleri
 *   ring:  aynı titreşimlerin ezgili ve daha uzun hâli
 * Ezgili sesler tek bir beş notalı diziden (SCALE) seçilir; bu yüzden hepsi birbirine yakışır.
 * Saf fonksiyonlar: verilen bağlama ve çıkışa çizer (test için OfflineAudioContext ile de çalışır).
 */
export type SoundName = 'select' | 'move' | 'capture' | 'check' | 'castle' | 'promotion' | 'gameEnd' | 'correct' | 'wrong' | 'levelUp';

const SCALE = [587.33, 698.46, 783.99, 880, 1046.5, 1174.66] as const;
/** Sırlı seramik levhanın kısmi frekans oranları ve göreli şiddetleri */
const PARTIALS: readonly [ratio: number, level: number][] = [[1, 1], [2.32, 0.42], [3.87, 0.2], [5.21, 0.09]];

type Out = { ac: BaseAudioContext; to: AudioNode };

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ac: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ac);
  if (!buf) {
    buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.12), ac.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 1907; // sabit tohum: ses her açılışta aynı
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 16807) % 2147483647;
      d[i] = (seed / 2147483647) * 2 - 1;
    }
    noiseCache.set(ac, buf);
  }
  return buf;
}

function decay(ac: BaseAudioContext, at: number, level: number, length: number): GainNode {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(level, 0.0002), at + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  return g;
}

function body({ ac, to }: Out, at: number, freq: number, level: number, length: number) {
  for (const [ratio, amount] of PARTIALS) {
    const osc = ac.createOscillator();
    osc.frequency.value = freq * ratio;
    const g = decay(ac, at, level * amount, length / Math.sqrt(ratio)); // tiz titreşimler daha çabuk söner
    osc.connect(g).connect(to);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
}

/** Taşın karoya değmesi. pitch: karonun kalınlığı (düşük = kalın, tok). */
function clack(out: Out, at: number, pitch: number, level: number, length = 0.09) {
  const { ac, to } = out;
  const src = ac.createBufferSource();
  src.buffer = noise(ac);
  const tone = ac.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = pitch * 6;
  tone.Q.value = 0.9;
  src.connect(tone).connect(decay(ac, at, level * 0.9, 0.028)).connect(to);
  src.start(at);
  src.stop(at + 0.05);
  body(out, at, pitch, level * 0.55, length);
}

const ring = (out: Out, at: number, note: number, level: number, length = 0.42) => body(out, at, SCALE[note]!, level, length);

export const KIT: Record<SoundName, (out: Out, at: number) => void> = {
  select: (o, t) => clack(o, t, 620, 0.12, 0.035),
  move: (o, t) => clack(o, t, 262, 0.6),
  capture: (o, t) => {
    clack(o, t, 330, 0.5, 0.06);
    clack(o, t + 0.052, 208, 0.72, 0.13);
  },
  castle: (o, t) => {
    clack(o, t, 262, 0.5);
    clack(o, t + 0.12, 233, 0.56);
  },
  check: (o, t) => {
    clack(o, t, 262, 0.55);
    ring(o, t + 0.035, 3, 0.2, 0.3);
  },
  promotion: (o, t) => {
    clack(o, t, 262, 0.5);
    [0, 2, 4].forEach((n, i) => ring(o, t + 0.06 + i * 0.07, n, 0.17, 0.34));
  },
  gameEnd: (o, t) => {
    clack(o, t, 175, 0.6, 0.2);
    [3, 2, 0].forEach((n, i) => ring(o, t + 0.1 + i * 0.17, n, 0.2, 0.75));
  },
  correct: (o, t) => {
    ring(o, t, 2, 0.2, 0.26);
    ring(o, t + 0.085, 4, 0.2, 0.4);
  },
  // Çatlak karo: aynı gövde, dizinin dışında, kısık ve sönük. Cezalandırıcı değil.
  wrong: (o, t) => {
    clack(o, t, 196, 0.42, 0.1);
    clack(o, t + 0.11, 147, 0.5, 0.16);
  },
  levelUp: (o, t) => {
    [0, 1, 2, 4, 5].forEach((n, i) => ring(o, t + i * 0.095, n, 0.2, i === 4 ? 1.3 : 0.5));
    ring(o, t + 0.4, 2, 0.1, 1.1);
  },
};

/** Her sesin en uzun süresi (sn) — testler ve önizleme için */
export const KIT_LENGTH = 1.9;
