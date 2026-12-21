import type { GameRecord } from '@/domain/types';

/** Siyahın 3...Nf6?? ile mat olduğu kısa oyun (Çoban matı). */
export const SCHOLARS_MATE_PGN = `[Event "Test"]
[White "kardes"]
[Black "ben"]
[Result "1-0"]
[ECO "C20"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0`;

export const ITALIAN_PGN = `[Event "Test"]
[White "ben"]
[Black "rakip"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 0-1`;

export function game(partial: Partial<GameRecord> & Pick<GameRecord, 'id' | 'pgn'>): GameRecord {
  return {
    profileId: 'p1',
    source: 'pgn',
    white: 'ben',
    black: 'rakip',
    result: '1-0',
    userColor: 'w',
    outcome: 'win',
    playedAt: 0,
    timeClass: 'blitz',
    plyCount: 10,
    ...partial,
  };
}
