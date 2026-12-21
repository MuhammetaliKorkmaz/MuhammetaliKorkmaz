/**
 * İstekleri SIRAYLA ve aralarında bekleyerek gönderen kuyruk.
 * Chess.com ve Lichess paralel isteklerde 429 (çok fazla istek) döndürür;
 * 429 gelirse artan sürelerle tekrar dener.
 */
export interface RequestQueueOptions {
  minIntervalMs: number;
  maxRetries: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
  ) {
    super(`HTTP ${status}: ${url}`);
  }
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class RequestQueue {
  private chain: Promise<unknown> = Promise.resolve();
  private lastAt = 0;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly opts: RequestQueueOptions) {
    this.sleep = opts.sleep ?? defaultSleep;
    this.fetchImpl = opts.fetchImpl ?? ((...args) => fetch(...args));
  }

  getJson<T>(url: string, init?: RequestInit): Promise<T> {
    const run = async (): Promise<T> => {
      for (let attempt = 0; ; attempt++) {
        const wait = this.lastAt + this.opts.minIntervalMs - Date.now();
        if (wait > 0) await this.sleep(wait);
        this.lastAt = Date.now();
        const res = await this.fetchImpl(url, init);
        if (res.status === 429 && attempt < this.opts.maxRetries) {
          await this.sleep(Math.min(60_000, 2000 * 2 ** attempt));
          continue;
        }
        if (!res.ok) throw new HttpError(res.status, url);
        return (await res.json()) as T;
      }
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => undefined);
    return p;
  }
}
