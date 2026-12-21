/**
 * Aralıklı tekrar (SM-2'nin sadeleştirilmiş hali).
 * Başka bir algoritma (ör. FSRS) eklemek için aynı imzayla yeni bir fonksiyon yazmak yeterli.
 */
import type { SrsState } from '../types';

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

const DAY = 24 * 60 * 60 * 1000;
const GRADE_Q: Record<ReviewGrade, number> = { again: 1, hard: 3, good: 4, easy: 5 };

export function newSrsState(now: number): SrsState {
  return { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, due: now };
}

export function review(state: SrsState, grade: ReviewGrade, now: number): SrsState {
  const q = GRADE_Q[grade];
  const ease = Math.max(1.3, state.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  if (grade === 'again') {
    // Yanlış: 10 dakika sonra tekrar sor
    return { ease, interval: 0, repetitions: 0, lapses: state.lapses + 1, due: now + 10 * 60 * 1000, lastReviewedAt: now };
  }

  let interval: number;
  if (state.repetitions === 0) interval = grade === 'easy' ? 3 : 1;
  else if (state.repetitions === 1) interval = grade === 'hard' ? 3 : 6;
  else interval = Math.round(state.interval * (grade === 'hard' ? 1.2 : ease) * (grade === 'easy' ? 1.3 : 1));

  interval = Math.max(1, interval);
  return {
    ease,
    interval,
    repetitions: state.repetitions + 1,
    lapses: state.lapses,
    due: now + interval * DAY,
    lastReviewedAt: now,
  };
}

export function isDue(state: SrsState, now: number): boolean {
  return state.due <= now;
}
