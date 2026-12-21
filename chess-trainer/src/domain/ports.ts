/**
 * "Portlar": uygulamanın dış dünyadan beklediği yetenekler.
 * Somut uygulamalar src/services altındadır ve değiştirilebilir:
 *  - Tarayıcıda Stockfish WASM, mobilde yerel Stockfish ikilisi,
 *  - Lichess açılış kitabı yerine başka bir kitap,
 *  - Claude açıklayıcısı yerine şablon açıklayıcı ...
 */
import type { PositionAnalysis } from './types';
import type { MoveInsight } from './explain/insight';

export interface AnalyzeOptions {
  depth: number;
  multiPv: number;
  /** Ara sonuçlar (derinlik arttıkça) */
  onUpdate?: (partial: PositionAnalysis) => void;
  signal?: AbortSignal;
}

export interface AnalysisEngine {
  analyze(fen: string, options: AnalyzeOptions): Promise<PositionAnalysis>;
  dispose(): void;
}

export interface BookMove {
  uci: string;
  san: string;
  /** Bu pozisyonda bu hamlenin oynandığı oyun sayısı */
  games: number;
  white: number;
  draws: number;
  black: number;
}

export interface BookPosition {
  moves: BookMove[];
  opening?: { eco: string; name: string };
  totalGames: number;
}

/** Açılış kitabı (ör. Lichess ustalar veritabanı). */
export interface OpeningBook {
  lookup(fen: string): Promise<BookPosition>;
}

/** "Bu reytingdeki insanlar burada genelde ne oynar?" — Lichess istatistiği veya ileride Maia. */
export interface HumanMovePredictor {
  predict(fen: string, rating: number): Promise<BookPosition>;
}

export interface ExplainContext {
  /** Kullanıcının yaklaşık reytingi — anlatım seviyesini ayarlamak için. */
  rating?: number;
  /** Ek soru (ör. "Neden fil değil de at?") */
  question?: string;
}

/** Motor verisini doğal dilde anlatan bileşen. Hamle HESAPLAMAZ, sadece anlatır. */
export interface Explainer {
  readonly id: string;
  explain(insight: MoveInsight, context?: ExplainContext): Promise<string>;
}
