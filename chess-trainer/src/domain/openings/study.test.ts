import { Chess } from 'chess.js';
import data from '@/data/openings.json';
import { MAIN_LINES } from '@/data/mainLines';
import { NOTE_KEYS } from '@/i18n/openingNotes.tr';
import { openingName } from '@/i18n/openingNames.tr';
import { game, SCHOLARS_MATE_PGN } from '@/test/fixtures';
import { positionHash } from '../chess/positionHash';
import { fold, OpeningCatalog, type CatalogData } from './catalog';
import { describeWork, moveIdea } from './ideas';
import { accuracy, familyMastery, freshness, levelOf, lineMastery, memoryId, ownMoves, remember, type MoveMemory } from './mastery';
import { answer, expected, isOwnTurn, playReply, startStudy, takeHint } from './studySession';
import { firstMoves, playedOpenings, traceOpening } from './trace';

const catalog = new OpeningCatalog(data as unknown as CatalogData, MAIN_LINES);
const DAY = 86_400_000;
const uciOf = (sans: string) => {
  const c = new Chess();
  return sans.split(' ').map((s) => { const m = c.move(s); return m.from + m.to + (m.promotion ?? ''); });
};

describe('açılış kataloğu', () => {
  it('tüm ECO kodlarını kapsar ve pozisyon özetleri çalışma zamanıyla aynı', () => {
    expect(catalog.openings.length).toBeGreaterThan(3500);
    expect(new Set(catalog.openings.map((o) => o.eco)).size).toBe(500);
    const c = new Chess();
    for (const s of ['e4', 'c5', 'Nf3', 'd6']) c.move(s);
    expect(catalog.find(uciOf('e4 c5 Nf3 d6'))!.hash).toBe(positionHash(c.fen()));
  });
  it('İngilizce ad, Türkçe ad, ECO ve hamle dizisiyle bulunur', () => {
    const first = (q: string) => catalog.search(q, openingName)[0]!;
    expect(first('sicilian').name).toBe('Sicilian Defense');
    expect(first('sicilya').name).toBe('Sicilian Defense');
    expect(first('ispanyol').family).toBe('Ruy Lopez');
    expect(first('B90').eco).toBe('B90');
    expect(first('1. e4 c5 2. Nf3').family).toBe('Sicilian Defense');
    expect(catalog.search('böyle bir açılış yok')).toEqual([]);
    expect(fold('Şah Hint')).toBe('sah hint');
  });
  it('farklı hamle sırasıyla aynı pozisyonu tanır', () => {
    const c = new Chess();
    for (const s of ['c4', 'e6', 'd4', 'd5']) c.move(s);
    expect(catalog.nameAt(catalog.byPosition(positionHash(c.fen()))!.id)!.family).toBe("Queen's Gambit Declined");
  });
  it('ana devam yaygın hattı izler; ana hatlar yasal', () => {
    for (const l of MAIN_LINES) expect(() => uciOf(l.join(' ')), l.join(' ')).not.toThrow();
    const italian = catalog.studyNode(catalog.find(uciOf('e4 e5 Nf3 Nc6 Bc4'))!.id, 'w');
    expect(catalog.path(italian.id).map((n) => n.san).join(' ')).toBe('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3');
    expect(catalog.children(catalog.find(uciOf('d4 d5 c4'))!.id)[0]!.san).toBe('e6');
  });
  it('sığ bir düğümü çalışılabilir uzunlukta hatta uzatır', () => {
    const line = catalog.studyNode(catalog.find(uciOf('e4 c5'))!.id, 'b', 5);
    expect(ownMoves(catalog, catalog.moves(line.id), 'b')).toHaveLength(5);
  });
});

