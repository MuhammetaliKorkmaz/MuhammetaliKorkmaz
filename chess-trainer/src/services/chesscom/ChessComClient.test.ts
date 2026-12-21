import { archivesToFetch, mapChessComGame, openingNameFromEcoUrl, type ChessComGame } from './ChessComClient';
import { SCHOLARS_MATE_PGN } from '@/test/fixtures';

const base: ChessComGame = {
  url: 'https://www.chess.com/game/live/1',
  pgn: SCHOLARS_MATE_PGN,
  end_time: 1700000000,
  time_class: 'blitz',
  rules: 'chess',
  eco: 'https://www.chess.com/openings/Kings-Pawn-Opening-Wayward-Queen-Attack',
  white: { username: 'Kardes', rating: 900, result: 'win' },
  black: { username: 'Ali', rating: 950, result: 'checkmated' },
};

describe('Chess.com eşleme', () => {
  it('kullanıcının rengini ve sonucunu bulur, kimlik profile özeldir', () => {
    const g = mapChessComGame(base, 'p1', 'ali')!;
    expect(g.userColor).toBe('b');
    expect(g.outcome).toBe('loss');
    expect(g.plyCount).toBe(7);
    expect(g.id).toBe('p1|https://www.chess.com/game/live/1');
    expect(g.openingName).toBe('Kings Pawn Opening Wayward Queen Attack');
    expect(g.playedAt).toBe(1700000000000);
  });
  it('beraberlik ve varyant oyunları', () => {
    expect(mapChessComGame({ ...base, black: { ...base.black, result: 'repetition' } }, 'p1', 'ali')!.outcome).toBe('draw');
    expect(mapChessComGame({ ...base, rules: 'chess960' }, 'p1', 'ali')).toBeNull();
    expect(mapChessComGame(base, 'p1', 'baskasi')).toBeNull();
  });
  it('sadece yeni aylar + son ay indirilir', () => {
    const all = ['a/2024/01', 'a/2024/02', 'a/2024/03'];
    expect(archivesToFetch(all, [])).toEqual(all);
    expect(archivesToFetch(all, ['a/2024/01', 'a/2024/02'])).toEqual(['a/2024/03']);
    expect(archivesToFetch(all, all)).toEqual(['a/2024/03']);
  });
  it('açılış adı', () => {
    expect(openingNameFromEcoUrl(undefined)).toBeUndefined();
  });
});
