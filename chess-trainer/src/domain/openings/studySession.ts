/**
 * Bir hattın çalışma oturumu — saf durum makinesi (arayüz, ses ve gecikme bilmez).
 *  1) Öğren: hatta yeni hamle varsa baştan sona gösterilerek oynatılır; hafızaya işlenmez.
 *  2) Sorgu: her hamle ezberden sorulur; İLK cevap hafızaya işlenir. Yanlışta hamle gösterilir ve yine oynatılır.
 */
import type { AnswerQuality } from './mastery';

export type StudyPhase = 'learn' | 'quiz' | 'done';

export interface StudyState {
  phase: StudyPhase;
  moves: string[];
  ownIsEven: boolean;
  /** Sıradaki hamlenin sırası */
  at: number;
  /** Bu hamlede yanlış yapıldı / ipucu alındı mı */
  missed: boolean;
  hinted: boolean;
  correct: number;
  asked: number;
}

export type StudyAnswer =
  | { kind: 'right'; state: StudyState; record?: AnswerQuality }
  | { kind: 'wrong'; state: StudyState; record?: AnswerQuality };

export function startStudy(moves: string[], color: 'w' | 'b', hasUnseen: boolean): StudyState {
  return { phase: hasUnseen ? 'learn' : 'quiz', moves, ownIsEven: color === 'w', at: 0, missed: false, hinted: false, correct: 0, asked: 0 };
}

export const isOwnTurn = (s: StudyState) => s.phase !== 'done' && s.at < s.moves.length && (s.at % 2 === 0) === s.ownIsEven;
export const expected = (s: StudyState): string | undefined => (s.phase === 'done' ? undefined : s.moves[s.at]);
/** Doğru hamle tahtada gösterilsin mi: öğrenirken hep, sorguda ancak yanlıştan sonra */
export const reveals = (s: StudyState) => s.phase === 'learn' || s.missed;

/** Sıradaki hamleyi oynanmış sayar; sorguda hat bitince oturum biter. */
function advance(s: StudyState): StudyState {
  const next = { ...s, at: s.at + 1, missed: false, hinted: false };
  return s.phase === 'quiz' && next.at >= s.moves.length ? { ...next, phase: 'done' } : next;
}

/** Öğrenme turu bitti; son pozisyon hâlâ tahtada */
export const learned = (s: StudyState) => s.phase === 'learn' && s.at >= s.moves.length;

/** Sıra kullanıcıda değilken bir sonraki adım: rakibin hamlesi ya da öğrenme turundan sorguya geçiş. */
export function playReply(s: StudyState): StudyState {
  if (learned(s)) return { ...s, phase: 'quiz', at: 0, missed: false, hinted: false };
  return isOwnTurn(s) || s.phase === 'done' ? s : advance(s);
}

export const takeHint = (s: StudyState): StudyState => ({ ...s, hinted: true });

export function answer(s: StudyState, uci: string): StudyAnswer {
  const right = uci === expected(s);
  if (s.phase === 'learn') return right ? { kind: 'right', state: advance(s) } : { kind: 'wrong', state: s };
  if (!right) {
    const first = !s.missed;
    return { kind: 'wrong', state: { ...s, missed: true, asked: s.asked + (first ? 1 : 0) }, record: first ? 'missed' : undefined };
  }
  if (s.missed) return { kind: 'right', state: advance(s) };
  return { kind: 'right', state: advance({ ...s, correct: s.correct + 1, asked: s.asked + 1 }), record: s.hinted ? 'with-hint' : 'first-try' };
}
