import { AI_CATEGORY_NAMES, type Text } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import type { GameProps } from './common.ts';

type Cat = keyof typeof AI_CATEGORY_NAMES;

interface QuizView {
  round: number;
  total: number;
  phase: 'answering' | 'reveal' | 'summary';
  question: { id: string; cat: Cat; q: Text; options: Text[] };
  myAnswer: number | null;
  answeredCount: number;
  playerCount: number;
  reveal: { answer: number; explain: Text; counts: number[]; correctRate: number } | null;
  summary: { myCorrect: number | null; total: number; groupRate: number; takeaways: Text[] } | null;
}

export function AiQuiz({ view, room, isHost, act }: GameProps) {
  const v = view as QuizView;
  const { t, tx } = useT();
  const playing = room.players.some((p) => p.id === room.you && !p.spectator);
  const pct = (x: number) => Math.round(x * 100);

  if (v.phase === 'summary' && v.summary) {
    const s = v.summary;
    const shareText = `${t('qzTakeaways')}\n${s.takeaways.map((x, i) => `${i + 1}. ${tx(x)}`).join('\n')}`;
    return (
      <section className="game quiz">
        {s.myCorrect !== null && (
          <div className="score">
            <b>{t('qzMine', s.myCorrect, s.total)}</b>
            <span className="muted">{t('qzPrivate')}</span>
          </div>
        )}
        <p className="center muted">{t('qzGroup', pct(s.groupRate))}</p>
        <div className="takeaways">
          <h2>{t('qzTakeaways')}</h2>
          <ol>
            {s.takeaways.map((x, i) => (
              <li key={i}>{tx(x)}</li>
            ))}
          </ol>
          <a className="btn line" href={`https://line.me/R/share?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">{t('qzShare')}</a>
        </div>
      </section>
    );
  }

  const r = v.reveal;
  const answered = v.answeredCount;
  return (
    <section className="game quiz">
      <div className="qhead">
        <span className={`cat cat-${v.question.cat}`}>{tx(AI_CATEGORY_NAMES[v.question.cat])}</span>
        <span className="progress">{t('rdProgress', v.round + 1, v.total)}</span>
      </div>
      <h2 className="question">{tx(v.question.q)}</h2>

      <div className="choices">
        {v.question.options.map((o, i) => {
          const isRight = r && i === r.answer;
          const isMine = v.myAnswer === i;
          const share = r && answered ? r.counts[i] / Math.max(1, r.counts.reduce((a, b) => a + b, 0)) : 0;
          return (
            <button
              key={i}
              className={`choice quizopt ${isMine ? 'on' : ''} ${isRight ? 'right' : ''} ${r && isMine && !isRight ? 'wrong' : ''}`}
              disabled={!playing || r !== null}
              aria-pressed={isMine}
              onClick={() => act({ type: 'answer', choice: i })}
            >
              {r && <span className="fill" style={{ width: `${pct(share)}%` }} />}
              <span className="otext">{tx(o)}</span>
              {r && (
                <span className="omark">
                  {isRight ? t('qzCorrect') : isMine ? t('qzYours') : ''} {pct(share)}%
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!r ? (
        <>
          <p className="muted center">{t('rdAnswered', v.answeredCount, v.playerCount)}</p>
          <p className="hint center">{t('qzNoPenalty')}</p>
          {isHost && v.myAnswer !== null && v.answeredCount < v.playerCount && (
            <button className="btn ghost center-block" onClick={() => act({ type: 'reveal' })}>{t('rdReveal')}</button>
          )}
        </>
      ) : (
        <>
          <div className="explain">
            <b>{t('qzTip')}</b>
            <p>{tx(r.explain)}</p>
            <span className="muted">{t('qzRate', pct(r.correctRate))}</span>
          </div>
          {isHost ? (
            <button className="btn primary big" onClick={() => act({ type: 'next' })}>{v.round + 1 >= v.total ? t('rdResults') : t('rdNext')}</button>
          ) : (
            <p className="muted center">{t('rdWaitHost')}</p>
          )}
        </>
      )}
    </section>
  );
}
