import type { UciTransport } from './UciEngine';

/** Tarayıcıda Stockfish WASM'ı bir Web Worker içinde çalıştırır. */
export function createWorkerTransport(url = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`): UciTransport {
  const worker = new Worker(url);
  const listeners: ((line: string) => void)[] = [];
  worker.onmessage = (e: MessageEvent) => {
    const data = typeof e.data === 'string' ? e.data : String(e.data);
    for (const line of data.split('\n')) if (line) listeners.forEach((l) => l(line));
  };
  return {
    send: (cmd) => worker.postMessage(cmd),
    onLine: (l) => listeners.push(l),
    terminate: () => worker.terminate(),
  };
}
