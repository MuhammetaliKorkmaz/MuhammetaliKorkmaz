/**
 * Lichess Opening Explorer istemcisi.
 *  - masters: ustalar veritabanı → OpeningBook (kitap/teori)
 *  - lichess: reyting aralığına göre amatör oyunları → HumanMovePredictor
 *    ("bu reytingde insanlar burada ne oynuyor?"). İleride Maia modeli aynı portla takılabilir.
 * Belgeler: https://lichess.org/api#tag/Opening-Explorer
 * Not: Lichess explorer artık kimlik doğrulama isteyebilir; Ayarlar'dan kişisel token girilebilir.
 */
import { Chess } from 'chess.js';
import type { BookMove, BookPosition, HumanMovePredictor, OpeningBook } from '@/domain/ports';
import { moveToUci } from '@/domain/chess/notation';
import { RequestQueue } from '../http/RequestQueue';

export interface KeyValueCache {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
}

interface ExplorerResponse {
  white: number;
  draws: number;
  black: number;
  moves: { uci: string; san: string; white: number; draws: number; black: number }[];
  opening?: { eco: string; name: string } | null;
}

const RATING_BANDS = [0, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500];

/** Reytinge en yakın iki Lichess reyting bandı. */
export function ratingBands(rating: number): number[] {
  let idx = 0;
  RATING_BANDS.forEach((b, i) => {
    if (rating >= b) idx = i;
  });
  return [RATING_BANDS[Math.max(0, idx - 1)]!, RATING_BANDS[idx]!].filter((v, i, a) => a.indexOf(v) === i);
}

/** Lichess rok hamlesini "e1h1" biçiminde verebilir; SAN üzerinden standart UCI'ye çeviriyoruz. */
export function normalizeResponse(fen: string, data: ExplorerResponse): BookPosition {
  const moves: BookMove[] = [];
  for (const m of data.moves) {
    const chess = new Chess(fen);
    let uci = m.uci;
    try {
      uci = moveToUci(chess.move(m.san));
    } catch {
      /* SAN çözülemezse ham UCI kalsın */
    }
    moves.push({ uci, san: m.san, games: m.white + m.draws + m.black, white: m.white, draws: m.draws, black: m.black });
  }
  return {
    moves,
    opening: data.opening ?? undefined,
    totalGames: data.white + data.draws + data.black,
  };
}

export class LichessExplorer implements OpeningBook, HumanMovePredictor {
  private readonly queue = new RequestQueue({ minIntervalMs: 1000, maxRetries: 3 });

  constructor(
    private readonly cache: KeyValueCache,
    private readonly getToken: () => string | undefined,
  ) {}

  lookup(fen: string): Promise<BookPosition> {
    return this.fetch('masters', new URLSearchParams({ fen, moves: '12', topGames: '0' }), fen);
  }

  predict(fen: string, rating: number): Promise<BookPosition> {
    const params = new URLSearchParams({
      variant: 'standard',
      fen,
      moves: '8',
      topGames: '0',
      recentGames: '0',
      speeds: 'blitz,rapid,classical',
      ratings: ratingBands(rating).join(','),
    });
    return this.fetch('lichess', params, fen);
  }

  private async fetch(db: 'masters' | 'lichess', params: URLSearchParams, fen: string): Promise<BookPosition> {
    const url = `https://explorer.lichess.ovh/${db}?${params.toString()}`;
    const key = `explorer:${url}`;
    const cached = await this.cache.get<BookPosition>(key);
    if (cached) return cached;
    const token = this.getToken();
    const data = await this.queue.getJson<ExplorerResponse>(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
    const result = normalizeResponse(fen, data);
    await this.cache.set(key, result);
    return result;
  }
}
