/**
 * Arka plan analiz kuyruğu. Sayfalar arasında gezinirken analiz devam eder;
 * UI subscribe() ile ilerlemeyi dinler.
 */
import type { AnalysisEngine } from '@/domain/ports';
import type { Settings } from '@/domain/types';
import type { Repositories } from '@/storage/repositories';
import { analyzeAndStore, type AnalyzeProgress } from './analyzeGame';

export interface JobsState {
  running?: { gameId: string; progress: AnalyzeProgress };
  queued: string[];
  lastError?: string;
  newCards: number;
}

export class AnalysisJobs {
  private state: JobsState = { queued: [], newCards: 0 };
  private listeners = new Set<(s: JobsState) => void>();
  private controller?: AbortController;
  private working = false;

  constructor(
    private readonly deps: { engine: () => AnalysisEngine; repos: Repositories; settings: () => Settings },
  ) {}

  getState = () => this.state;

  subscribe = (l: (s: JobsState) => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  enqueue(gameIds: string[]) {
    const known = new Set([...this.state.queued, this.state.running?.gameId]);
    this.set({ queued: [...this.state.queued, ...gameIds.filter((id) => !known.has(id))] });
    void this.work();
  }

  cancelAll() {
    this.set({ queued: [] });
    this.controller?.abort();
  }

  private set(changes: Partial<JobsState>) {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((l) => l(this.state));
  }

  private async work() {
    if (this.working) return;
    this.working = true;
    try {
      while (this.state.queued.length) {
        const [gameId, ...rest] = this.state.queued;
        this.set({ queued: rest, running: { gameId: gameId!, progress: { done: 0, total: 1 } } });
        const game = await this.deps.repos.games.get(gameId!);
        if (!game) continue;
        this.controller = new AbortController();
        try {
          const { newCards } = await analyzeAndStore(
            game,
            { engine: this.deps.engine(), repos: this.deps.repos, settings: this.deps.settings() },
            { signal: this.controller.signal, onProgress: (progress) => this.set({ running: { gameId: gameId!, progress } }) },
          );
          this.set({ newCards: this.state.newCards + newCards });
        } catch (e) {
          if ((e as Error).name !== 'AbortError') this.set({ lastError: (e as Error).message });
        }
      }
    } finally {
      this.working = false;
      this.set({ running: undefined });
    }
  }
}
