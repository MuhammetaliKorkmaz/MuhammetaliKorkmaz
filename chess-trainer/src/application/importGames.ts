/**
 * Oyun içe aktarma: Chess.com senkronu ve elle PGN yapıştırma.
 */
import type { Color, GameRecord, GameResult, Profile, TimeClass, UserOutcome } from '@/domain/types';
import { parsePgn } from '@/domain/chess/notation';
import { archivesToFetch, mapChessComGame, type ChessComClient } from '@/services/chesscom/ChessComClient';
import type { Repositories } from '@/storage/repositories';

export interface SyncProgress {
  archive: string;
  index: number;
  total: number;
  added: number;
}

/**
 * Chess.com senkronu: arşiv listesi alınır, yeni aylar + içinde bulunulan ay SIRAYLA indirilir.
 * Tamamlanmış aylar profile işlenir ve bir daha indirilmez.
 */
export async function syncChessCom(
  profile: Profile,
  deps: { client: ChessComClient; repos: Repositories },
  onProgress?: (p: SyncProgress) => void,
): Promise<{ added: number }> {
  const username = profile.chessComUsername?.trim();
  if (!username) throw new Error('Bu profil için Chess.com kullanıcı adı girilmemiş.');
  const all = await deps.client.archives(username);
  const todo = archivesToFetch(all, profile.syncedArchives);
  const last = all[all.length - 1];
  let added = 0;
  const synced = new Set(profile.syncedArchives);
  for (let i = 0; i < todo.length; i++) {
    const url = todo[i]!;
    const raw = await deps.client.archiveGames(url);
    const games = raw.map((g) => mapChessComGame(g, profile.id, username)).filter((g): g is GameRecord => !!g);
    added += await deps.repos.games.upsertMany(games);
    if (url !== last) synced.add(url); // son ay henüz bitmedi; bir dahaki senkronda yine bakılacak
    onProgress?.({ archive: url, index: i + 1, total: todo.length, added });
    // Her aydan sonra ilerlemeyi kaydet: yarıda kesilirse kaldığı yerden devam eder.
    await deps.repos.profiles.put({ ...profile, syncedArchives: [...synced], lastSyncAt: Date.now() });
  }
  return { added };
}

/** Birden çok oyun içeren PGN metnini oyunlara böler. */
export function splitPgn(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n(?=\[Event )/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function simpleHash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** PGN metninden oyun kayıtları üretir. Kullanıcı rengi, başlıktaki isimlerden veya verilen varsayılandan belirlenir. */
export function pgnToGames(text: string, profile: Profile, fallbackColor: Color): { games: GameRecord[]; errors: number } {
  const games: GameRecord[] = [];
  let errors = 0;
  const names = [profile.name, profile.chessComUsername].filter(Boolean).map((n) => n!.toLowerCase());
  for (const pgn of splitPgn(text)) {
    try {
      const parsed = parsePgn(pgn);
      const h = parsed.headers;
      const white = h['White'] ?? '?';
      const black = h['Black'] ?? '?';
      const userColor: Color = names.includes(white.toLowerCase()) ? 'w' : names.includes(black.toLowerCase()) ? 'b' : fallbackColor;
      const result = (h['Result'] ?? '*') as GameResult;
      const outcome: UserOutcome =
        result === '1/2-1/2' ? 'draw' : result === '1-0' ? (userColor === 'w' ? 'win' : 'loss') : result === '0-1' ? (userColor === 'b' ? 'win' : 'loss') : 'unknown';
      const date = h['UTCDate'] ?? h['Date'];
      const playedAt = date ? Date.parse(date.replace(/\./g, '-')) || Date.now() : Date.now();
      games.push({
        id: `${profile.id}|pgn:${simpleHash(pgn)}`,
        profileId: profile.id,
        source: 'pgn',
        pgn,
        white,
        black,
        whiteElo: Number(h['WhiteElo']) || undefined,
        blackElo: Number(h['BlackElo']) || undefined,
        result,
        userColor,
        outcome,
        playedAt,
        timeClass: 'unknown' as TimeClass,
        timeControl: h['TimeControl'],
        eco: h['ECO'],
        openingName: h['Opening'],
        plyCount: parsed.moves.length,
      });
    } catch {
      errors++;
    }
  }
  return { games, errors };
}
