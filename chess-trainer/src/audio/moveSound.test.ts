import { Chess } from 'chess.js';
import { soundBetween, soundForMove } from './moveSound';

const START = new Chess().fen();
const soundOf = (fen: string, san: string) => soundForMove(new Chess(fen).move(san));

describe('hamle sesi seçimi', () => {
  it('her hamle türünün kendi sesi var', () => {
    expect(soundOf(START, 'e4')).toBe('move');
    expect(soundOf('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'exd5')).toBe('capture');
    expect(soundOf('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'O-O')).toBe('castle');
    expect(soundOf('8/P7/8/8/8/2k5/8/K7 w - - 0 1', 'a8=Q')).toBe('promotion');
    expect(soundOf('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra8+')).toBe('check');
    expect(soundOf('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'Ra8#')).toBe('gameEnd');
  });
  it('iki pozisyondan hamleyi bulur; atlamada düz hamle', () => {
    const c = new Chess();
    c.move('e4');
    const e4 = c.fen();
    c.move('d5');
    c.move('exd5');
    expect(soundBetween(START, e4)).toBe('move');
    expect(soundBetween(START, c.fen())).toBe('move');
    c.undo();
    const d5 = c.fen();
    c.move('exd5');
    expect(soundBetween(d5, c.fen())).toBe('capture');
  });
});