describe('ustalık', () => {
  const moves = uciOf('e4 e5 Nf3 Nc6 Bc4 Bc5');
  const own = ownMoves(catalog, moves, 'w'); // 3 hamle
  const key = (i: number) => ({ profileId: 'p', color: 'w' as const, hash: own[i]!.hash, uci: own[i]!.uci });
  /** Her hamleyi verilen cevaplarla, zamanı geldikçe çalışır */
  const train = (i: number, answers: boolean[], start = 0) => {
    let m: MoveMemory | undefined;
    let now = start;
    for (const ok of answers) {
      m = remember(m, key(i), ok ? 'first-try' : 'missed', now);
      now = m.srs.due;
    }
    return m!;
  };
  const lookup = (ms: MoveMemory[]) => (hash: string, uci: string) => ms.find((m) => m.id === memoryId('p', 'w', hash, uci));

  it('hiç çalışılmamış hat %0, hepsi unseen', () => {
    expect(lineMastery(own, () => undefined, 0)).toMatchObject({ percent: 0, known: 0, total: 3, unseen: 3, due: 0 });
  });
  it('tek doğru cevap ustalık değildir; dört doğru tam doğruluk sayılır', () => {
    expect(accuracy(train(0, [true]))).toBe(0.25);
    expect(accuracy(train(0, [true, true, true, true]))).toBe(1);
    expect(accuracy(train(0, [true, false, true, true]))).toBe(0.75);
  });
  it('tazelik tekrar zamanında 0.9, zamanla düşer', () => {
    const m = train(0, [true, true, true]);
    expect(freshness(m, m.srs.lastReviewedAt!)).toBe(1);
    expect(freshness(m, m.srs.due)).toBeCloseTo(0.9);
    expect(freshness(m, m.srs.lastReviewedAt! + 5 * m.srs.interval * DAY)).toBeLessThan(0.6);
  });
  it('dört tekrarda bilinen hat ~%100; formül belgede yazdığı gibi', () => {
    const ms = [0, 1, 2].map((i) => train(i, [true, true, true, true]));
    const now = ms[0]!.srs.lastReviewedAt!;
    expect(lineMastery(own, lookup(ms), now).percent).toBe(100);
    // Tekrar zamanında: 0.40·1 + 0.30·0.9 + 0.30·1 = 0.97
    expect(lineMastery(own, lookup(ms), ms[0]!.srs.due)).toMatchObject({ percent: 97, due: 3 });
  });
  it('zamanında dört tekrar aşamaları sırayla açar: Tahrir, Boya, Sır, Usta', () => {
    const levels = [1, 2, 3, 4].map((n) => {
      const ms = [0, 1, 2].map((i) => train(i, Array(n).fill(true)));
      return levelOf(lineMastery(own, lookup(ms), ms[0]!.srs.lastReviewedAt!).percent);
    });
    expect(levels).toEqual([1, 2, 3, 4]);
  });
  it('derinlik kesintisizdir: ortadaki delik sonrasını saymaz', () => {
    const good = [true, true, true, true];
    const holeFirst = [train(1, good), train(2, good)];
    const holeLast = [train(0, good), train(1, good)];
    const now = holeLast[0]!.srs.lastReviewedAt!;
    expect(lineMastery(own, lookup(holeFirst), now).known).toBe(0);
    expect(lineMastery(own, lookup(holeLast), now).known).toBe(2);
    expect(lineMastery(own, lookup(holeLast), now).percent).toBeGreaterThan(lineMastery(own, lookup(holeFirst), now).percent);
  });
  it('erken tekrar aralığı büyütmez, yanlış cevap her zaman işler', () => {
    const once = remember(undefined, key(0), 'first-try', 0);
    const again = remember(once, key(0), 'first-try', 60_000);
    expect(again.srs.interval).toBe(once.srs.interval);
    expect(again.srs.due).toBe(once.srs.due);
    expect(again.results).toEqual([true]);
    expect(again.srs.lastReviewedAt).toBe(60_000);
    expect(remember(once, key(0), 'missed', 60_000).srs.lapses).toBe(1);
  });
  it('son 8 cevap tutulur; seviyeler ve aile ortalaması', () => {
    expect(train(0, Array(12).fill(true)).results).toHaveLength(8);
    expect([0, 14, 15, 69, 70, 90, 100].map(levelOf)).toEqual([0, 0, 1, 2, 3, 4, 4]);
    const l = (percent: number, total: number) => ({ percent, total, accuracy: 0, freshness: 0, known: 0, due: 0, unseen: 0 });
    expect(familyMastery([l(100, 2), l(40, 6)])).toBe(55);
    expect(familyMastery([])).toBe(0);
  });
});

