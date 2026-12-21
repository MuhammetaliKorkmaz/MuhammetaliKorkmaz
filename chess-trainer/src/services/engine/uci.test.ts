import { LineCollector, parseBestMove, parseInfoLine } from './uci';

describe('UCI çözümleme', () => {
  it('info satırı', () => {
    const i = parseInfoLine('info depth 12 seldepth 18 multipv 2 score cp -35 nodes 1000 nps 1 pv e7e5 g1f3 b8c6');
    expect(i).toEqual({ depth: 12, multipv: 2, score: { kind: 'cp', value: -35 }, pv: ['e7e5', 'g1f3', 'b8c6'] });
  });
  it('mat skoru ve sınır değerler', () => {
    expect(parseInfoLine('info depth 5 multipv 1 score mate 3 pv h5f7')?.score).toEqual({ kind: 'mate', value: 3 });
    expect(parseInfoLine('info depth 5 multipv 1 score cp 20 lowerbound pv e2e4')).toBeNull();
    expect(parseInfoLine('info string NNUE enabled')).toBeNull();
  });
  it('bestmove', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMove('info depth 1')).toBeNull();
  });
  it('siyah sıradayken skor beyaz açısına çevrilir', () => {
    const c = new LineCollector('b');
    c.push({ depth: 10, multipv: 1, score: { kind: 'cp', value: 50 }, pv: ['e7e5'] });
    expect(c.snapshot()[0]!.score).toEqual({ kind: 'cp', value: -50 });
  });
});
