import { buildRepertoire, findNode, openingStats, scorePercent, simplifyOpeningName } from './repertoire';
import { findBookDeviation } from './deviation';
import { parsePgn } from '../chess/notation';
import type { BookPosition, OpeningBook } from '../ports';
import { ITALIAN_PGN, SCHOLARS_MATE_PGN, game } from '@/test/fixtures';

describe('repertuvar', () => {
  const games = [
    game({ id: '1', pgn: ITALIAN_PGN, outcome: 'loss' }),
    game({ id: '2', pgn: ITALIAN_PGN, outcome: 'win' }),
    game({ id: '3', pgn: SCHOLARS_MATE_PGN, outcome: 'win' }),
    game({ id: '4', pgn: ITALIAN_PGN, userColor: 'b' }),
  ];
  it('aynı hamle dizileri birleşir, renge göre filtrelenir', () => {
    const tree = buildRepertoire(games, 'w', { maxPly: 6 });
    expect(tree.root.games).toBe(3);
    const e4 = tree.root.children[0]!;
    expect(e4.san).toBe('e4');
    expect(e4.games).toBe(3);
    const afterE5 = findNode(tree, 'e2e4 e7e5')!;
    expect(afterE5.children.map((c) => c.san).sort()).toEqual(['Nf3', 'Qh5']);
    expect(findNode(tree, 'e2e4 e7e5 g1f3')!.games).toBe(2);
    expect(scorePercent(findNode(tree, 'e2e4 e7e5 g1f3')!)).toBe(50);
  });
  it('açılış istatistiği ve ad sadeleştirme', () => {
    expect(openingStats([game({ id: 'x', pgn: '', openingName: 'Sicilian Defense 2.Nf3' })])[0]!.name).toBe('Sicilian Defense');
    expect(simplifyOpeningName('Italian Game Giuoco Piano 4.c3')).toBe('Italian Game Giuoco Piano');
  });
});

describe('kitaptan sapma', () => {
  // Sahte kitap: sadece 1.e4 e5 2.Nf3 biliniyor
  const known: Record<string, string[]> = {
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4'],
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -': ['e7e5'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['g1f3', 'f1c4'],
  };
  const book: OpeningBook = {
    lookup: async (fen): Promise<BookPosition> => {
      const key = fen.split(' ').slice(0, 4).join(' ');
      const moves = (known[key] ?? []).map((uci) => ({ uci, san: uci, games: 100, white: 40, draws: 30, black: 30 }));
      return { moves, totalGames: moves.length * 100 };
    },
  };
  it('2.Qh5 kitap dışı olarak bulunur', async () => {
    const dev = await findBookDeviation(parsePgn(SCHOLARS_MATE_PGN).moves, book, { maxPly: 20, minGames: 5 });
    expect(dev?.ply).toBe(3);
    expect(dev?.san).toBe('Qh5');
    expect(dev?.by).toBe('w');
    expect(dev?.bookMoves.map((b) => b.uci)).toEqual(['g1f3', 'f1c4']);
  });
});
