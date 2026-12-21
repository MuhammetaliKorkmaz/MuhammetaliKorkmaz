/**
 * Tahta katmanlarını (oklar, kare işaretleri, parlama) domain verisinden üretir.
 * Saf fonksiyonlar — ekranlar arasında ortak kullanılır.
 */
import type { Color } from '@/domain/types';
import { moveInfluence, threatArrows } from '@/domain/chess/influence';
import { parseUci } from '@/domain/chess/notation';
import { addMark, type BoardArrow, type SquareMarks } from '@/ui/components/ChessBoard';

export const ARROW = {
  threat: 'rgba(201, 78, 72, 0.88)',
  chance: 'rgba(227, 179, 61, 0.88)',
  mine: 'rgba(98, 140, 204, 0.88)',
  theirs: 'rgba(214, 140, 62, 0.88)',
  played: 'rgba(201, 78, 72, 0.88)',
  best: 'rgba(90, 158, 79, 0.9)',
};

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
