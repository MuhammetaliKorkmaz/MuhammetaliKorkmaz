/**
 * "Bu hamlenin fikri ne?" — her hamle için iki kısa cümle:
 *   why:  hamlenin yaptığı iş (merkez, gelişim, hat açma, tehdit, rok...)
 *   then: rakibin nasıl karşılık vereceği ya da vermezse ne olacağı
 * Bilinen açılışların anahtar hamlelerinde elle yazılmış notlar (i18n/openingNotes.tr.ts) önceliklidir;
 * geri kalanında cümle, tahtadan çıkarılan gerçek özelliklerden kurulur (i18n/phrases.tr.ts → IDEA).
 */
import { Chess } from 'chess.js';
import { IDEA } from '@/i18n/phrases.tr';
import { PIECE_NAME } from '@/i18n/tr';
import { noteFor } from '@/i18n/openingNotes.tr';
import { Board, PIECE_VALUE, type PieceType } from '../chess/board';
import { moveInfluence } from '../chess/influence';
import { parseUci } from '../chess/notation';
import { fill } from '../explain/phrasing';
import type { Color } from '../types';

export interface MoveIdea {
  why: string;
  then?: string;
}

export interface IdeaContext {
  /** Başlangıçtan bu hamleye kadar SAN dizisi (hamle dahil); elle yazılmış notu bulmak için */
  sans?: string[];
  /** Bu hamleden sonra kitaptaki en önemli devam */
  reply?: { uci: string; san: string; name?: string };
}

const CENTER = ['d4', 'e4', 'd5', 'e5'];
/** Kare listesi, Türkçe tekil/çoğul ekleriyle */
const sqs = (xs: string[]) => {
  const many = xs.length > 1;
  return { squaresAcc: `${list(xs)} ${many ? 'karelerini' : 'karesini'}`, squaresIn: `${list(xs)} ${many ? 'karelerindeki' : 'karesindeki'}`, squaresOn: `${list(xs)} ${many ? 'kareleri' : 'karesi'}` };
};
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ve ${xs[xs.length - 1]}`);

/** Hamlenin en önemli işini anlatan cümle (yalnız tahtadan okunabilen gerçekler). */
export function describeWork(fenBefore: string, uci: string): string {
  const chess = new Chess(fenBefore);
  const move = chess.move(parseUci(uci));
  const me: Color = move.color;
  const type = move.piece as PieceType;
  const after = new Board(move.after);
  const attacks = after.attacksFrom(move.to);
  const inf = moveInfluence(fenBefore, uci)!;
  const v = { piece: PIECE_NAME[type], to: move.to };
  const parts: string[] = [];
  const add = (t: string, vars: Record<string, string> = {}) => parts.push(fill(t, { ...v, ...vars }));
  const isEnemy = (s: string) => { const p = after.get(s); return !!p && p.color !== me; };

  if (move.san.includes('#')) add(IDEA.mate);
  else if (move.san.includes('+')) add(IDEA.check);

  if (/[kq]/.test(move.flags)) add(IDEA.castle);
  if (move.captured) add(IDEA.capture, { target: PIECE_NAME[move.captured as PieceType] });

  if (type === 'p') {
    const center = attacks.filter((s) => CENTER.includes(s));
    if (CENTER.includes(move.to) && !move.captured) add(center.length ? IDEA.pawnCenter : IDEA.pawnCenterPlain, sqs(center));
    else if (/^[gb][36]$/.test(move.to)) add(IDEA.pawnFianchetto);
    else if (!move.captured) {
      const hit = center.filter(isEnemy);
      const held = attacks.filter((s) => after.get(s)?.color === me && CENTER.includes(s));
      if (hit.length) add(IDEA.pawnStrike, sqs(hit));
      else if (held.length) add(IDEA.pawnSupport, sqs(held));
      else if (center.length) add(IDEA.pawnControl, sqs(center));
      else if (/^[ah]/.test(move.to)) add(IDEA.pawnLuft, sqs(attacks));
    }
    const openers = after.pieces(me).filter((p) => ['b', 'q'].includes(p.type) && after.attacksFrom(p.square).some((s) => inf.opened.controls.includes(s)));
    if (openers.length && parts.length < 2 && !/^[gb][36]$/.test(move.to)) add(IDEA.opens, { pieces: list([...new Set(openers.map((p) => PIECE_NAME[p.type]))]) });
  } else if (type !== 'k') {
    const kingSquare = after.king(me === 'w' ? 'b' : 'w')?.square;
    const targets = inf.piece.threats.filter((s) => s !== kingSquare && (after.attackersOf(s, me === 'w' ? 'b' : 'w').length === 0 || PIECE_VALUE[after.get(s)!.type] > PIECE_VALUE[type]));
    if (targets.length && !move.captured) add(IDEA.attacks, { targets: list(targets.map((s) => `${s} karesindeki ${PIECE_NAME[after.get(s)!.type]}`)) });
    const home = me === 'w' ? '1' : '8';
    const center = attacks.filter((s) => CENTER.includes(s));
    if (type === 'b' && /^[gb][27]$/.test(move.to)) add(IDEA.fianchetto);
    else if ((type === 'n' || type === 'b') && move.from[1] === home && parts.length < 2) add(center.length ? IDEA.developCenter : IDEA.develop, sqs(center));
    else if (type === 'r' && !after.pieces(me).some((p) => p.type === 'p' && p.square[0] === move.to[0])) add(IDEA.rookFile, { file: move.to[0]! });
    else if (parts.length < 2 && center.length) add(IDEA.pieceCenter, sqs(center));
  }
  return parts.slice(0, 2).join(' ') || fill(IDEA.quiet, v);
}

export function moveIdea(fenBefore: string, uci: string, ctx: IdeaContext = {}): MoveIdea {
  const note = ctx.sans && noteFor(ctx.sans);
  const why = note?.why ?? describeWork(fenBefore, uci);
  if (note?.then) return { why, then: note.then };

  const chess = new Chess(fenBefore);
  const move = chess.move(parseUci(uci));
  const inf = moveInfluence(fenBefore, uci)!;
  const prize = inf.targets.filter((s) => inf.piece.threats.includes(s)).map((s) => new Board(move.after).get(s)!)[0];
  let then: string | undefined;
  if (prize && !chess.inCheck()) then = fill(IDEA.ifIgnored, { target: `${prize.square} karesindeki ${PIECE_NAME[prize.type]}` });
  if (ctx.reply) {
    const work = describeWork(move.after, ctx.reply.uci);
    const reply = fill(ctx.reply.name ? IDEA.replyNamed : IDEA.reply, { reply: ctx.reply.san, name: ctx.reply.name, work: work.charAt(0).toLocaleLowerCase('tr') + work.slice(1) });
    then = then ? `${then} ${reply}` : reply;
  }
  return { why, then };
}
