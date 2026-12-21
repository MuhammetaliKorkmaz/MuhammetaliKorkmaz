/**
 * Tahta katmanlarını (oklar, kare işaretleri, parlama) domain verisinden üretir.
 * Saf fonksiyonlar — ekranlar arasında ortak kullanılır.
 */
import type { Color, EngineLine } from '@/domain/types';
import { moveInfluence, threatArrows } from '@/domain/chess/influence';
import { parseUci } from '@/domain/chess/notation';
import { addMark, type BoardArrow, type SquareMarks } from '@/ui/components/ChessBoard';

/** Motor adaylarının renkleri: 1. en iyi (yeşil), 2. mavi, 3. mor ... */
export const LINE_COLORS = ['rgba(38, 194, 129, 0.92)', 'rgba(92, 156, 255, 0.8)', 'rgba(178, 132, 255, 0.72)', 'rgba(255, 196, 0, 0.7)', 'rgba(255, 120, 170, 0.7)'];
export const ARROW = {
  threat: 'rgba(239, 77, 77, 0.9)',
  chance: 'rgba(242, 200, 75, 0.9)',
  mine: 'rgba(92, 156, 255, 0.85)',
  theirs: 'rgba(255, 149, 0, 0.85)',
  played: 'rgba(239, 77, 77, 0.85)',
  best: 'rgba(38, 194, 129, 0.92)',
};

/** Motorun aday hamleleri: her varyantın ilk hamlesi, kendi renginde. */
export function candidateArrows(lines: EngineLine[] | undefined, max = 3): BoardArrow[] {
  return (lines ?? []).slice(0, max).flatMap((l, i) => {
    const uci = l.pv[0];
    if (!uci) return [];
    const { from, to } = parseUci(uci);
    return [{ from, to, color: LINE_COLORS[i] ?? LINE_COLORS[0]! }];
  });
}

/** Bir varyantı adım adım gösterir: oklar + hedef karelerde 1, 2, 3... numaraları. */
export function lineSteps(pv: string[], steps = 4): { arrows: BoardArrow[]; marks: SquareMarks } {
  const arrows: BoardArrow[] = [];
  const marks: SquareMarks = {};
  pv.slice(0, steps).forEach((uci, i) => {
    const { from, to } = parseUci(uci);
    // Varyant sırası gelen tarafla başlar: çift adımlar onun, tek adımlar rakibin hamlesi
    arrows.push({ from, to, color: i % 2 === 0 ? ARROW.mine : ARROW.theirs });
    addMark(marks, to, { kind: 'step', label: String(i + 1) });
  });
  return { arrows, marks };
}

/** Asılı taşlara yönelik tehditler: kendi taşına (kırmızı) ve rakibin taşına (sarı = fırsat). */
export function threatLayer(fen: string, perspective: Color): BoardArrow[] {
  return threatArrows(fen).map((t) => ({ from: t.from, to: t.to, color: t.victim === perspective ? ARROW.threat : ARROW.chance }));
}

/** Hamle sonrası parlama: yeni taşın etki alanı + açılan hatlar + açıkta kalan taşlar. */
export function moveFlash(fenBefore: string, uci: string): SquareMarks {
  const inf = moveInfluence(fenBefore, uci);
  const marks: SquareMarks = {};
  if (!inf) return marks;
  inf.piece.threats.forEach((s) => addMark(marks, s, { kind: 'threat' }));
  inf.piece.defends.forEach((s) => addMark(marks, s, { kind: 'defend' }));
  inf.piece.controls.forEach((s) => addMark(marks, s, { kind: 'control' }));
  [...inf.opened.controls, ...inf.opened.threats, ...inf.opened.defends].forEach((s) => addMark(marks, s, { kind: 'opened' }));
  [...inf.opponentOpened.controls, ...inf.opponentOpened.threats, ...inf.opponentOpened.defends].forEach((s) => addMark(marks, s, { kind: 'opp' }));
  inf.exposed.forEach((s) => addMark(marks, s, { kind: 'exposed' }));
  inf.targets.forEach((s) => addMark(marks, s, { kind: 'target' }));
  return marks;
}
