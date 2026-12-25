/**
 * Chess.com Public API (PubAPI) istemcisi. Anahtar gerektirmez.
 * Belgeler: https://www.chess.com/news/view/published-data-api
 *  - /pub/player/{kullanıcı}/games/archives → aylık arşiv URL listesi
 *  - /pub/player/{kullanıcı}/games/{YYYY}/{MM} → o ayın oyunları (PGN dahil)
 */
import type { GameRecord, GameResult, TimeClass, UserOutcome } from '@/domain/types';
import { parsePgn } from '@/domain/chess/notation';
import { RequestQueue } from '../http/RequestQueue';

const BASE = 'https://api.chess.com/pub';

export interface ChessComPlayerSide {
  username: string;
  rating?: number;
  result: string;
}

export interface ChessComGame {
  url: string;
  uuid?: string;
  pgn?: string;
  end_time: number;
  time_control?: string;
  time_class?: string;
  rules?: string;
  eco?: string;
  white: ChessComPlayerSide;
  black: ChessComPlayerSide;
}

export class ChessComClient {
  constructor(private readonly queue = new RequestQueue({ minIntervalMs: 1200, maxRetries: 4 })) {}

  async archives(username: string): Promise<string[]> {
    const data = await this.queue.getJson<{ archives: string[] }>(`${BASE}/player/${encodeURIComponent(username.toLowerCase())}/games/archives`, { cache: 'no-cache' });
    return data.archives ?? [];
  }

  async archiveGames(archiveUrl: string): Promise<ChessComGame[]> {
    const data = await this.queue.getJson<{ games: ChessComGame[] }>(archiveUrl, { cache: 'no-cache' }); // tarayıcının eski kopyasını kullanma
    return data.games ?? [];
  }
}

const DRAW_RESULTS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

function pgnHeader(pgn: string, name: string): string | undefined {
  const m = new RegExp(`\\[${name} "([^"]*)"\\]`).exec(pgn);
  return m?.[1];
}

/** "https://www.chess.com/openings/Sicilian-Defense-Najdorf..." → "Sicilian Defense Najdorf..." */
export function openingNameFromEcoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const slug = url.split('/openings/')[1];
  if (!slug) return undefined;
  return decodeURIComponent(slug).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Kardeşler birbiriyle oynarsa aynı oyun iki profilde de olur; kimlik profile özeldir. */
export const chessComGameId = (profileId: string, g: ChessComGame) => `${profileId}|${g.url}`;

/** Chess.com oyununu uygulama modeline çevirir. Standart olmayan (varyant) oyunlar için null. */
export function mapChessComGame(g: ChessComGame, profileId: string, username: string): GameRecord | null {
  if (!g.pgn || (g.rules && g.rules !== 'chess')) return null;
  const user = username.toLowerCase();
  const isWhite = g.white.username.toLowerCase() === user;
  if (!isWhite && g.black.username.toLowerCase() !== user) return null;
  const mine = isWhite ? g.white : g.black;

  const resultHeader = pgnHeader(g.pgn, 'Result') as GameResult | undefined;
  let outcome: UserOutcome = 'unknown';
  if (mine.result === 'win') outcome = 'win';
  else if (DRAW_RESULTS.has(mine.result)) outcome = 'draw';
  else if (mine.result) outcome = 'loss';

  const timeClass: TimeClass = (['bullet', 'blitz', 'rapid', 'daily'] as const).includes(g.time_class as never)
    ? (g.time_class as TimeClass)
    : 'unknown';

  let plyCount = 0;
  try {
    plyCount = parsePgn(g.pgn).moves.length;
  } catch {
    return null; // çözümlenemeyen PGN
  }

  return {
    id: chessComGameId(profileId, g),
    profileId,
    source: 'chesscom',
    url: g.url,
    pgn: g.pgn,
    white: g.white.username,
    black: g.black.username,
    whiteElo: g.white.rating,
    blackElo: g.black.rating,
    result: resultHeader ?? '*',
    userColor: isWhite ? 'w' : 'b',
    outcome,
    playedAt: g.end_time * 1000,
    timeClass,
    timeControl: g.time_control,
    eco: pgnHeader(g.pgn, 'ECO'),
    openingName: openingNameFromEcoUrl(g.eco ?? pgnHeader(g.pgn, 'ECOUrl')),
    plyCount,
  };
}

/**
 * Hangi arşivlerin indirileceğine karar verir:
 * daha önce tamamlanmış aylar atlanır, ama son ay her zaman yeniden kontrol edilir
 * (ay bitmediği için yeni oyun eklenmiş olabilir).
 */
export function archivesToFetch(all: string[], synced: string[]): string[] {
  const done = new Set(synced);
  const last = all[all.length - 1];
  return all.filter((a) => !done.has(a) || a === last);
}
