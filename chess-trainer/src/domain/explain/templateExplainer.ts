/**
 * İnternet ve API anahtarı gerektirmeyen, kural tabanlı Türkçe açıklayıcı.
 * Cümleler src/i18n/phrases.tr.ts dosyasındaki
 * hazır cümle bankasından gelir; burada sadece hangi cümlenin ne zaman söyleneceğine karar verilir.
 *
 * Anlatım sırası:
 *  1. Hamlenin değeri (sınıf + kazanma şansı değişimi)
 *  2. Neden kötü: kendi zararları (asılı taş, şah güvenliği) ve konumsal sorunlar
 *  3. "Bunu oynarsan rakip şunu yapar": çürütme varyantı ve materyal sonucu
 *  4. Daha iyisi ve fikri (taktik motifler + konumsal kavramlar)
 *  5. Ek bağlam: kaçan fırsat, açılış prensipleri, kitap, insan istatistiği
 */
import { PIECE_NAME } from '@/i18n/tr';
import * as P from '@/i18n/phrases.tr';
import type { Motif, MotifPiece } from '../motifs/motifs';
import type { Concept, Polarity } from '../concepts/concepts';
import { isError } from '../analysis/classify';
import { formatScore } from '../analysis/eval';
import type { LineInsight, MoveInsight } from './insight';
import { capitalize, fill, pick, say, seedOf } from './phrasing';

const piece = (p: MotifPiece) => `${p.square} karesindeki ${PIECE_NAME[p.type]}`;
const pieceList = (ps: MotifPiece[]) => ps.map(piece).join(' ve ');

/** Bir taktik motifi tek cümleyle anlatır. */
export function describeMotif(m: Motif): string | undefined {
  const actor = m.actor ? PIECE_NAME[m.actor.type] : '';
  switch (m.kind) {
    case 'checkmate':
      return 'Mat!';
    case 'check':
      return `${capitalize(actor)} şah çekiyor.`;
    case 'capture':
      return m.targets[0] ? `${capitalize(actor)} ${PIECE_NAME[m.targets[0].type]} alıyor.` : undefined;
    case 'fork':
      return `Çatal: ${actor} aynı anda birden fazla taşı tehdit ediyor (${pieceList(m.targets)}); hepsi birden kurtarılamaz.`;
    case 'pin':
      return m.targets.length === 2
        ? `Açmaz: ${piece(m.targets[0]!)}, arkasındaki ${PIECE_NAME[m.targets[1]!.type]} yüzünden hareket edemiyor.`
        : undefined;
    case 'discovered-attack':
      return `Açarak saldırı: hattın açılmasıyla ${actor} artık yeni bir hedefi tehdit ediyor: ${pieceList(m.targets)}.`;
    case 'promotion':
      return 'Piyon terfi ediyor.';
    case 'hangs-piece':
      return `Bu hamleden sonra ${pieceList(m.targets)} korumasız/asılı kalıyor.`;
    case 'attacks-hanging':
      return `${capitalize(actor)} savunması zayıf bir taşı tehdit ediyor: ${pieceList(m.targets)}.`;
    case 'weakens-king':
      return 'Şahın önündeki piyon kalkanı zayıflıyor; şah saldırıya açık hale geliyor.';
  }
}

/** Materyal farkını isim öbeği olarak verir: "bir at/fil değerinde materyal". */
export function materialNoun(swing: number): string | undefined {
  const abs = Math.abs(swing);
  if (abs < 1.5) return undefined;
  if (abs >= 8) return 'bir vezir değerinde materyal';
  if (abs >= 4.5) return 'bir kale değerinde materyal';
  if (abs >= 2.5) return 'bir hafif taş (at/fil) değerinde materyal';
  return `${Math.round(abs)} piyon`;
}

function motifSentences(line: LineInsight, kinds?: Motif['kind'][]): string[] {
  const mate = line.motifs.some((m) => m.kind === 'checkmate');
  return line.motifs
    .filter((m) => !kinds || kinds.includes(m.kind))
    .filter((m) => !mate || m.kind === 'checkmate') // mat varsa diğer ayrıntılar gereksiz
    .map(describeMotif)
    .filter((s): s is string => !!s);
}

/** Kavram cümleleri (aynı türden bir tane). */
export function conceptSentences(concepts: Concept[], polarity: Polarity, seed: number, exclude: Concept['kind'][] = []): string[] {
  const seen = new Set<string>();
  return concepts
    .filter((c) => c.polarity === polarity && !exclude.includes(c.kind) && !seen.has(c.kind) && seen.add(c.kind))
    .map((c, i) => capitalize(say(P.CONCEPT_PHRASES[c.kind], seed, { piece: c.piece ? PIECE_NAME[c.piece] : 'taş', square: c.square }, i)));
}

