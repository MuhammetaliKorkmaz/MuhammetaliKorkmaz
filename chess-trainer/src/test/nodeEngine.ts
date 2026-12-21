/** Testlerde gerçek Stockfish'i Node içinde çalıştıran UCI taşıyıcısı. */
import { createRequire } from 'node:module';
import type { UciTransport } from '@/services/engine/UciEngine';

export function createNodeTransport(): UciTransport {
  const require = createRequire(import.meta.url);
  const listeners: ((line: string) => void)[] = [];
  const engine = require('stockfish')('lite-single', (line: string) => listeners.forEach((l) => l(line)));
  return {
    send: (cmd) => engine.processCommand(cmd),
    onLine: (l) => listeners.push(l),
    terminate: () => engine.terminate?.(),
  };
}
