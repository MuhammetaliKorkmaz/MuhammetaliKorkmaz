/**
 * Bir oyunda kitaptan (açılış teorisinden) ilk sapılan hamleyi bulur
 * ve açılış bölümündeki hataları listeler.
 */
import type { OpeningBook } from '../ports';
import type { ParsedMove } from '../chess/notation';
import type { Color, GameAnalysis, MoveAnalysis } from '../types';
import { isError } from '../analysis/classify';

export interface BookDeviation {
  ply: number;
  san: string;
  uci: string;
  /** Sapan taraf */
  by: Color;
  /** O pozisyonda kitapta en çok oynanan hamleler */
  bookMoves: { san: string; uci: string; games: number }[];
  /** Kitaptaki son ortak pozisyonun açılış adı */
  openingName?: string;
}

export interface DeviationOptions {
  maxPly: number;
  /** Bir hamlenin "kitap" sayılması için gereken minimum oyun sayısı */
  minGames: number;
}

/**
 * Kitap pozisyonları sırayla sorgulanır; ilk "kitapta olmayan" hamlede durulur.
 * Sorgu sayısı sapma noktası kadardır (genelde 5-15 istek), sonuçlar önbelleğe alınabilir.
 */
export async function findBookDeviation(
  moves: ParsedMove[],
  book: OpeningBook,
  options: DeviationOptions,
): Promise<BookDeviation | null> {
  let openingName: string | undefined;
  for (const m of moves.slice(0, options.maxPly)) {
    const pos = await book.lookup(m.fenBefore);
    if (pos.opening) openingName = `${pos.opening.eco} ${pos.opening.name}`;
    const known = pos.moves.filter((b) => b.games >= options.minGames);
    if (known.length === 0) return null; // kitap bitti; kimse sapmadı, pozisyon kitabın dışında
    if (!known.some((b) => b.uci === m.uci)) {
      return {
        ply: m.ply,
        san: m.san,
        uci: m.uci,
        by: m.color,
        bookMoves: known.slice(0, 5).map((b) => ({ san: b.san, uci: b.uci, games: b.games })),
        openingName,
      };
    }
  }
  return null;
}

/** Açılış bölümünde kullanıcının yaptığı hatalar. */
export function openingMistakes(analysis: GameAnalysis, userColor: Color, maxPly: number): MoveAnalysis[] {
  return analysis.moves.filter((m) => m.ply <= maxPly && m.color === userColor && isError(m.classification));
}
