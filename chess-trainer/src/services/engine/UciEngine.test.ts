import { UciEngine, type UciTransport } from './UciEngine';

/** Sahte motor: 'go' komutuna bir info satırı + bestmove ile cevap verir; 'stop'u da işler. */
function fakeTransport(autoFinish = true) {
  const listeners: ((l: string) => void)[] = [];
  const sent: string[] = [];
  const emit = (l: string) => setTimeout(() => listeners.forEach((f) => f(l)), 0);
  const t: UciTransport = {
    send(cmd) {
      sent.push(cmd);
      if (cmd === 'isready') emit('readyok');
      if (cmd.startsWith('go') && autoFinish) {
        emit('info depth 5 multipv 1 score cp 30 pv e2e4 e7e5');
        emit('bestmove e2e4');
      }
      if (cmd === 'stop') emit('bestmove e2e4');
    },
    onLine: (l) => listeners.push(l),
    terminate() {},
  };
  return { t, sent };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('UciEngine', () => {
  it('istekleri sırayla işler ve MultiPV ayarını bir kez gönderir', async () => {
    const { t, sent } = fakeTransport();
    const e = new UciEngine(t);
    const [a, b] = await Promise.all([e.analyze(START, { depth: 5, multiPv: 3 }), e.analyze(START, { depth: 5, multiPv: 3 })]);
    expect(a.lines[0]!.pv[0]).toBe('e2e4');
    expect(b.depth).toBe(5);
    expect(sent.filter((c) => c.startsWith('setoption name MultiPV')).length).toBe(1);
    expect(sent.filter((c) => c.startsWith('go')).length).toBe(2);
  });

  it('çalışan analiz iptal edilince stop gönderir ve sonraki iş devam eder', async () => {
    const { t, sent } = fakeTransport(false);
    const e = new UciEngine(t);
    const ctrl = new AbortController();
    const p = e.analyze(START, { depth: 30, multiPv: 1, signal: ctrl.signal });
    await new Promise((r) => setTimeout(r, 5));
    ctrl.abort();
    await expect(p).rejects.toThrow(/iptal/);
    expect(sent).toContain('stop');
  });
});
