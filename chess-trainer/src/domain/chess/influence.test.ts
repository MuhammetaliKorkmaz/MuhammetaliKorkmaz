import { legalTargets, moveInfluence, pieceInfluence, threatArrows } from './influence';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('taş etkileşimi', () => {
  it('piyon çekilince filin çaprazı açılır (opened)', () => {
    const inf = moveInfluence(START, 'e2e4')!;
    // f1 fili artık e2, d3, c4, b5, a6 karelerini görüyor; d1 veziri de e2..h5 çaprazını
    expect(inf.opened.controls).toEqual(expect.arrayContaining(['d3', 'c4', 'b5', 'a6', 'f3', 'g4', 'h5']));
    expect(inf.opened.threats).toEqual([]);
  });

  it('yeni konan vezirin tehdit ve koruma alanı', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const inf = moveInfluence(fen, 'd1h5')!;
    expect(inf.piece.threats).toEqual(expect.arrayContaining(['e5', 'f7', 'h7']));
    expect(inf.piece.defends).toEqual(expect.arrayContaining(['h2']));
    expect(inf.targets).toContain('e5'); // e5 piyonu artık korumasız ve saldırı altında
  });

  it('rakibin açılan hattı: c3 piyonu ilerleyince siyah fil e1 kalesine bakar', () => {
    const fen = '4k3/8/8/8/1b6/2P5/8/4R2K w - - 0 1';
    const inf = moveInfluence(fen, 'c3c4')!;
    expect(inf.opponentOpened.controls).toEqual(['d2']); // c3'e zaten bakıyordu
    expect(inf.opponentOpened.threats).toEqual(['e1']);
    expect(inf.exposed).toContain('e1'); // kale artık korumasız ve saldırı altında
  });

  it('yasadışı hamle için null', () => {
    expect(moveInfluence(START, 'e2e5')).toBeNull();
  });

  it('tek taşın etki alanı', () => {
    const inf = pieceInfluence(START, 'g1');
    expect(inf.controls.sort()).toEqual(['f3', 'h3']);
    expect(inf.defends).toEqual(['e2']);
  });

  it('tehdit okları her iki taraf için', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1';
    expect(threatArrows(fen)).toEqual([{ from: 'd1', to: 'd5', victim: 'b' }]);
  });

  it('açmazdaki taşın yapamayacağı alış tehdit sayılmaz', () => {
    const fen = 'r3k2r/pp4pp/4q3/2bp4/8/P3B1P1/2P2P1P/R2QK2R w KQkq - 2 20';
    expect(threatArrows(fen).filter((t) => t.to === 'c5')).toEqual([]);
    // Açmazdaki taş koruyamaz da: d7 atı e8 şahına bağlı, f6 filini koruyamaz
    const pinned = '4k3/3n4/5b2/1B6/8/8/8/4KR2 w - - 0 1';
    expect(threatArrows(pinned)).toContainEqual({ from: 'f1', to: 'f6', victim: 'b' });
  });

  it('yasal hedefler', () => {
    expect(legalTargets(START, 'g1').sort()).toEqual(['f3', 'h3']);
    expect(legalTargets(START, 'e4')).toEqual([]);
  });
});
