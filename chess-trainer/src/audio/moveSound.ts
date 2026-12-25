import { Chess, type Move } from 'chess.js';
import type { SoundName } from './kit';

/** Oynanmış bir hamlenin sesi. Öncelik: oyun sonu > şah > terfi > rok > alma > hamle. */
export function soundForMove(move: Pick<Move, 'flags' | 'san' | 'after'>): SoundName {
  const after = new Chess(move.after);
  if (after.isGameOver()) return 'gameEnd';
  if (after.inCheck()) return 'check';
  if (move.flags.includes('p')) return 'promotion';
  if (/[kq]/.test(move.flags)) return 'castle';
  if (/[ce]/.test(move.flags)) return 'capture';
  return 'move';
}

/** Ardışık iki pozisyon arasındaki hamlenin sesi; ardışık değilse (oyunda atlama) düz hamle sesi. */
export function soundBetween(before: string, after: string): SoundName {
  const placement = after.split(' ')[0];
  const move = new Chess(before).moves({ verbose: true }).find((m) => m.after.split(' ')[0] === placement);
  return move ? soundForMove(move) : 'move';
}
