/**
 * Yeni Chess.com oyunlarını kendiliğinden getirir ve analiz kuyruğuna koyar.
 * Uygulama açılınca, açık kaldıkça aralıklarla ve pencereye dönülünce kontrol eder.
 * "Yeni oyunları getir" düğmesi de aynı yoldan geçer; böylece iki senkron üst üste binmez.
 */
import type { GameRecord, Profile, Settings } from '@/domain/types';
import type { ChessComClient } from '@/services/chesscom/ChessComClient';
import type { Repositories } from '@/storage/repositories';
import { syncChessCom, type SyncProgress } from './importGames';

export const AUTO_SYNC = {
  intervalMs: 10 * 60_000,
  /** Pencereye dönünce, son kontrolden bu kadar geçtiyse yeniden bakılır */
  focusGapMs: 2 * 60_000,
  /** İlk senkronda (tüm geçmiş gelir) yalnız son bu kadar oyun kendiliğinden analiz edilir */
  firstBatch: 10,
} as const;

export interface AutoSyncState {
  /** Şu an oyunları indirilen oyuncu */
  busy?: string;
  progress?: SyncProgress;
  /** Oyuncu başına son denemenin sonucu */
  results: Record<string, { at: number; added: number; error?: string; manual: boolean }>;
}

export class AutoSync {
  private state: AutoSyncState = { results: {} };
  private listeners = new Set<() => void>();
  private chain: Promise<unknown> = Promise.resolve();
  private lastCheck = 0;
  /** Bu oturumda kuyruğa konanlar: "Durdur" denirse bir sonraki kontrolde yeniden başlamasın */
  private offered = new Set<string>();

  constructor(
    private readonly deps: {
      client: Pick<ChessComClient, 'archives' | 'archiveGames'>;
      repos: Repositories;
      jobs: { enqueue: (ids: string[]) => void };
      now?: () => number;
    },
  ) {}

  getState = () => this.state;
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  /** Otomatik kontrolü başlatır; durduran fonksiyonu döner. */
  start(): () => void {
    const onFocus = () => {
      if (document.visibilityState === 'visible' && this.now() - this.lastCheck >= AUTO_SYNC.focusGapMs) void this.checkAll();
    };
    void this.checkAll();
    const timer = setInterval(() => void this.checkAll(), AUTO_SYNC.intervalMs);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }

  /** Kullanıcı adı girilmiş bütün oyuncular için, etkin oyuncudan başlayarak. */
  async checkAll(): Promise<void> {
    this.lastCheck = this.now();
    const settings = await this.deps.repos.settings.get();
    if (!settings.autoSync) return;
    const active = (p: Profile) => (p.id === settings.activeProfileId ? 0 : 1);
    const profiles = (await this.deps.repos.profiles.list()).filter((p) => p.chessComUsername?.trim());
    for (const p of profiles.sort((a, b) => active(a) - active(b))) await this.sync(p.id);
  }

  /** Bir oyuncunun oyunlarını getirir; ayar açıksa yenileri analiz kuyruğuna koyar. */
  sync(profileId: string, manual = false): Promise<void> {
    const run = this.chain.then(() => this.run(profileId, manual));
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async run(profileId: string, manual: boolean) {
    const { repos, client } = this.deps;
    const profile = await repos.profiles.get(profileId);
    if (!profile?.chessComUsername) return;
    this.set({ busy: profileId });
    let added = 0;
    let error: string | undefined;
    try {
      ({ added } = await syncChessCom(profile, { client, repos, now: this.deps.now }, (progress) => {
        added = progress.added;
        this.set({ progress });
      }));
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    try {
      // İndirme yarıda kalsa ya da internet olmasa bile eldeki yeni oyunlar analiz edilir
      await this.enqueueNew(profileId, await repos.settings.get());
    } finally {
      this.set({ busy: undefined, progress: undefined, results: { ...this.state.results, [profileId]: { at: this.now(), added, error, manual } } });
    }
  }

  private async enqueueNew(profileId: string, settings: Settings) {
    if (!settings.autoSync) return;
    const { repos, jobs } = this.deps;
    const games = (await repos.games.byProfile(profileId)).filter((g) => g.source === 'chesscom');
    const profile = await repos.profiles.get(profileId);
    if (!profile || !games.length) return;
    let since = profile.autoAnalyzeSince;
    if (since === undefined) {
      since = games[Math.min(AUTO_SYNC.firstBatch, games.length) - 1]!.playedAt;
      await repos.profiles.update(profileId, { autoAnalyzeSince: since });
    }
    const todo = pendingGames(games, since).filter((id) => !this.offered.has(id));
    todo.forEach((id) => this.offered.add(id));
    if (todo.length) jobs.enqueue(todo);
  }

  private now() {
    return (this.deps.now ?? Date.now)();
  }

  private set(changes: Partial<AutoSyncState>) {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((l) => l());
  }
}

/** Analiz bekleyen yeni oyunlar, en yenisi önce. Uygulama analiz bitmeden kapanırsa sonraki açılışta sürer. */
export function pendingGames(games: GameRecord[], since: number): string[] {
  return games
    .filter((g) => !g.analyzedDepth && g.playedAt >= since)
    .sort((a, b) => b.playedAt - a.playedAt)
    .map((g) => g.id);
}
