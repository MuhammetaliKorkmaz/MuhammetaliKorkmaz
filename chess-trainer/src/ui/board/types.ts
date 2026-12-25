import type { MoveClass } from '@/domain/types';

export type MarkKind = 'threat' | 'defend' | 'control' | 'opened' | 'opp' | 'exposed' | 'target' | 'step' | 'right' | 'wrong';

export interface SquareMark {
  kind: MarkKind;
  /** Karenin köşesinde kısa etiket (ör. varyant adım numarası) */
  label?: string;
}
export type SquareMarks = Record<string, SquareMark[]>;

/** Okun anlamı; rengi tasarım tokenından gelir (--arrow-*) */
export type ArrowKind = 'mine' | 'theirs' | 'best' | 'threat' | 'chance' | 'book';
export interface BoardArrow {
  from: string;
  to: string;
  kind: ArrowKind;
  /** 0-1; ör. az oynanan hamle daha soluk */
  strength?: number;
}

export interface MoveBadge {
  square: string;
  cls: MoveClass;
}

export function addMark(marks: SquareMarks, square: string, mark: SquareMark) {
  (marks[square] ??= []).push(mark);
}

/** Aynı iki kare arasında tek ok (ilk gelen kalır). */
export function uniqueArrows(arrows: BoardArrow[]): BoardArrow[] {
  const seen = new Set<string>();
  return arrows.filter((a) => a.from !== a.to && !seen.has(a.from + a.to) && !!seen.add(a.from + a.to));
}
