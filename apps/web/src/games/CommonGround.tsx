import type { Text } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import { Avatar } from '../Avatar.tsx';
import type { GameProps } from './common.ts';

interface CGView {
  round: number;
  total: number;
  phase: 'answering' | 'reveal' | 'summary';
  question: { q: Text; options: Text[] };
  myAnswer: number | null;
  answeredCount: number;
  playerCount: number;
  reveal: string[][] | null;
  summary: { myMatches: { id: string; count: number }[]; bestPair: { a: string; b: string; count: number } | null } | null;
}

export function CommonGround({ view, room, isHost, act, nameOf }: GameProps) {
  const v = view as CGView;
  const { t, tx } = useT();
  const playing = room.players.some((p) => p.id === room.you && !p.spectator);
  const isBot = (id: string) => room.players.find((p) => p.id === id)?.isBot ?? false;

  if (v.phase === 'summary' && v.summary) {
    const s = v.summary;
    return (
      <section className="game cg">
        <h2 className="center">{t('cgTitle')}</h2>
        {playing && (
          <div className="matches">
            {s.myMatches.length ? (
              s.myMatches.map((m) => (
                <div key={m.id} className="match">
                  <Avatar name={nameOf(m.id)} bot={isBot(m.id)} />
                  <span>{t('cgMatch', nameOf(m.id), m.count)}</span>
                </div>
              ))
            ) : (
              <p>{t('cgNoMatch')}</p>
            )}
          </div>
        )}
        {s.bestPair && <p className="best">{t('cgBest', nameOf(s.bestPair.a), nameOf(s.bestPair.b), s.bestPair.count)}</p>}
        <p className="hint center">{t('cgTip')}</p>
      </section>
    );
  }

  const answered = v.myAnswer !== null;
  return (
    <section className="game cg">
      <p className="progress">{t('rdProgress', v.round + 1, v.total)}</p>
      <h2 className="question">{tx(v.question.q)}</h2>

      {v.phase === 'answering' ? (
        <>
          <div className="choices">
            {v.question.options.map((o, i) => (
              <button key={i} className={`choice c${i % 6} ${v.myAnswer === i ? 'on' : ''}`} disabled={!playing} aria-pressed={v.myAnswer === i} onClick={() => act({ type: 'answer', choice: i })}>
                {tx(o)}
              </button>
            ))}
          </div>
          {playing && (
            <button className={`link center ${v.myAnswer === -1 ? 'on' : ''}`} onClick={() => act({ type: 'answer', choice: -1 })}>{t('rdSkip')}</button>
          )}
          <p className="muted center">{t('rdAnswered', v.answeredCount, v.playerCount)}</p>
          {isHost && answered && v.answeredCount < v.playerCount && (
            <button className="btn ghost center-block" onClick={() => act({ type: 'reveal' })}>{t('rdReveal')}</button>
          )}
        </>
      ) : (
        <>
          <div className="groups">
            {v.question.options.map((o, i) => {
              const ids = v.reveal?.[i] ?? [];
              return (
                <div key={i} className={`group c${i % 6} ${v.myAnswer === i ? 'mine' : ''}`}>
                  <div className="ghead">
                    <b>{tx(o)}</b>
                    <span className="count">{ids.length}</span>
                  </div>
                  <div className="names">
                    {ids.length ? ids.map((id) => <span key={id} className={`namechip ${id === room.you ? 'me' : ''}`}>{nameOf(id)}{isBot(id) && !nameOf(id).startsWith('AI') ? ' · AI' : ''}</span>) : <span className="muted">{t('rdNobody')}</span>}
                  </div>
                </div>
              );
            })}
          </div>
          {v.myAnswer === -1 && <p className="muted center">{t('rdSkipped')}</p>}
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
