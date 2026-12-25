/**
 * AÇILIŞ USTALIĞI
 * ==============
 * Ustalık tek tek hamlelerin hafızasından hesaplanır. Bir "hamle hafızası" (MoveMemory),
 * "şu pozisyonda şu hamleyi oyna" bilgisidir; aynı pozisyonu paylaşan varyantlar aynı hafızayı paylaşır.
 *
 * Bir hattın (varyantın) SENİN oynadığın n hamlesi için, i. hamlede:
 *
 *   Dᵢ  doğruluk   = son 8 cevaptaki doğru sayısı / max(cevap sayısı, 4)
 *                    (en az 4 tekrar istenir: tek doğru cevap %25 sayılır, şans ustalık olmaz;
 *                    zamanı gelmeden verilen doğru cevap sayılmaz, bkz. remember)
 *   Tᵢ  tazelik    = 0.9 ^ (geçen gün / max(tekrar aralığı, 1))
 *                    (kart tam zamanı geldiğinde %90, iki kat gecikince %81: unutma eğrisi)
 *   Bᵢ  biliniyor  = Dᵢ × Tᵢ ≥ 0.45
 *
 *   D = ortalama(Dᵢ)      hiç çalışılmamış hamle 0 sayılır
 *   T = ortalama(Dᵢ × Tᵢ) bilinen ama eskiyen hamle değer kaybeder
 *   H = baştan itibaren KESİNTİSİZ bilinen hamle sayısı / n   (derinlik)
 *
 *   USTALIK = 100 × (0.40·D + 0.30·T + 0.30·H)
 *
 * H kesintisiz sayılır; çünkü 3. hamleyi bilmeyen biri tahtada 5. hamleye ulaşamaz.
 *
 * Bir açılış ailesinin ustalığı, ÇALIŞMAYA EKLENMİŞ hatlarının hamle sayısıyla ağırlıklı ortalamasıdır.
 * Yüzlerce varyantı olan bir ailede paydaya hepsini koymak yüzdeyi anlamsızca sıfıra çekerdi;
 * kapsam ("3 / 214 varyant") bu yüzden ayrı gösterilir.
 */
import type { Color } from '../types';
import { isDue, newSrsState, review, type ReviewGrade } from '../training/srs';
import type { SrsState } from '../types';
import type { OpeningCatalog } from './catalog';

const DAY = 86_400_000;

export const MASTERY = {
  /** Doğruluk için bakılan son cevap sayısı ve istenen en az tekrar */
  window: 8,
  minAnswers: 4,
  knownAt: 0.45,
  weights: { accuracy: 0.4, freshness: 0.3, depth: 0.3 },
} as const;

export interface MoveMemory {
  /** profil|renk|pozisyon özeti|hamle */
  id: string;
  profileId: string;
  color: Color;
  hash: string;
  uci: string;
  /** Son cevaplar, eskiden yeniye (en fazla MASTERY.window) */
  results: boolean[];
  srs: SrsState;
  createdAt: number;
}

/** Kullanıcının çalışmaya eklediği hat. */
export interface StudyLine {
  id: string;
  profileId: string;
  color: Color;
  /** Başlangıçtan itibaren UCI hamleleri */
  moves: string[];
  eco: string;
  name: string;
  /** Hattı ekleten oyun (varsa) */
  gameId?: string;
  createdAt: number;
}

/** Kullanıcının bir hatta bilmesi gereken tek hamle. */
export interface OwnMove {
  /** Hattaki sırası (0'dan) */
  index: number;
  hash: string;
  uci: string;
}

export const memoryId = (profileId: string, color: Color, hash: string, uci: string) => `${profileId}|${color}|${hash}|${uci}`;
export const lineId = (profileId: string, color: Color, moves: string[]) => `${profileId}|${color}|${moves.join(' ')}`;

/** Hattın kullanıcıya ait hamleleri. Pozisyon özetleri katalogdan gelir (hamle oynatmaya gerek kalmaz). */
export function ownMoves(catalog: OpeningCatalog, moves: string[], color: Color): OwnMove[] {
  const out: OwnMove[] = [];
  let at = catalog.node(0);
  for (let i = 0; i < moves.length; i++) {
    if ((i % 2 === 0) === (color === 'w')) out.push({ index: i, hash: at.hash, uci: moves[i]! });
    const next = catalog.children(at.id).find((c) => c.uci === moves[i]);
    if (!next) break;
    at = next;
  }
  return out;
}

