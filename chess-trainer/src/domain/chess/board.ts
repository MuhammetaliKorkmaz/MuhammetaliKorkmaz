/**
 * Motif tespiti için hafif tahta modeli ve saldırı geometrisi.
 * chess.js sadece sırası gelen tarafın hamlelerini verir; motif analizinde ise
 * "bu taş şu an neyi tehdit ediyor?" sorusunu her iki taraf için sormamız gerekir.
 */
import type { Color } from '../types';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface BoardPiece {
  type: PieceType;
  color: Color;
  square: string;
}

export const PIECE_VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

const FILES = 'abcdefgh';

export function sq(file: number, rank: number): string {
  return `${FILES[file]}${rank + 1}`;
}

export function coords(square: string): [number, number] {
  return [FILES.indexOf(square[0]!), Number(square[1]) - 1];
}

export class Board {
  private readonly grid = new Map<string, BoardPiece>();

  constructor(fen: string) {
    const rows = fen.split(' ')[0]!.split('/');
    rows.forEach((row, i) => {
      const rank = 7 - i;
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) {
          file += Number(ch);
          continue;
        }
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        const square = sq(file, rank);
        this.grid.set(square, { type: ch.toLowerCase() as PieceType, color, square });
        file++;
      }
    });
  }

  get(square: string): BoardPiece | undefined {
    return this.grid.get(square);
  }

  pieces(color?: Color): BoardPiece[] {
    const all = [...this.grid.values()];
    return color ? all.filter((p) => p.color === color) : all;
  }

  king(color: Color): BoardPiece | undefined {
    return this.pieces(color).find((p) => p.type === 'k');
  }

  /** Taşın saldırdığı kareler (kendi taşlarının olduğu kareler dahil = koruma). */
  attacksFrom(square: string): string[] {
    const piece = this.get(square);
    if (!piece) return [];
    const [f, r] = coords(square);
    const out: string[] = [];
    const add = (df: number, dr: number) => {
      const nf = f + df;
      const nr = r + dr;
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(sq(nf, nr));
    };
    const slide = (dirs: [number, number][]) => {
      for (const [df, dr] of dirs) {
        let nf = f + df;
        let nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const s = sq(nf, nr);
          out.push(s);
          if (this.grid.has(s)) break;
          nf += df;
          nr += dr;
        }
      }
    };
    switch (piece.type) {
      case 'p': {
        const dir = piece.color === 'w' ? 1 : -1;
        add(-1, dir);
        add(1, dir);
        break;
      }
      case 'n':
        for (const [df, dr] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const) add(df, dr);
        break;
      case 'k':
        for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) add(df, dr);
        break;
      case 'b':
        slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
        break;
      case 'r':
        slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        break;
      case 'q':
        slide([[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]);
        break;
    }
    return out;
  }

  /** Bir kareye saldıran (veya onu koruyan) belirtilen renkteki taşlar. */
  attackersOf(square: string, color: Color): BoardPiece[] {
    return this.pieces(color).filter((p) => this.attacksFrom(p.square).includes(square));
  }

  /** Taşı oynatılmış yeni tahta (kural denetlemez; hedefteki taş alınır). */
  moved(from: string, to: string): Board {
    const next = new Board('8/8/8/8/8/8/8/8');
    this.grid.forEach((p, s) => s !== from && next.grid.set(s, p));
    const piece = this.grid.get(from);
    if (piece) next.grid.set(to, { ...piece, square: to });
    return next;
  }

  /**
   * Karedeki taşı GERÇEKTEN alabilecek taşlar: attackersOf'tan farkı, şaha açmazda olan taşları
   * (alırsa kendi şahını açar) ve korunan bir taşa giden şahı saymamasıdır.
   */
  capturersOf(square: string, color: Color): BoardPiece[] {
    const enemy: Color = color === 'w' ? 'b' : 'w';
    const king = this.king(color);
    const checkers = new Set(king ? this.attackersOf(king.square, enemy).map((p) => p.square) : []);
    return this.attackersOf(square, color).filter((p) => {
      const next = this.moved(p.square, square);
      if (p.type === 'k') return next.attackersOf(square, enemy).length === 0;
      return !king || next.attackersOf(king.square, enemy).every((c) => checkers.has(c.square));
    });
  }

  materialFor(color: Color): number {
    return this.pieces(color)
      .filter((p) => p.type !== 'k')
      .reduce((s, p) => s + PIECE_VALUE[p.type], 0);
  }

  /** Beyaz - siyah materyal farkı (piyon birimi) */
  materialBalance(): number {
    return this.materialFor('w') - this.materialFor('b');
  }
}