describe('çalışma oturumu', () => {
  const moves = uciOf('e4 e5 Nf3');
  it('öğren → sorgu → bitti; öğrenirken hafızaya yazmaz', () => {
    let s = startStudy(moves, 'w', true);
    for (let i = 0; i < 3; i++) {
      if (!isOwnTurn(s)) { s = playReply(s); continue; }
      const a = answer(s, expected(s)!);
      expect(a.record).toBeUndefined();
      s = a.state;
    }
    // Son pozisyon tahtada kalır, sonra sorgu baştan başlar
    expect(s).toMatchObject({ phase: 'learn', at: 3 });
    expect(isOwnTurn(s)).toBe(false);
    expect(playReply(s)).toMatchObject({ phase: 'quiz', at: 0 });
  });
  it('yanlışta sıra ilerlemez, yalnız ilk yanlış işlenir, sonra doğru oynanınca devam eder', () => {
    let s = startStudy(moves, 'w', false);
    const w = answer(s, 'd2d4');
    expect(w).toMatchObject({ kind: 'wrong', record: 'missed', state: { at: 0, missed: true } });
    expect(answer(w.state, 'c2c4').record).toBeUndefined();
    const r = answer(w.state, 'e2e4');
    expect(r).toMatchObject({ kind: 'right', state: { at: 1, correct: 0, asked: 1 } });
    expect(r.record).toBeUndefined();
    s = takeHint(playReply(r.state));
    expect(answer(s, 'g1f3')).toMatchObject({ record: 'with-hint', state: { phase: 'done', correct: 1, asked: 2 } });
  });
  it('siyahta ilk hamle rakibindir', () => {
    const s = startStudy(moves, 'b', false);
    expect(isOwnTurn(s)).toBe(false);
    expect(isOwnTurn(playReply(s))).toBe(true);
  });
});

describe('oyunların açılışa bağlanması', () => {
  it('yorumlu PGN\'den ilk hamleleri okur', () => {
    expect(firstMoves('[Event "x"]\n\n1. e4 {[%clk 0:09:58]} 1... c5 {iyi} 2. Nf3 $1 d6 1-0', 3).map((m) => m.san)).toEqual(['e4', 'c5', 'Nf3']);
  });
  it('kitaptan çıkışı ve çıkanı bulur, aileye göre gruplar', () => {
    const pgn = '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Rg1 a6 0-1';
    const t = traceOpening(game({ id: 'a', pgn, userColor: 'w', outcome: 'loss' }), catalog)!;
    expect(t).toMatchObject({ bookPly: 8, left: { ply: 9, san: 'Rg1', by: 'w' } });
    const other = traceOpening(game({ id: 'b', pgn: SCHOLARS_MATE_PGN, userColor: 'b', outcome: 'loss' }), catalog)!;
    const groups = playedOpenings([t, other], catalog);
    expect(groups.find((g) => g.family === 'Sicilian Defense')).toMatchObject({ color: 'w', losses: 1, exit: { san: 'Rg1', times: 1, losses: 1 } });
  });
});

describe('hamle fikirleri', () => {
  it('elle yazılmış notların hepsi yasal hamle dizisi ve katalogda', () => {
    for (const k of NOTE_KEYS) expect(catalog.find(uciOf(k)), k).toBeDefined();
  });
  it('katalogdaki her hamle için boş kalmayan, yer tutucusuz cümle üretir', () => {
    const sample = catalog.nodes.filter((n) => n.id > 0 && n.id % 23 === 0);
    for (const n of sample) {
      const path = catalog.path(n.id);
      const c = new Chess();
      path.slice(0, -1).forEach((p) => c.move(p.san));
      const reply = catalog.children(n.id)[0];
      const idea = moveIdea(c.fen(), n.uci, { sans: path.map((p) => p.san), reply: reply && { uci: reply.uci, san: reply.san, name: reply.opening?.name } });
      expect(idea.why.length, path.map((p) => p.san).join(' ')).toBeGreaterThan(8);
      expect(`${idea.why}${idea.then ?? ''}`).not.toMatch(/\{\w+\}|undefined| {2}/);
    }
  });
  it('tahtadan okunan gerçekler doğru', () => {
    const START = new Chess().fen();
    expect(describeWork(START, 'd2d4')).toContain('e5 karesini tutar');
    const c = new Chess();
    for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']) c.move(s);
    expect(describeWork(c.fen(), 'b5c6')).toContain('at alır');
    expect(describeWork('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'e1g1')).toContain('güvene');
  });
});
