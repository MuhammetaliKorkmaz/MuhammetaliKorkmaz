import { detectMoveMotifs, hangingPieces, materialSwing } from './motifs';

const kinds = (fen: string, uci: string) => detectMoveMotifs(fen, uci).map((m) => m.kind);

describe('motif tespiti', () => {
  it('at çatalı (şah + kale)', () => {
    // Beyaz at d5 → c7: e8 şahı ve a8 kalesini çatallar
    const fen = 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1';
    const m = detectMoveMotifs(fen, 'd5c7');
    const fork = m.find((x) => x.kind === 'fork');
    expect(fork).toBeDefined();
    expect(fork!.targets.map((t) => t.type).sort()).toEqual(['k', 'r']);
    expect(m.some((x) => x.kind === 'check')).toBe(true);
  });

  it('açmaz (fil, atı şaha bağlar)', () => {
    const fen = '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1';
    const m = detectMoveMotifs(fen, 'f1b5');
    const pin = m.find((x) => x.kind === 'pin');
    expect(pin).toBeDefined();
    expect(pin!.targets[0]!.square).toBe('c6');
    expect(pin!.targets[1]!.type).toBe('k');
  });

  it('taşı asılı bırakmak', () => {
    // Vezir e2'den d3'e gidiyor, orada piyon tarafından alınabilir
    const fen = '4k3/8/8/4p3/8/8/4Q3/4K3 w - - 0 1';
    expect(kinds(fen, 'e2e4')).not.toContain('hangs-piece');
    const fen2 = '4k3/8/8/8/2p5/8/4Q3/4K3 w - - 0 1';
    expect(kinds(fen2, 'e2d3')).toContain('hangs-piece');
  });

  it('eşit alışverişte alan taş asılı sayılmaz', () => {
    const fen = '4k3/8/2p5/3n4/8/4N3/8/4K3 w - - 0 1';
    expect(kinds(fen, 'e3d5')).not.toContain('hangs-piece');
    expect(kinds(fen, 'e3d5')).toContain('capture');
  });

  it('şah kalkanını zayıflatmak', () => {
    const fen = 'r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 1';
    expect(kinds(fen, 'g2g4')).toContain('weakens-king');
    expect(kinds(fen, 'a2a3')).not.toContain('weakens-king');
  });

  it('asılı taşlar listesi', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 b - - 0 1';
    expect(hangingPieces(fen, 'b').map((p) => p.square)).toEqual(['d5']);
  });

  it('varyant sonunda materyal farkı', () => {
    const fen = 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1';
    expect(materialSwing(fen, ['d5c7', 'e8d7', 'c7a8'], 'w')).toBe(5);
  });
});
