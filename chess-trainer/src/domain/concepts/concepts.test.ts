import { detectConcepts } from './concepts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const kinds = (fen: string, uci: string, ply = 1, phase: 'opening' | 'middlegame' | 'endgame' = 'opening') =>
  detectConcepts(fen, uci, { ply, phase }).map((c) => `${c.kind}:${c.polarity}`);

describe('konumsal kavramlar', () => {
  it('merkez piyonu ve gelişim', () => {
    expect(kinds(START, 'e2e4')).toContain('center-pawn:good');
    expect(kinds(START, 'g1f3')).toContain('develops:good');
  });

  it('erken vezir ve kenardaki at', () => {
    const afterE4E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    expect(kinds(afterE4E5, 'd1h5', 3)).toContain('early-queen:bad');
    expect(kinds(START, 'g1h3')).toContain('knight-rim:bad');
  });

  it('rok iyi, şahı yürütüp rok hakkını kaybetmek kötü', () => {
    const fen = 'r3k2r/pppq1ppp/2npbn2/4p3/4P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8';
    expect(kinds(fen, 'e1g1', 15)).toContain('castles:good');
    expect(kinds(fen, 'e1e2', 15)).toContain('loses-castling:bad');
    expect(kinds(fen, 'h1g1', 15)).toContain('loses-castling:bad');
  });

  it('gelişmiş taşı tekrar oynamak', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2';
    expect(kinds(fen, 'f3g5', 3)).toContain('moves-developed-piece:bad');
  });

  it('çift piyon ve öndeyken değişim', () => {
    // Siyah bxc6 ile çift piyon yapıyor
    const fen = 'r1bqkbnr/pppp1ppp/2B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4';
    expect(kinds(fen, 'b7c6', 8)).toContain('doubled-pawns:bad');
    // Beyaz bir kale önde, kale değişiyor
    const ahead = '3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1';
    expect(kinds(ahead, 'd1d8', 40, 'middlegame')).toContain('trade-when-ahead:good');
  });

  it('açık hatta kale, oyun sonunda şah aktivitesi, geçer piyon', () => {
    expect(kinds('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1d1', 30, 'middlegame')).toContain('rook-open-file:good');
    expect(kinds('8/5k2/8/8/8/8/5K2/8 w - - 0 1', 'f2e3', 60, 'endgame')).toContain('king-activity:good');
    expect(kinds('8/5k2/8/2P5/8/8/5K2/8 w - - 0 1', 'c5c6', 60, 'endgame')).toContain('passed-pawn:good');
  });
});
