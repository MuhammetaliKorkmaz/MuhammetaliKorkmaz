/**
 * "Karo" taş seti — bu uygulama için çizildi (GPL-3.0-or-later, projeyle aynı lisans).
 * 100x100 tuval, düz geometrik gövde + tek iç çizgi. Renkler tasarım tokenlarından gelir:
 *   body: gövde dolgusu (kalın kontur alır), line: gövde üstüne iç çizgiler, dot: küçük dolu ayrıntılar.
 * Hepsi aynı kaideyi paylaşır; siluet farkı gövdenin üst yarısındadır (küçük boyda okunabilirlik).
 */
import type { PieceType } from '@/domain/chess/board';

export interface PieceShape {
  body: string[];
  line?: string[];
  dot?: string[];
}

const BASE = 'M22 88 L22 81 Q22 77 26 77 L74 77 Q78 77 78 81 L78 88 Z';

export const PIECE_SHAPES: Record<PieceType, PieceShape> = {
  p: {
    body: ['M28 88 L28 82 Q28 78 32 78 L68 78 Q72 78 72 82 L72 88 Z', 'M36 78 L43 54 L57 54 L64 78 Z', 'M50 27 L61.3 31.7 L66 43 L61.3 54.3 L50 59 L38.7 54.3 L34 43 L38.7 31.7 Z'],
  },
  r: {
    body: [BASE, 'M30 77 L34 45 L66 45 L70 77 Z', 'M26 45 L26 20 L38 20 L38 29 L44 29 L44 20 L56 20 L56 29 L62 29 L62 20 L74 20 L74 45 Z'],
    line: ['M34 58 L66 58'],
  },
  n: {
    body: [BASE, 'M31 77 Q31 62 43 53 L33 57 Q27 59 23 53 L20 47 Q19 44 22 41 L38 25 L39 13 L49 21 Q73 26 74 55 L74 77 Z'],
    line: ['M56 32 Q65 41 65 58 L65 68'],
    dot: ['M41 33 L45 37 L41 41 L37 37 Z'],
  },
  b: {
    body: [BASE, 'M35 77 L41 63 L59 63 L65 77 Z', 'M50 20 Q71 37 66 53 Q64 60 58 64 L42 64 Q36 60 34 53 Q29 37 50 20 Z', 'M50 9 L55.5 14.5 L50 20 L44.5 14.5 Z'],
    line: ['M50 34 L50 52', 'M41 43 L59 43'],
  },
  q: {
    body: [BASE, 'M29 77 L18 34 L34 50 L38 24 L50 46 L62 24 L66 50 L82 34 L71 77 Z', 'M18 24 L23 29 L18 34 L13 29 Z', 'M38 13 L43.5 18.5 L38 24 L32.5 18.5 Z', 'M62 13 L67.5 18.5 L62 24 L56.5 18.5 Z', 'M82 24 L87 29 L82 34 L77 29 Z'],
    line: ['M32 66 L68 66'],
  },
  k: {
    body: [BASE, 'M31 77 L22 46 Q22 34 34 34 Q44 34 50 44 Q56 34 66 34 Q78 34 78 46 L69 77 Z', 'M45 44 L45 27 L36 27 L36 18 L45 18 L45 9 L55 9 L55 18 L64 18 L64 27 L55 27 L55 44 L50 50 Z'],
    line: ['M33 66 L67 66', 'M50 50 L50 66'],
  },
};
