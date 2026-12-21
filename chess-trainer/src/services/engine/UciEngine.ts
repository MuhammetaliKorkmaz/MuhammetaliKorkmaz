/**
 * UCI konuşan herhangi bir motoru AnalysisEngine portuna uyarlar.
 * Taşıma katmanı (Web Worker, Node süreci, mobilde yerel köprü) UciTransport ile soyutlanır.
 * Aynı anda tek analiz çalışır; istekler kuyruğa alınır.
 */
import { Chess } from 'chess.js';
import type { AnalysisEngine, AnalyzeOptions } from '@/domain/ports';
import type { PositionAnalysis } from '@/domain/types';
import { sideToMove } from '@/domain/chess/notation';
import { LineCollector, parseBestMove, parseInfoLine } from './uci';

export interface UciTransport {
  send(command: string): void;
  onLine(listener: (line: string) => void): void;
  terminate(): void;
}

interface Job {
  fen: string;
  options: AnalyzeOptions;
  resolve: (a: PositionAnalysis) => void;
  reject: (e: unknown) => void;
}

export class UciEngine implements AnalysisEngine {
  private queue: Job[] = [];
  private current: { job: Job; collector: LineCollector; stopped: boolean } | null = null;
  private ready: Promise<void>;
  private readyResolve!: () => void;
  private configuredMultiPv = -1;

  constructor(private readonly transport: UciTransport) {
    this.ready = new Promise((r) => (this.readyResolve = r));
    transport.onLine((line) => this.handleLine(line));
    transport.send('uci');
    transport.send('isready');
  }

  analyze(fen: string, options: AnalyzeOptions): Promise<PositionAnalysis> {
    const terminal = terminalAnalysis(fen);
    if (terminal) return Promise.resolve(terminal);
    return new Promise((resolve, reject) => {
      const job: Job = { fen, options, resolve, reject };
      if (options.signal?.aborted) return reject(abortError());
      options.signal?.addEventListener('abort', () => this.cancel(job), { once: true });
      this.queue.push(job);
      void this.pump();
    });
  }

  dispose(): void {
    this.queue.forEach((j) => j.reject(abortError()));
    this.queue = [];
    this.transport.terminate();
  }

  private cancel(job: Job) {
    const idx = this.queue.indexOf(job);
    if (idx >= 0) {
      this.queue.splice(idx, 1);
      job.reject(abortError());
    } else if (this.current?.job === job && !this.current.stopped) {
      this.current.stopped = true;
      this.transport.send('stop');
    }
  }

  private async pump() {
    if (this.current) return;
    const job = this.queue.shift();
    if (!job) return;
    await this.ready;
    if (this.current) {
      this.queue.unshift(job);
      return;
    }
    this.current = { job, collector: new LineCollector(sideToMove(job.fen)), stopped: false };
    if (this.configuredMultiPv !== job.options.multiPv) {
      this.transport.send(`setoption name MultiPV value ${job.options.multiPv}`);
      this.configuredMultiPv = job.options.multiPv;
    }
    this.transport.send(`position fen ${job.fen}`);
    this.transport.send(`go depth ${job.options.depth}`);
  }

  private handleLine(line: string) {
    if (line === 'readyok') {
      this.readyResolve();
      return;
    }
    const cur = this.current;
    if (!cur) return;
    const info = parseInfoLine(line);
    if (info) {
      const prevDepth = cur.collector.depth;
      cur.collector.push(info);
      if (info.multipv === 1 && info.depth > prevDepth && cur.job.options.onUpdate) {
        cur.job.options.onUpdate(this.result(cur.job.fen, cur.collector));
      }
      return;
    }
    if (parseBestMove(line) !== null) {
      this.current = null;
      if (cur.stopped) cur.job.reject(abortError());
      else cur.job.resolve(this.result(cur.job.fen, cur.collector));
      void this.pump();
    }
  }

  private result(fen: string, c: LineCollector): PositionAnalysis {
    return { fen, depth: c.depth, lines: c.snapshot() };
  }
}

/** Mat/pat pozisyonlarında motoru çalıştırmadan sonuç döner. */
function terminalAnalysis(fen: string): PositionAnalysis | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const value = chess.turn() === 'w' ? -10000 : 10000;
    return { fen, depth: 0, lines: [{ rank: 1, depth: 0, score: { kind: 'cp', value }, pv: [] }] };
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return { fen, depth: 0, lines: [{ rank: 1, depth: 0, score: { kind: 'cp', value: 0 }, pv: [] }] };
  }
  return null;
}

function abortError(): Error {
  const e = new Error('Analiz iptal edildi');
  e.name = 'AbortError';
  return e;
}
