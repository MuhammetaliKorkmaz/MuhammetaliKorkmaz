/**
 * Veri erişim katmanı. UI ve uygulama servisleri Dexie'ye doğrudan değil, bu fonksiyonlara erişir;
 * depolama değişirse (ör. mobilde SQLite, ileride bulut senkronu) sadece bu dosya değişir.
 */
import { DEFAULT_SETTINGS, type GameAnalysis, type GameRecord, type Profile, type Settings, type TrainingCard } from '@/domain/types';
import type { BookDeviation } from '@/domain/openings/deviation';
import type { MoveMemory, StudyLine } from '@/domain/openings/mastery';
import type { OpeningTrace } from '@/domain/openings/trace';
import type { KeyValueCache } from '@/services/lichess/LichessExplorer';
import { db, type ChessTrainerDb } from './db';

const LEGACY_SETTING_KEYS = ['claudeApiKey', 'claudeModel', 'useClaude'];

export function createRepositories(database: ChessTrainerDb = db) {
  return {
    profiles: {
      list: () => database.profiles.orderBy('id').toArray(),
      get: (id: string) => database.profiles.get(id),
      put: (p: Profile) => database.profiles.put(p),
      /** Yalnız verilen alanları değiştirir; silinmiş oyuncuyu geri getirmez. */
      update: (id: string, changes: Partial<Profile>) => database.profiles.update(id, changes),
      async remove(id: string) {
        await database.transaction('rw', [database.profiles, database.games, database.cards, database.analyses, database.deviations, database.studyLines, database.memories, database.traces], async () => {
          const gameIds = await database.games.where('profileId').equals(id).primaryKeys();
          await database.analyses.bulkDelete(gameIds);
          await database.deviations.bulkDelete(gameIds);
          await database.games.where('profileId').equals(id).delete();
          for (const t of [database.cards, database.studyLines, database.memories, database.traces]) await t.where('profileId').equals(id).delete();
          await database.profiles.delete(id);
        });
      },
    },

    games: {
      byProfile: (profileId: string) =>
        database.games.where('[profileId+playedAt]').between([profileId, -Infinity], [profileId, Infinity]).reverse().toArray(),
      get: (id: string) => database.games.get(id),
      ids: async (profileId: string) => new Set(await database.games.where('profileId').equals(profileId).primaryKeys()),
      /** Yeni oyunları ekler, var olanların analiz bilgisini korur. Eklenen sayıyı döner. */
      async upsertMany(games: GameRecord[]): Promise<number> {
        const existing = new Set(await database.games.where('id').anyOf(games.map((g) => g.id)).primaryKeys());
        const fresh = games.filter((g) => !existing.has(g.id));
        await database.games.bulkPut(fresh);
        return fresh.length;
      },
      update: (id: string, changes: Partial<GameRecord>) => database.games.update(id, changes),
      remove: async (id: string) => {
        await database.games.delete(id);
        await database.analyses.delete(id);
        await database.deviations.delete(id);
        await database.traces.delete(id);
        await database.cards.where('gameId').equals(id).delete();
      },
    },

    analyses: {
      ids: () => database.analyses.toCollection().primaryKeys(),
      get: (gameId: string) => database.analyses.get(gameId),
      put: (a: GameAnalysis) => database.analyses.put(a),
      byGameIds: async (ids: string[]) => {
        const list = await database.analyses.bulkGet(ids);
        return new Map(list.filter((a): a is GameAnalysis => !!a).map((a) => [a.gameId, a]));
      },
    },

    deviations: {
      get: async (gameId: string) => (await database.deviations.get(gameId))?.deviation,
      has: async (gameId: string) => (await database.deviations.get(gameId)) !== undefined,
      put: (gameId: string, deviation: BookDeviation | null) => database.deviations.put({ gameId, deviation }),
    },

    cards: {
      byProfile: (profileId: string) => database.cards.where('profileId').equals(profileId).toArray(),
      due: (profileId: string, now: number) =>
        database.cards.where('[profileId+srs.due]').between([profileId, -Infinity], [profileId, now]).toArray(),
      put: (c: TrainingCard) => database.cards.put(c),
      /** Var olan kartların tekrar geçmişini ezmeden yeni kartları ekler. */
      async addNew(cards: TrainingCard[]): Promise<number> {
        const existing = new Set(await database.cards.where('id').anyOf(cards.map((c) => c.id)).primaryKeys());
        const fresh = cards.filter((c) => !existing.has(c.id));
        await database.cards.bulkPut(fresh);
        return fresh.length;
      },
      /** Aynı oyundan gelen var olan kartların yalnız açıklamasını yeniler; tekrar geçmişine dokunmaz. */
      async refreshExplanations(cards: TrainingCard[]) {
        for (const c of cards) await database.cards.where('id').equals(c.id).and((x) => x.gameId === c.gameId).modify({ explanation: c.explanation });
      },
      remove: (id: string) => database.cards.delete(id),
    },

    study: {
      lines: (profileId: string) => database.studyLines.where('profileId').equals(profileId).toArray(),
      line: (id: string) => database.studyLines.get(id),
      /** Hattı ekler; zaten varsa ilk eklenme bilgisini korur. Yeni eklendiyse true. */
      async addLine(line: StudyLine): Promise<boolean> {
        if (await database.studyLines.get(line.id)) return false;
        await database.studyLines.put(line);
        return true;
      },
      /** Hattı çalışmadan çıkarır; hamle hafızası kalır (yeniden eklenirse kaldığı yerden sürer). */
      removeLine: (id: string) => database.studyLines.delete(id),
      memories: (profileId: string) => database.memories.where('profileId').equals(profileId).toArray(),
      memory: (id: string) => database.memories.get(id),
      putMemory: (m: MoveMemory) => database.memories.put(m),
    },

    traces: {
      byProfile: async (profileId: string) => (await database.traces.where('profileId').equals(profileId).toArray()).flatMap((r) => (r.trace ? [r.trace] : [])),
      tracedIds: async (profileId: string) => new Set(await database.traces.where('profileId').equals(profileId).primaryKeys()),
      putMany: (rows: { gameId: string; profileId: string; trace: OpeningTrace | null }[]) => database.traces.bulkPut(rows),
    },

    settings: {
      async get(): Promise<Settings> {
        const row = await database.settings.get('settings');
        const stored = { ...((row?.value as Record<string, unknown>) ?? {}) };
        // Eski sürümlerden kalan, artık kullanılmayan ayarlar (ör. Claude API anahtarı) temizlenir.
        const legacy = LEGACY_SETTING_KEYS.filter((k) => k in stored);
        if (legacy.length) {
          legacy.forEach((k) => delete stored[k]);
          await database.settings.put({ key: 'settings', value: stored });
        }
        return { ...DEFAULT_SETTINGS, ...(stored as Partial<Settings>) };
      },
      async update(changes: Partial<Settings>): Promise<Settings> {
        const next = { ...(await this.get()), ...changes };
        await database.settings.put({ key: 'settings', value: next });
        return next;
      },
    },

    cache: {
      async get<T>(key: string) {
        return (await database.cache.get(key))?.value as T | undefined;
      },
      async set<T>(key: string, value: T) {
        await database.cache.put({ key, value });
      },
    } satisfies KeyValueCache,
  };
}

export type Repositories = ReturnType<typeof createRepositories>;
