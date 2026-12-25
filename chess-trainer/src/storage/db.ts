/**
 * Yerel veritabanı (IndexedDB, Dexie ile). Tüm veriler kullanıcının cihazında kalır.
 * Şema değişikliğinde version() numarasını artırıp yeni şemayı ekleyin.
 */
import Dexie, { type Table } from 'dexie';
import type { GameAnalysis, GameRecord, Profile, Settings, TrainingCard } from '@/domain/types';
import type { BookDeviation } from '@/domain/openings/deviation';
import type { MoveMemory, StudyLine } from '@/domain/openings/mastery';
import type { OpeningTrace } from '@/domain/openings/trace';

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
  studyLines!: Table<StudyLine, string>;
  memories!: Table<MoveMemory, string>;
  /** Oyunların açılış izi; trace: null = açılışı okunamayan oyun */
  traces!: Table<{ gameId: string; profileId: string; trace: OpeningTrace | null }, string>;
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
    // v2: açılış çalışması (hatlar, hamle hafızası, oyunların açılış izi)
    this.version(2).stores({
      studyLines: 'id, profileId',
      memories: 'id, profileId',
      traces: 'gameId, profileId',
    });
  }
}

export const db = new ChessTrainerDb();

export type { Settings };
