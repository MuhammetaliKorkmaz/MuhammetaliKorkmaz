/**
 * Antrenman: kendi oyunlarındaki hatalardan üretilen kartlar, aralıklı tekrarla.
 * Yanlış bir hamle oynanırsa "bunu oynarsan rakip şunu yapar" açıklaması canlı motorla gösterilir.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '@/app/AppContext';
import type { CardKind, TrainingCard } from '@/domain/types';
import { review, type ReviewGrade } from '@/domain/training/srs';
import { evaluateAnswer } from '@/application/explainMove';
import { checkAnswer, type AnswerResult } from '@/domain/training/cards';
import { applyUci, moveNumberLabel, parseUci, pvToSan } from '@/domain/chess/notation';
import { openingName } from '@/i18n/openingNames.tr';
import { CARD_KIND_LABEL } from '@/i18n/tr';
import { playSound } from '@/audio/player';
import { Board } from '@/ui/board/Board';
import type { BoardArrow, SquareMarks } from '@/ui/board/types';
import { Progress, Prose, SoundToggle } from '@/ui/components/Common';
import { EmptyState, LoadingState } from '@/ui/components/States';
import { Icon } from '@/ui/components/Icon';
import { BoardLegend, LayerToggleBar, useLayerToggles } from '@/ui/board/layers';
import { moveFlash, threatLayer } from '@/ui/board/overlays';
import { WhyWrong } from '@/features/review/WhyWrong';

const SESSION_SIZE = 20;
const KINDS: CardKind[] = ['opening', 'mistake', 'missed-tactic'];
const KIND_HINT: Record<CardKind, string> = {
  opening: 'Açılışta yaptığın hatalar',
  mistake: 'Orta oyun ve oyun sonu hataların',
  'missed-tactic': 'Rakibin hatasını cezalandıramadığın anlar',
};

export function TrainingPage() {
  const { services, profile } = useApp();
  const [search, setSearch] = useSearchParams();
  const kind = (search.get('kind') as CardKind | null) ?? undefined;
  const [now] = useState(() => Date.now());
  const all = useLiveQuery(() => (profile ? services.repos.cards.byProfile(profile.id) : []), [profile?.id]);
  const [session, setSession] = useState<TrainingCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState({ correct: 0, wrong: 0 });

  useEffect(() => {
    setSession(null);
    setIndex(0);
  }, [profile?.id, kind]);

  const due = useMemo(
    () =>
      (all ?? [])
        .filter((c) => c.srs.due <= now && (!kind || c.kind === kind))
        .sort((a, b) => a.srs.due - b.srs.due || b.winPercentLoss - a.winPercentLoss),
    [all, now, kind],
  );

  if (!all) return <LoadingState what="Kartların okunuyor" />;

  if (session && session[index]) {
    return (
      <CardSession key={session[index]!.id} card={session[index]!} position={{ index, total: session.length }}
        onDone={(correct) => {
          setResults((r) => ({ correct: r.correct + (correct ? 1 : 0), wrong: r.wrong + (correct ? 0 : 1) }));
          setIndex((i) => i + 1);
          if (index + 1 === session.length) playSound('gameEnd');
        }}
        onQuit={() => setSession(null)} />
    );
  }

  const start = () => {
    setSession(due.slice(0, SESSION_SIZE));
    setIndex(0);
    setResults({ correct: 0, wrong: 0 });
  };
  const rows: [CardKind | undefined, string, string][] = [[undefined, 'Hepsi', 'Tüm kart türleri karışık'], ...KINDS.map((k) => [k, CARD_KIND_LABEL[k], KIND_HINT[k]] as [CardKind, string, string])];

  return (
    <div className="page narrow">
      <header className="page-head">
        <div><h1>Antrenman</h1><p>Analiz edilen oyunlarındaki hatalar burada soru olur. Bildiklerin seyrekleşir, kaçırdıkların sık gelir.</p></div>
        <span className="spacer" />
        {due.length > 0 && <button className="primary big" onClick={start}><Icon name="play" />{Math.min(SESSION_SIZE, due.length)} kart çöz</button>}
      </header>

      {session && <div className="notice good" role="status">Oturum bitti: {results.correct} doğru, {results.wrong} kart yeniden sorulacak.</div>}

      {all.length === 0 ? (
        <EmptyState title="Henüz kart yok" action={<Link className="btn primary" to="/games">Oyunlara git</Link>}>Bir oyunu analiz edince hataların kendiliğinden karta dönüşür.</EmptyState>
      ) : (
        <table>
          <thead><tr><th>Kart türü</th><th>Bugün</th><th>Toplam</th></tr></thead>
          <tbody>
            {rows.map(([k, label, hintText]) => {
              const own = all.filter((c) => !k || c.kind === k);
              return (
                <tr key={label} className="clickable" onClick={() => setSearch(k ? { kind: k } : {})} style={kind === k ? { boxShadow: 'inset 4px 0 var(--action)' } : undefined}>
                  <td style={{ paddingLeft: 14 }}><button className="link" aria-pressed={kind === k} style={{ color: 'inherit' }}>{label}</button><br /><span className="small muted">{hintText}</span></td>
                  <td className="num"><b>{own.filter((c) => c.srs.due <= now).length}</b></td><td className="num muted">{own.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {all.length > 0 && due.length === 0 && !session && <p className="muted">Bugün sırası gelen kart yok. <Link to="/study?queue=due">Açılış tekrarına geç</Link></p>}
    </div>
  );
}

/** Doğru hamle yerine oturduktan sonra rakibin cevabına kadar geçen süre (ms) */
const REPLY_DELAY = 550;

