import 'fake-indexeddb/auto';
import { ChessTrainerDb } from '@/storage/db';
import { createRepositories } from '@/storage/repositories';
import type { ChessComGame } from '@/services/chesscom/ChessComClient';
import { ITALIAN_PGN } from '@/test/fixtures';
import type { Profile } from '@/domain/types';
import { AutoSync } from './autoSync';
import { archiveIsFinal } from './importGames';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 25);
const url = (ym: string) => `https://api.chess.com/pub/player/ben/games/${ym}`;
const profile: Profile = { id: 'p1', name: 'Ben', chessComUsername: 'ben', syncedArchives: [], createdAt: 0 };
const played = (n: number, at: number): ChessComGame => ({
  url: `https://www.chess.com/game/live/${n}`, pgn: ITALIAN_PGN, end_time: at / 1000, time_class: 'rapid', rules: 'chess',
  white: { username: 'ben', result: 'resigned' }, black: { username: 'rakip', result: 'win' },
});

async function setup() {
  const repos = createRepositories(new ChessTrainerDb(`t-${Math.random()}`));
  await repos.profiles.put(profile);
  const months: Record<string, ChessComGame[]> = {
    [url('2026/11')]: Array.from({ length: 15 }, (_, i) => played(i, NOW - (45 - i) * DAY)),
    [url('2026/12')]: [played(100, NOW - DAY)],
  };
  const calls: string[] = [];
  const client = {
    archives: async () => Object.keys(months),
    archiveGames: async (u: string) => (calls.push(u), months[u]!),
  };
  const queued: string[][] = [];
  const make = () => new AutoSync({ client, repos, jobs: { enqueue: (ids) => queued.push(ids) }, now: () => NOW });
  return { repos, months, calls, queued, make, client };
}
const ids = (...n: number[]) => n.map((x) => `p1|https://www.chess.com/game/live/${x}`);

describe('otomatik senkron', () => {
  it('ilk seferde tüm geçmişi getirir ama yalnız son 10 oyunu analiz eder; sonra yalnız yenileri', async () => {
    const { repos, months, calls, queued, make } = await setup();
    const auto = make();
    await auto.checkAll();
    expect(await repos.games.byProfile('p1')).toHaveLength(16);
    expect(queued).toEqual([ids(100, 14, 13, 12, 11, 10, 9, 8, 7, 6)]);

    // Değişiklik yokken aynı oyunlar yeniden kuyruğa girmez (kullanıcı "Durdur" demiş olabilir)
    calls.length = 0;
    await auto.checkAll();
    expect(queued).toHaveLength(1);
    expect(calls).toEqual([url('2026/12')]); // biten ay bir daha indirilmez

    months[url('2026/12')]!.push(played(101, NOW));
    await auto.checkAll();
    expect(queued[1]).toEqual(ids(101));
    expect(auto.getState().results['p1']).toMatchObject({ added: 1, manual: false });
  });

  it('uygulama analiz bitmeden kapandıysa sonraki açılışta sürer', async () => {
    const { repos, queued, make } = await setup();
    await make().checkAll();
    await repos.games.update(ids(100)[0]!, { analyzedDepth: 14 });
    await make().checkAll();
    expect(queued[1]).toEqual(ids(14, 13, 12, 11, 10, 9, 8, 7, 6));
  });

  it('ayar kapalıyken kontrol etmez; elle getirince analiz başlatmaz', async () => {
    const { repos, calls, queued, make } = await setup();
    await repos.settings.update({ autoSync: false });
    const auto = make();
    await auto.checkAll();
    expect(calls).toEqual([]);
    await auto.sync('p1', true);
    expect(await repos.games.byProfile('p1')).toHaveLength(16);
    expect(queued).toEqual([]);
  });

  it('internet yoksa hata duruma yazılır, sonraki deneme çalışır', async () => {
    const { client, make, repos } = await setup();
    const ok = client.archives;
    client.archives = () => Promise.reject(new Error('Failed to fetch'));
    const auto = make();
    await auto.checkAll();
    expect(auto.getState().results['p1']!.error).toBe('Failed to fetch');
    expect(auto.getState().busy).toBeUndefined();
    client.archives = ok;
    await auto.checkAll();
    expect(auto.getState().results['p1']!.error).toBeUndefined();
    expect(await repos.games.byProfile('p1')).toHaveLength(16);
  });

  it('indirme sürerken silinen oyuncu geri gelmez', async () => {
    const { client, make, repos } = await setup();
    const get = client.archiveGames;
    client.archiveGames = async (u) => (await repos.profiles.remove('p1'), get(u));
    await make().checkAll();
    expect(await repos.profiles.list()).toEqual([]);
    expect(await repos.games.byProfile('p1')).toEqual([]);
  });

  it('ay, bitiminden birkaç gün sonra kesinleşir (son günün oyunları gecikmeli gelebilir)', () => {
    expect(archiveIsFinal(url('2026/11'), Date.UTC(2026, 11, 1))).toBe(false);
    expect(archiveIsFinal(url('2026/11'), Date.UTC(2026, 11, 5))).toBe(true);
    expect(archiveIsFinal(url('2026/12'), NOW)).toBe(false);
  });
});
