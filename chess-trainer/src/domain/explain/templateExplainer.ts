/**
 * İnternet ve API anahtarı gerektirmeyen, kural tabanlı Türkçe açıklayıcı.
 * Her zaman çalışır; Claude açıklayıcısı kapalıysa veya hata verirse yedek olarak kullanılır.
 */
import { CLASS_LABEL, PIECE_NAME } from '@/i18n/tr';
import type { Explainer } from '../ports';
import type { Motif, MotifPiece } from '../motifs/motifs';
import { isError } from '../analysis/classify';
import { formatScore } from '../analysis/eval';
import type { LineInsight, MoveInsight } from './insight';

const piece = (p: MotifPiece) => `${p.square} karesindeki ${PIECE_NAME[p.type]}`;
const pieceList = (ps: MotifPiece[]) => ps.map(piece).join(' ve ');

/** Bir motifi tek cümleyle anlatır. */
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

function capitalize(s: string): string {
  return s ? s[0]!.toLocaleUpperCase('tr') + s.slice(1) : s;
}

function materialPhrase(swing: number): string | undefined {
  const abs = Math.abs(swing);
  if (abs < 1.5) return undefined;
  const what = abs >= 8 ? 'vezir' : abs >= 4.5 ? 'kale' : abs >= 2.5 ? 'hafif taş (at/fil)' : `${Math.round(abs)} piyon`;
  return swing < 0 ? `yaklaşık bir ${what} değerinde materyal kaybedersin` : `yaklaşık bir ${what} değerinde materyal kazanırsın`;
}

function motifSentences(line: LineInsight, kinds?: Motif['kind'][]): string[] {
  const mate = line.motifs.some((m) => m.kind === 'checkmate');
  return line.motifs
    .filter((m) => !kinds || kinds.includes(m.kind))
    // Mat varsa diğer ayrıntılar gereksiz
    .filter((m) => !mate || m.kind === 'checkmate')
    .map(describeMotif)
    .filter((s): s is string => !!s);
}

/** Yapılandırılmış içgörüden paragraflar üretir. */
export function explainWithTemplate(insight: MoveInsight): string {
  const out: string[] = [];
  const loss = Math.round(insight.winPercentLoss);
  const label = CLASS_LABEL[insight.classification];

  if (insight.classification === 'book') {
    out.push(`${insight.moveLabel} bir kitap hamlesi; açılış teorisinde bilinen ve sık oynanan bir devam.`);
  } else if (insight.classification === 'best') {
    out.push(`${insight.moveLabel} motorun da ilk tercihi. ${motifSentences(insight.played).join(' ')}`.trim());
  } else if (!isError(insight.classification)) {
    out.push(`${insight.moveLabel} — ${label.toLocaleLowerCase('tr')}. Kazanma şansın neredeyse değişmedi (${formatScore(insight.evalAfter)}).`);
  } else {
    out.push(`${insight.moveLabel} — ${label.toLocaleLowerCase('tr')}: kazanma şansın yaklaşık %${loss} düştü (${formatScore(insight.evalBefore)} → ${formatScore(insight.evalAfter)}).`);
  }

  // Neden kötü? — oynanan hamlenin kendi zararları
  if (isError(insight.classification)) {
    const own = motifSentences(insight.played, ['hangs-piece', 'weakens-king']);
    if (own.length) out.push(own.join(' '));

    // "Bunu oynarsan rakip şunu yapar"
    const ref = insight.refutation;
    if (ref) {
      const refMotifs = motifSentences(ref, ['checkmate', 'check', 'fork', 'pin', 'discovered-attack', 'capture', 'attacks-hanging']);
      const lossPhrase = materialPhrase(-ref.materialSwing);
      let s = `Bu hamleyi oynarsan rakip ${ref.san} ile cevap verir.`;
      if (refMotifs.length) s += ` ${refMotifs.join(' ')}`;
      s += ` Olası devam: ${ref.lineText}.`;
      if (lossPhrase) s += ` Sonuçta ${lossPhrase}.`;
      out.push(s);
    }
  }

  // Daha iyisi neydi?
  const best = insight.best;
  if (best && insight.classification !== 'book') {
    if (isError(insight.classification)) {
      let s = `Daha iyisi ${best.san} (${formatScore(best.score)}).`;
      const bm = motifSentences(best);
      if (bm.length) s += ` ${bm.join(' ')}`;
      const gain = materialPhrase(best.materialSwing);
      if (gain && best.materialSwing > insight.played.materialSwing + 1) s += ` Bu varyantta ${gain}.`;
      s += ` Varyant: ${best.lineText}.`;
      out.push(s);
    } else if (insight.alternatives.length > 1) {
      out.push(`Motorun ilk tercihi ${best.san} idi (${best.lineText}); senin hamlen de oynanabilir.`);
    }
  }

  // Kaçırılan fırsat: en iyi hamle belirgin materyal kazandırıyordu
  if (best && best.materialSwing >= 2 && insight.played.materialSwing < best.materialSwing - 1.5) {
    out.push('Burada rakibin bir hatasını cezalandırma fırsatı vardı; taktiği bulmak için önce şahları, taş almaları ve tehditleri kontrol et.');
  }

  if (insight.book && !insight.book.inBook && insight.book.bookMovesSan.length && insight.phase === 'opening') {
    out.push(`Bu pozisyonda kitapta en çok oynanan hamleler: ${insight.book.bookMovesSan.slice(0, 3).join(', ')}.`);
  }

  if (insight.human && insight.human.moves.length) {
    const top = insight.human.moves[0]!;
    const playedShare = insight.human.moves.find((m) => m.san === insight.played.san);
    let s = `${insight.human.rating} civarı reytingdeki oyuncuların %${Math.round(top.share)}'ı burada ${top.san} oynuyor`;
    if (playedShare && playedShare.san !== top.san) s += `, senin hamleni oynayanlar %${Math.round(playedShare.share)}`;
    s += '.';
    if (isError(insight.classification) && playedShare && playedShare.share >= 20) {
      s += ' Yani bu, bu seviyede sık yapılan bir hata — öğrenmeye değer.';
    }
    out.push(s);
  }

  return out.join('\n\n');
}

export const templateExplainer: Explainer = {
  id: 'template',
  explain: async (insight) => explainWithTemplate(insight),
};
