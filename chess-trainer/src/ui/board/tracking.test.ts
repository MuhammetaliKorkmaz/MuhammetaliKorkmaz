import { Chess } from 'chess.js';
import { trackPosition } from './tracking';

const at = (t: ReturnType<typeof trackPosition>, sq: string) => t.pieces.find((p) => p.square === sq);

describe('taş takibi', () => {
  it('oynanan taş kimliğini korur, alınan taş ayrılır', () => {
    const c = new Chess('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
    const a = trackPosition(null, c.fen());
    const pawn = at(a, 'e4')!.id;
    c.move('exd5');
    const b = trackPosition(a, c.fen());
    expect(at(b, 'd5')!.id).toBe(pawn);
    expect(b.gone.map((p) => p.square)).toEqual(['d5']);
  });
  it('rokta şah ve kale, terfide piyon izlenir', () => {
    const c = new Chess('4k3/P7/8/8/8/8/8/4K2R w K - 0 1');
    const a = trackPosition(null, c.fen());
    c.move('O-O');
    const b = trackPosition(a, c.fen());
    expect(at(b, 'g1')!.id).toBe(at(a, 'e1')!.id);
    expect(at(b, 'f1')!.id).toBe(at(a, 'h1')!.id);
    const d = new Chess('4k3/P7/8/8/8/8/8/4K2R w K - 0 1');
    d.move('a8=Q');
    expect(at(trackPosition(a, d.fen()), 'a8')).toMatchObject({ id: at(a, 'a7')!.id, type: 'q' });
  });
  it('DOM sırası pozisyondan bağımsız sabittir', () => {
    const c = new Chess();
    const a = trackPosition(null, c.fen());
    c.move('Nf3');
    expect(trackPosition(a, c.fen()).pieces.map((p) => p.id)).toEqual(a.pieces.map((p) => p.id));
  });
});
