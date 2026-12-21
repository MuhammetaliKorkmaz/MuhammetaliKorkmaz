/**
 * Yerel veritabanı (IndexedDB, Dexie ile). Tüm veriler kullanıcının cihazında kalır.
 * Şema değişikliğinde version() numarasını artırıp yeni şemayı ekleyin.
 */
import Dexie, { type Table } from 'dexie';
import type { GameAnalysis, GameRecord, Profile, Settings, TrainingCard } from '@/domain/types';
import type { BookDeviation } from '@/domain/openings/deviation';

export interface KvRow {
  key: string;
  value: unknown;
}

export interface DeviationRow {
  gameId: string;
  deviation: BookDeviation | null;
}

export class ChessTrainerDb extends Dexie {
  profiles!: Table<Profile, string>;
  games!: Table<GameRecord, string>;
  analyses!: Table<GameAnalysis, string>;
  cards!: Table<TrainingCard, string>;
  deviations!: Table<DeviationRow, string>;
  cache!: Table<KvRow, string>;
  settings!: Table<KvRow, string>;

  constructor(name = 'chess-trainer') {
    super(name);
    this.version(1).stores({
      profiles: 'id',
      games: 'id, profileId, [profileId+playedAt], playedAt',
      analyses: 'gameId',
      cards: 'id, profileId, [profileId+srs.due], gameId',
      deviations: 'gameId',
      cache: 'key',
      settings: 'key',
    });
  }
}

export const db = new ChessTrainerDb();

export type { Settings };