/** Yapılandırılmış içgörüden paragraflar üretir. */
export function explainWithTemplate(insight: MoveInsight): string {
  const seed = seedOf(insight.fenBefore + insight.played.uci);
  const out: string[] = [];
  const error = isError(insight.classification);
  const best = insight.best;
  const vars = {
    move: insight.moveLabel,
    loss: Math.round(insight.winPercentLoss),
    evalBefore: formatScore(insight.evalBefore),
    evalAfter: formatScore(insight.evalAfter),
    best: best?.san,
    evalBest: best ? formatScore(best.score) : undefined,
  };

  // 1. Hamlenin değeri
  out.push(say(P.CLASSIFICATION_PHRASES[insight.classification], seed, vars));

  if (error) {
    // 2. Neden kötü — kendi zararları + konumsal sorunlar
    const own = motifSentences(insight.played, ['hangs-piece', 'weakens-king']);
    const badConcepts = conceptSentences(insight.played.concepts, 'bad', seed);
    if (own.length || badConcepts.length) {
      const intro = badConcepts.length && !own.length ? pick(P.CONCEPT_INTRO.playedBad, seed) : '';
      out.push(intro + [...own, ...badConcepts].join(' '));
    }

    // 3. Bunu oynarsan rakip şunu yapar
    const ref = insight.refutation;
    if (ref) {
      const parts = [say(P.REFUTATION_PHRASES, seed, { reply: ref.san })];
      parts.push(...motifSentences(ref, ['checkmate', 'check', 'fork', 'pin', 'discovered-attack', 'capture', 'attacks-hanging']));
      parts.push(say(P.REFUTATION_LINE, seed, { line: ref.lineText }));
      const lost = materialNoun(-ref.materialSwing);
      if (lost && ref.materialSwing > 0) parts.push(say(P.MATERIAL_LOSS, seed, { material: lost }));
      out.push(parts.join(' '));
    }

    // 4. Daha iyisi
    if (best) {
      const parts = [say(P.BETTER_MOVE_PHRASES, seed, vars)];
      parts.push(...motifSentences(best));
      const good = conceptSentences(best.concepts, 'good', seed);
      if (good.length) parts.push(fill(pick(P.CONCEPT_INTRO.bestGood, seed), vars) + good.join(' ').replace(/^./, (c) => c.toLocaleLowerCase('tr')));
      const gain = materialNoun(best.materialSwing);
      if (gain && best.materialSwing > insight.played.materialSwing + 1) parts.push(say(P.MATERIAL_GAIN, seed, { material: gain }));
      parts.push(say(P.BETTER_LINE, seed, { line: best.lineText }));
      out.push(parts.join(' '));
    }
  } else if (insight.classification !== 'book') {
    if (insight.classification === 'brilliant') {
      const sac = insight.played.motifs.find((m) => m.kind === 'hangs-piece');
      if (sac) out.push(say(P.SACRIFICE_PHRASES, seed, { pieces: pieceList(sac.targets) }));
    }
    // İyi hamle: neden iyi?
    const why = [...motifSentences(insight.played, ['checkmate', 'check', 'fork', 'pin', 'discovered-attack', 'capture', 'promotion', 'attacks-hanging'])];
    why.push(...conceptSentences(insight.played.concepts, 'good', seed));
    if (why.length) out.push(pick(P.CONCEPT_INTRO.playedGood, seed) + why.join(' '));
    // Küçük konumsal uyarılar (sınıf iyi olsa da)
    const warn = conceptSentences(insight.played.concepts, 'bad', seed, ['activity-down']);
    if (warn.length) out.push(warn.join(' '));
    if (best && insight.alternatives.length > 1 && insight.classification !== 'best') {
      out.push(say(P.ALTERNATIVE_OK, seed, { best: best.san, line: best.lineText }));
    }
  }

  // 5. Ek bağlam
  if (best && best.materialSwing >= 2 && insight.played.materialSwing < best.materialSwing - 1.5) {
    out.push(pick(P.MISSED_CHANCE, seed));
  }

  const tactical = [...insight.played.motifs, ...(insight.refutation?.motifs ?? [])].some((m) =>
    ['checkmate', 'fork', 'pin', 'discovered-attack', 'hangs-piece', 'capture'].includes(m.kind),
  );
  if (error && insight.phase === 'opening' && !tactical) out.push(pick(P.OPENING_PRINCIPLES, seed));

  if (insight.book && !insight.book.inBook && insight.book.bookMovesSan.length && insight.phase === 'opening') {
    out.push(say(P.BOOK_MOVES, seed, { moves: insight.book.bookMovesSan.slice(0, 3).join(', ') }));
  }

  if (insight.human && insight.human.moves.length) {
    const top = insight.human.moves[0]!;
    const mine = insight.human.moves.find((m) => m.san === insight.played.san);
    let s = fill(P.HUMAN_STATS.top, { rating: insight.human.rating, share: Math.round(top.share), move: top.san });
    if (mine && mine.san !== top.san) s += fill(P.HUMAN_STATS.played, { share: Math.round(mine.share) });
    s += '.';
    if (error && mine && mine.share >= 20) s += P.HUMAN_STATS.commonMistake;
    out.push(s);
  }

  return out.join('\n\n');
}
