import 'fake-indexeddb/auto';
import { ChessTrainerDb } from './db';
import { createRepositories } from './repositories';
import { exportBackup, importBackup } from './backup';
import { pgnToGames, splitPgn } from '@/application/importGames';
import { ITALIAN_PGN, SCHOLARS_MATE_PGN } from '@/test/fixtures';
import { newSrsState } from '@/domain/training/srs';
import type { Profile, TrainingCard } from '@/domain/types';

const profile: Profile = { id: 'p1', name: 'Ben', syncedArchives: [], createdAt: 0 };

function card(id: string, due: number): TrainingCard {
  return {
    id, profileId: 'p1', kind: 'mistake', gameId: 'g', ply: 1, fen: 'x', sideToMove: 'w', playedUci: 'a', playedSan: 'a',
    acceptedUci: ['b'], bestSan: 'b', explanation: '', winPercentLoss: 20, srs: { ...newSrsState(0), due }, createdAt: 0,
  };
}

describe('depolama', () => {
  it('PGN içe aktarma: çoklu oyun, renk tespiti, tekrar eklenmez', async () => {
    const repos = createRepositories(new ChessTrainerDb(`t-${Math.random()}`));
    await repos.profiles.put(profile);
    const text = `${SCHOLARS_MATE_PGN}\n\n${ITALIAN_PGN}`;
    expect(splitPgn(text)).toHaveLength(2);
    const { games, errors } = pgnToGames(text, profile, 'w');
    expect(errors).toBe(0);
    expect(games[0]!.userColor).toBe('b'); // Black "ben" (büyük/küçük harf duyarsız)
    expect(games[0]!.outcome).toBe('loss');
    expect(await repos.games.upsertMany(games)).toBe(2);
    expect(await repos.games.upsertMany(games)).toBe(0);
    expect(await repos.games.byProfile('p1')).toHaveLength(2);
  });

  it('kartlar: sırası gelenler bulunur, var olan kartın geçmişi ezilmez', async () => {
    const repos = createRepositories(new ChessTrainerDb(`t-${Math.random()}`));
    await repos.cards.addNew([card('a', 100), card('b', 5000)]);
    expect((await repos.cards.due('p1', 1000)).map((c) => c.id)).toEqual(['a']);
    await repos.cards.put({ ...card('a', 100), srs: { ...newSrsState(0), due: 9999, repetitions: 3 } });
    expect(await repos.cards.addNew([card('a', 100)])).toBe(0);
    expect((await repos.cards.byProfile('p1')).find((c) => c.id === 'a')!.srs.repetitions).toBe(3);
  });

  it('eski sürümden kalan Claude ayarları (API anahtarı dahil) silinir', async () => {
    const db = new ChessTrainerDb(`t-${Math.random()}`);
    await db.settings.put({ key: 'settings', value: { analysisDepth: 16, claudeApiKey: 'sk-ant-x', useClaude: true, claudeModel: 'm' } });
    const s = await createRepositories(db).settings.get();
    expect(s.analysisDepth).toBe(16);
    expect('claudeApiKey' in s).toBe(false);
    expect(Object.keys((await db.settings.get('settings'))!.value as object)).toEqual(['analysisDepth']);
  });

  it('ayarlar varsayılanlarla birleşir; yedek alınıp başka veritabanına yüklenir', async () => {
    const db1 = new ChessTrainerDb(`t-${Math.random()}`);
    const repos = createRepositories(db1);
    expect((await repos.settings.get()).analysisDepth).toBe(14);
    await repos.settings.update({ analysisDepth: 18 });
    expect((await repos.settings.get()).multiPv).toBe(3);
    await repos.profiles.put(profile);
    const line = { id: 'p1|w|e2e4', profileId: 'p1', color: 'w' as const, moves: ['e2e4'], eco: 'B00', name: 'x', createdAt: 0 };
    expect(await repos.study.addLine(line)).toBe(true);
    expect(await repos.study.addLine(line)).toBe(false);
    await repos.study.putMemory({ id: 'm', profileId: 'p1', color: 'w', hash: 'h', uci: 'e2e4', results: [true], srs: newSrsState(0), createdAt: 0 });
    const backup = await exportBackup(db1);
    const db2 = new ChessTrainerDb(`t-${Math.random()}`);
    await importBackup(JSON.parse(JSON.stringify(backup)), db2);
    const repos2 = createRepositories(db2);
    expect(await repos2.profiles.list()).toHaveLength(1);
    expect(await repos2.study.lines('p1')).toHaveLength(1);
    expect(await repos2.study.memories('p1')).toHaveLength(1);
    // Açılış çalışması olmayan eski yedek de yüklenir
    const { studyLines: _l, memories: _m, ...old } = backup;
    await importBackup(old, new ChessTrainerDb(`t-${Math.random()}`));
    await repos2.profiles.remove('p1');
    expect(await repos2.study.lines('p1')).toHaveLength(0);
    expect(await repos2.study.memories('p1')).toHaveLength(0);
  });
});
