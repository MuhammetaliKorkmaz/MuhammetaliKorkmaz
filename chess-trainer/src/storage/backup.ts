/**
 * Yedekleme: tüm yerel veriyi tek bir JSON dosyasına aktarır / geri yükler.
 * Verileri başka bir bilgisayara (ör. kardeşinin bilgisayarına) taşımak için kullanılır.
 * Önbellek ve API anahtarları yedeğe dahil edilmez.
 */
import { db, type ChessTrainerDb } from './db';

/** Kayıtlı analizlerin hangi sınıflandırma sürümüne yükseltildiği (cache tablosunda) */
export const CLASSIFIER_KEY = 'classifier-version';

export interface BackupFile {
  app: 'chess-trainer';
  version: 1;
  exportedAt: number;
  profiles: unknown[];
  games: unknown[];
  analyses: unknown[];
  cards: unknown[];
  deviations: unknown[];
  /** Açılış çalışması; eski yedeklerde bulunmaz */
  studyLines?: unknown[];
  memories?: unknown[];
}

export async function exportBackup(database: ChessTrainerDb = db): Promise<BackupFile> {
  return {
    app: 'chess-trainer',
    version: 1,
    exportedAt: Date.now(),
    profiles: await database.profiles.toArray(),
    games: await database.games.toArray(),
    analyses: await database.analyses.toArray(),
    cards: await database.cards.toArray(),
    deviations: await database.deviations.toArray(),
    studyLines: await database.studyLines.toArray(),
    memories: await database.memories.toArray(),
  };
}

/** Yedeği mevcut verinin üzerine birleştirir (aynı kimlikli kayıtlar güncellenir). */
export async function importBackup(data: BackupFile, database: ChessTrainerDb = db): Promise<void> {
  if (data.app !== 'chess-trainer') throw new Error('Bu dosya bu uygulamanın yedeği değil.');
  await database.transaction('rw', [database.profiles, database.games, database.analyses, database.cards, database.deviations, database.studyLines, database.memories, database.cache], async () => {
    await database.profiles.bulkPut(data.profiles as never[]);
    await database.games.bulkPut(data.games as never[]);
    await database.analyses.bulkPut(data.analyses as never[]);
    await database.cards.bulkPut(data.cards as never[]);
    await database.deviations.bulkPut(data.deviations as never[]);
    await database.studyLines.bulkPut((data.studyLines ?? []) as never[]);
    await database.memories.bulkPut((data.memories ?? []) as never[]);
    // Eski bir yedek eski kurallarla sınıflandırılmış olabilir; bir sonraki açılışta yeniden bakılsın
    await database.cache.delete(CLASSIFIER_KEY);
  });
}