export function accuracy(m: MoveMemory | undefined): number {
  if (!m?.results.length) return 0;
  return m.results.filter(Boolean).length / Math.max(m.results.length, MASTERY.minAnswers);
}

export function freshness(m: MoveMemory | undefined, now: number): number {
  if (m?.srs.lastReviewedAt === undefined) return 0;
  const days = Math.max(0, now - m.srs.lastReviewedAt) / DAY;
  return 0.9 ** (days / Math.max(m.srs.interval, 1));
}

export interface LineMastery {
  /** 0-100, tam sayı */
  percent: number;
  accuracy: number;
  freshness: number;
  /** Baştan kesintisiz bilinen hamle sayısı ve toplam */
  known: number;
  total: number;
  /** Tekrar zamanı gelmiş (daha önce çalışılmış) hamle sayısı */
  due: number;
  /** Hiç çalışılmamış hamle sayısı */
  unseen: number;
  /** En yakın tekrar zamanı */
  nextDue?: number;
}

export type MemoryLookup = (hash: string, uci: string) => MoveMemory | undefined;

export function lineMastery(own: OwnMove[], memory: MemoryLookup, now: number): LineMastery {
  const n = own.length;
  if (!n) return { percent: 0, accuracy: 0, freshness: 0, known: 0, total: 0, due: 0, unseen: 0 };
  let sumD = 0;
  let sumT = 0;
  let known = 0;
  let unbroken = true;
  let due = 0;
  let unseen = 0;
  let nextDue: number | undefined;
  for (const mv of own) {
    const m = memory(mv.hash, mv.uci);
    const d = accuracy(m);
    const t = d * freshness(m, now);
    sumD += d;
    sumT += t;
    unbroken &&= t >= MASTERY.knownAt;
    if (unbroken) known++;
    if (!m?.results.length) unseen++;
    else {
      if (isDue(m.srs, now)) due++;
      nextDue = Math.min(nextDue ?? Infinity, m.srs.due);
    }
  }
  const { weights: w } = MASTERY;
  const score = w.accuracy * (sumD / n) + w.freshness * (sumT / n) + w.depth * (known / n);
  return { percent: Math.round(score * 100), accuracy: sumD / n, freshness: sumT / n, known, total: n, due, unseen, nextDue };
}

/** Ailenin ustalığı: çalışılan hatların hamle sayısıyla ağırlıklı ortalaması. */
export function familyMastery(lines: LineMastery[]): number {
  const weight = lines.reduce((s, l) => s + l.total, 0);
  return weight ? Math.round(lines.reduce((s, l) => s + l.percent * l.total, 0) / weight) : 0;
}

/** Çini yapım aşamaları. Hatasız ilk çalışma %18 eder (Tahrir), zamanında yapılan 2., 3., 4. tekrar ~%65, %83, %100. */
export const LEVELS = [
  { at: 0, name: 'Bisküvi' },
  { at: 15, name: 'Tahrir' },
  { at: 45, name: 'Boya' },
  { at: 70, name: 'Sır' },
  { at: 90, name: 'Usta' },
] as const;

export function levelOf(percent: number): number {
  return LEVELS.reduce((l, x, i) => (percent >= x.at ? i : l), 0);
}

export type AnswerQuality = 'first-try' | 'with-hint' | 'missed';

/**
 * Bir cevabı hafızaya işler. Zamanı GELMEMİŞ doğru cevap yalnız tazeliği yeniler; doğruluğa ve tekrar
 * aralığına sayılmaz: aynı akşam dört kez tekrar etmek ustalık değildir. Yanlış cevap her zaman işlenir.
 */
export function remember(prev: MoveMemory | undefined, key: Pick<MoveMemory, 'profileId' | 'color' | 'hash' | 'uci'>, quality: AnswerQuality, now: number): MoveMemory {
  const base: MoveMemory = prev ?? { ...key, id: memoryId(key.profileId, key.color, key.hash, key.uci), results: [], srs: newSrsState(now), createdAt: now };
  const grade: ReviewGrade = quality === 'first-try' ? 'good' : quality === 'with-hint' ? 'hard' : 'again';
  const early = base.results.length > 0 && quality !== 'missed' && !isDue(base.srs, now);
  if (early) return { ...base, srs: { ...base.srs, lastReviewedAt: now } };
  return { ...base, results: [...base.results, quality !== 'missed'].slice(-MASTERY.window), srs: review(base.srs, grade, now) };
}
