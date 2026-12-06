import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n.ts';
import type { GameProps } from './common.ts';

interface GNView {
  min: number;
  max: number;
  lo: number;
  hi: number;
  currentPlayerId: string | null;
  history: { playerId: string; guess: number }[];
  loser: string | null;
  aborted: boolean;
  secret: number | null;
}

export function GuessNumber({ view, room, act, nameOf }: GameProps) {
  const v = view as GNView;
  const { t } = useT();
  const [val, setVal] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const myTurn = v.currentPlayerId === room.you;
  const n = Number(val);
  const valid = val !== '' && Number.isInteger(n) && n >= v.lo && n <= v.hi;

  useEffect(() => {
    if (myTurn) inputRef.current?.focus();
    setVal('');
  }, [myTurn, v.history.length]);

  const span = v.max - v.min + 1;
  const left = ((v.lo - v.min) / span) * 100;
  const width = ((v.hi - v.lo + 1) / span) * 100;
  const over = v.loser !== null || v.aborted;

  return (
    <section className="game gn">
      {over ? (
        <div className="result boom">
          {v.aborted ? <h2>{t('gnAborted')}</h2> : <h2>{t('gnBoom', nameOf(v.loser), v.secret)}</h2>}
          <div className="secretball">{v.secret}</div>
        </div>
      ) : (
        <>
          <p className="muted center">{t('gnRange')}</p>
          <div className="range" aria-live="polite">
            <b>{v.lo}</b>
            <span>~</span>
            <b>{v.hi}</b>
          </div>
          <div className="track" aria-hidden="true">
            <div className="window" style={{ left: `${left}%`, width: `${Math.max(width, 1.5)}%` }} />
          </div>
          <p className={`turn ${myTurn ? 'mine' : ''}`}>{myTurn ? t('gnYourTurn') : t('gnTurnOf', nameOf(v.currentPlayerId))}</p>
          {myTurn && (
            <form
              className="row guess"
              onSubmit={(e) => {
                e.preventDefault();
                if (valid) act({ type: 'guess', value: n });
              }}
            >
              <input ref={inputRef} inputMode="numeric" pattern="[0-9]*" value={val} placeholder={`${v.lo}–${v.hi}`} aria-label={t('gnPh')} onChange={(e) => setVal(e.target.value.replace(/\D/g, '').slice(0, 4))} />
              <button className="btn primary" disabled={!valid}>{t('gnGuess')}</button>
            </form>
          )}
        </>
      )}

      {v.history.length > 0 && (
        <div className="history">
          <h3>{t('gnHistory')}</h3>
          <ol>
            {[...v.history].reverse().map((h, i) => {
              const hit = over && h.guess === v.secret;
              const dir = v.secret === null ? null : h.guess > v.secret ? t('gnTooHigh') : h.guess < v.secret ? t('gnTooLow') : null;
              return (
                <li key={v.history.length - i} className={hit ? 'hit' : ''}>
                  <span className="pname">{nameOf(h.playerId)}</span>
                  <b>{h.guess}</b>
                  {dir && <span className="muted">{dir}</span>}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
