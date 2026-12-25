/**
 * Uygulamanın çekirdek veri modelleri.
 * Bu dosya hiçbir dış kütüphaneye, tarayıcı API'sine veya React'e bağlı değildir.
 * Web, mobil veya sunucu tarafında aynen kullanılabilir.
 */

export type Color = 'w' | 'b';

/** Motor değerlendirmesi. Her zaman BEYAZ'ın bakış açısından saklanır. */
export type Score =
  | { kind: 'cp'; value: number } // santipiyon (+ beyaz iyi)
  | { kind: 'mate'; value: number }; // +n: beyaz n hamlede mat eder, -n: siyah

export interface EngineLine {
  /** 1 = en iyi varyant */
  rank: number;
  depth: number;
  score: Score;
  /** UCI formatında hamleler (e2e4, e7e8q ...) */
  pv: string[];
}

export interface PositionAnalysis {
  fen: string;
  depth: number;
  lines: EngineLine[];
}

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';
export type UserOutcome = 'win' | 'loss' | 'draw' | 'unknown';
export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily' | 'classical' | 'unknown';

export interface Profile {
  id: string;
  name: string;
  chessComUsername?: string;
  /** Bu andan sonra oynanan oyunlar kendiliğinden analiz edilir */
  autoAnalyzeSince?: number;
  /** Senkronize edilmiş (tamamlanmış) aylık arşiv URL'leri. */
  syncedArchives: string[];
  lastSyncAt?: number;
  createdAt: number;
}

export interface GameRecord {
  /** Kaynağa göre benzersiz kimlik (ör. chess.com oyun URL'si veya PGN özeti). */
  id: string;
  profileId: string;
  source: 'chesscom' | 'pgn';
  url?: string;
  pgn: string;
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: GameResult;
  /** Profil sahibinin bu oyundaki rengi. */
  userColor: Color;
  outcome: UserOutcome;
  /** Oyunun bitiş zamanı (ms). */
  playedAt: number;
  timeClass: TimeClass;
  timeControl?: string;
  eco?: string;
  openingName?: string;
  plyCount: number;
  analyzedDepth?: number;
  /** Analizden sonra: profil sahibinin bu oyundaki isabeti (0-100) */
  accuracy?: number;
}

export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'book'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface MoveAnalysis {
  /** 1'den başlar: 1 = beyazın ilk hamlesi */
  ply: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  /** Hamleden önceki pozisyonun analizi (MultiPV) — en iyi hamle ve alternatifler. */
  before: PositionAnalysis;
  /** Hamleden sonraki pozisyonun analizi — rakibin en iyi cevabı (çürütme) burada. */
  after: PositionAnalysis;
  /** Hamleyi yapan taraf açısından kazanma yüzdesi kaybı (0-100). */
  winPercentLoss: number;
  classification: MoveClass;
}

export interface GameAnalysis {
  gameId: string;
  depth: number;
  moves: MoveAnalysis[];
  /** Taraf başına isabet (0-100) */
  accuracy: { w: number; b: number };
  /** Hamleleri sınıflandıran kuralların sürümü (classify.ts → CLASSIFIER_VERSION) */
  rules?: number;
  createdAt: number;
}

export type CardKind = 'opening' | 'mistake' | 'missed-tactic';

export interface SrsState {
  /** SM-2 kolaylık katsayısı */
  ease: number;
  /** Gün cinsinden aralık */
  interval: number;
  repetitions: number;
  lapses: number;
  /** Bir sonraki tekrar zamanı (ms) */
  due: number;
  lastReviewedAt?: number;
}

export interface TrainingCard {
  id: string;
  profileId: string;
  kind: CardKind;
  gameId: string;
  ply: number;
  fen: string;
  /** Sırası gelen taraf (kullanıcı) */
  sideToMove: Color;
  /** Oyunda oynanan (hatalı) hamle */
  playedUci: string;
  playedSan: string;
  /** Kabul edilen doğru hamleler (UCI) — en iyiye çok yakın olanlar da dahil. */
  acceptedUci: string[];
  bestSan: string;
  /** Kartın arkasında gösterilecek kısa açıklama (şablondan). */
  explanation: string;
  /** Kayıp miktarı — önceliklendirme için. */
  winPercentLoss: number;
  openingName?: string;
  srs: SrsState;
  createdAt: number;
}

export interface Settings {
  analysisDepth: number;
  multiPv: number;
  /** Açılış sayılacak maksimum yarım hamle sayısı. */
  openingPlyLimit: number;
  lichessToken?: string;
  activeProfileId?: string;
  /** Yeni Chess.com oyunlarını kendiliğinden getir ve analiz et */
  autoSync: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  analysisDepth: 14,
  multiPv: 3,
  openingPlyLimit: 24,
  autoSync: true,
};