type Answer = { uci: string; result: AnswerResult | 'checking' | 'shown' };

function CardSession({ card, position, onDone, onQuit }: { card: TrainingCard; position: { index: number; total: number }; onDone: (correct: boolean) => void; onQuit: () => void }) {
  const { services, settings } = useApp();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  /** Bir kez yanlış yapıldıysa sonradan bulunan doğru cevap kartı "biliniyor" yapmaz */
  const [failed, setFailed] = useState(false);
  const [toggles, toggle] = useLayerToggles();

  const checking = answer?.result === 'checking';
  const correct = answer?.result === 'correct';
  const answered = !!answer && !checking;
  // Kontrol sürerken ve doğruysa taş yeni karesinde durur; yanlışsa pozisyon geri gelir ve taş yerine döner
  const fenAfter = answer && (checking || correct) ? applyUci(card.fen, answer.uci)!.fen : undefined;
  const replied = fenAfter && correct && reply ? applyUci(fenAfter, reply) : undefined;
  const fen = replied?.fen ?? fenAfter ?? card.fen;

  const onMove = (uci: string): boolean => {
    if (answer) return false;
    const quick = checkAnswer(card, uci);
    if (quick === 'same-mistake') {
      settle({ uci, result: quick });
      return false; // taş hemen geri döner
    }
    if (quick === 'correct') settle({ uci, result: quick });
    else {
      // Kartta yazmayan hamle de iyi olabilir: motor bakana kadar taş yeni karesinde bekler
      setAnswer({ uci, result: 'checking' });
      evaluateAnswer(card, uci, services.liveEngine(), { depth: settings.analysisDepth, acceptWithin: 3 })
        .then((result) => settle({ uci, result }), () => settle({ uci, result: 'wrong' }));
    }
    return true;
  };

  const settle = (a: Answer) => {
    setAnswer(a);
    if (a.result !== 'correct') {
      setFailed(true);
      return playSound('wrong');
    }
    setTimeout(() => playSound('correct'), 130);
    void replyTo(a.uci).then((r) => r && setTimeout(() => setReply(r), REPLY_DELAY));
  };

  /** Rakibin en iyi cevabı: önce kayıtlı analizden, yoksa motordan. */
  const replyTo = async (uci: string): Promise<string | undefined> => {
    const analysis = await services.repos.analyses.get(card.gameId);
    const saved = analysis?.moves[card.ply - 1]?.before.lines.find((l) => l.pv[0] === uci)?.pv[1];
    if (saved) return saved;
    const after = await services.liveEngine().analyze(applyUci(card.fen, uci)!.fen, { depth: 12, multiPv: 1 }).catch(() => undefined);
    return after?.lines[0]?.pv[0];
  };

  const grade = async (g: ReviewGrade) => {
    await services.repos.cards.put({ ...card, srs: review(card.srs, g, Date.now()) });
    onDone(g !== 'again');
  };

  const answerSan = answer ? pvToSan(card.fen, [answer.uci])[0] : undefined;
  const best = parseUci(card.acceptedUci[0]!);
  const { arrows, marks } = useMemo((): { arrows: BoardArrow[]; marks: SquareMarks } => {
    if (!answered) return { arrows: toggles.threats && !answer ? threatLayer(card.fen, card.sideToMove) : [], marks: hint ? { [best.from]: [{ kind: 'right' }] } : {} };
    if (correct) return { arrows: [], marks: {} };
    return {
      arrows: [{ from: best.from, to: best.to, kind: 'best' }],
      marks: answer.result === 'shown' ? {} : { [parseUci(answer.uci).to]: [{ kind: 'wrong' }] },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered, correct, answer, card, toggles.threats, hint]);
  const last = replied ? parseUci(reply!) : fenAfter ? parseUci(answer!.uci) : undefined;
  const flash = toggles.influence && correct && !replied ? { key: answer.uci, marks: moveFlash(card.fen, answer.uci) } : undefined;
  const line = replied?.san;

  return (
    <div className="workspace">
      <div className="board-col">
        <div className="player-strip">
          <button className="ghost sm" onClick={onQuit}><Icon name="prev" size={15} />Bitir</button>
          <b>{card.sideToMove === 'w' ? 'Beyazsın' : 'Siyahsın'}</b>
          <span className="spacer" /><span>{position.index + 1}/{position.total} kart</span>
        </div>
        <Board fen={fen} orientation={card.sideToMove} movableColor={card.sideToMove} onMove={answer ? undefined : onMove} arrows={arrows} marks={marks} flash={flash} lastMove={last}
          badge={correct && !replied ? { square: parseUci(answer.uci).to, cls: 'best' } : undefined} />
        <div className="board-bar"><SoundToggle /><LayerToggleBar toggles={toggles} onToggle={toggle} /></div>
        <BoardLegend toggles={toggles} />
      </div>

      <div className="panel-col">
        <div className="section stack">
          <Progress value={position.index} total={position.total} />
          <div className="row"><span className="badge">{CARD_KIND_LABEL[card.kind]}</span>{card.openingName && <span className="small muted">{openingName(card.openingName)}</span>}<span className="spacer" /><Link className="small" to={`/games/${encodeURIComponent(card.gameId)}?ply=${card.ply}`}>Oyunda gör</Link></div>
          <h2>En iyi hamleyi bul</h2>
          <p className="muted">Oyunda <b className="mono">{moveNumberLabel(card.ply)}{card.playedSan}</b> oynadın ve kazanma şansın yaklaşık %{Math.round(card.winPercentLoss)} düştü.</p>
          {!answered && (checking ? <p className="small muted" role="status">Motor hamleni kontrol ediyor…</p> : (
            <div className="row">
              <button className="sm" disabled={hint} onClick={() => setHint(true)}><Icon name="hint" size={16} />İpucu</button>
              <button className="sm ghost" onClick={() => { setFailed(true); setAnswer({ uci: card.playedUci, result: 'shown' }); }}>Cevabı göster</button>
            </div>
          ))}
        </div>

        {answered && (
          <>
            <div className="section" role="status">
              {correct
                ? <div className="notice good"><b>{answerSan} doğru.</b>{line ? ` Rakibin en iyi cevabı ${line}.` : ''}</div>
                : answer.result === 'shown' ? <div className="notice">Doğrusu <b>{card.bestSan}</b>.</div>
                  : <div className="notice bad"><span><b>{answerSan} zayıf.</b> {answer.result === 'same-mistake' ? 'Oyundaki hatanın aynısı. ' : ''}Doğrusu <b>{card.bestSan}</b>.</span></div>}
            </div>
            <div className="section row">
              {correct && !failed ? (
                <><span className="small">Ne kadar kolaydı?</span><span className="spacer" /><button onClick={() => void grade('hard')}>Zor</button><button className="primary" onClick={() => void grade(hint ? 'hard' : 'good')}>İyi</button><button onClick={() => void grade('easy')}>Kolay</button></>
              ) : (
                <>{!correct && <button onClick={() => { setAnswer(null); setHint(false); }}>Tekrar dene</button>}<span className="spacer" /><button className="primary" onClick={() => void grade('again')}>Sonraki kart</button></>
              )}
            </div>
            {answer.result === 'wrong' && <div className="section stack"><h3>{answerSan} neden zayıf?</h3><WhyWrong fen={card.fen} uci={answer.uci} depth={settings.analysisDepth} /></div>}
            <div className="section stack grow"><h3>{answer.result === 'wrong' ? `Oyundaki ${card.playedSan} ve doğrusu ${card.bestSan}` : `${card.playedSan} neden zayıf, ${card.bestSan} neden iyi?`}</h3><Prose text={card.explanation} /></div>
          </>
        )}
      </div>
    </div>
  );
}
