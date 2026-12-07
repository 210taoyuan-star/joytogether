// 人生小鎮畫面：階段進度 → 分配 10 小時＋約朋友 → 人生事件二選一 → 公布大家的變化 → 最後的人生總結與稱號。
import { useState } from 'react';
import { ACT_NAMES, LT_ACTS, STAT_KEYS, STAT_NAMES, LT_TITLES, type LifePlan, type StatKey, type Text } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import { Avatar } from '../Avatar.tsx';
import type { GameProps } from './common.ts';

type Stats = Record<StatKey, number>;
interface LtView {
  stage: number;
  stages: { name: Text; icon: string }[];
  phase: 'plan' | 'event' | 'reveal' | 'over';
  hours: number;
  me: { stats: Stats; plan: { plan: LifePlan; date: string | null } | null; choice: 0 | 1 | null } | null;
  done: string[];
  total: number;
  event: { text: Text; options: { label: Text; fx: Partial<Stats> }[] } | null;
  players: { id: string; stats: Stats; score: number }[];
  last: { deltas: Record<string, Stats>; dates: { a: string; b: string; mutual: boolean }[]; events: Record<string, { text: Text; pick: Text } | null> } | null;
  titles: Partial<Record<StatKey, string[]>> | null;
  lastStage: boolean;
}

export const STAT_ICON: Record<StatKey, string> = { health: '❤️', joy: '😊', skill: '📚', money: '💰', social: '🤝', family: '🏠' };
const ACT_ICON: Record<string, string> = { study: '📖', work: '💼', friends: '🍻', exercise: '🏃', hobby: '🎨', family: '👨‍👩‍👧' };

function StatBars({ stats, delta }: { stats: Stats; delta?: Stats }) {
  const { tx } = useT();
  return (
    <div className="ltstats">
      {STAT_KEYS.map((k) => (
        <div key={k} className={`ltstat s-${k}`}>
          <span className="ltlabel">{STAT_ICON[k]} {tx(STAT_NAMES[k])}</span>
          <span className="lttrack"><i style={{ width: `${stats[k]}%` }} /></span>
          <b>{stats[k]}</b>
          {delta && delta[k] !== 0 && <em className={delta[k] > 0 ? 'up' : 'down'}>{delta[k] > 0 ? `+${delta[k]}` : delta[k]}</em>}
        </div>
      ))}
    </div>
  );
}

function FxChips({ fx }: { fx: Partial<Stats> }) {
  return (
    <span className="ltfx">
      {STAT_KEYS.filter((k) => fx[k]).map((k) => <span key={k} className={fx[k]! > 0 ? 'up' : 'down'}>{STAT_ICON[k]}{fx[k]! > 0 ? `+${fx[k]}` : fx[k]}</span>)}
    </span>
  );
}

export function LifeTown({ view, act, nameOf, room, isHost }: GameProps) {
  const v = view as LtView;
  const { t, tx } = useT();
  const over = v.phase === 'over' || room.phase === 'RESULTS';
  const stage = v.stages[v.stage];

  return (
    <section className="game lifetown">
      <ol className="ltstages">
        {v.stages.map((g, i) => (
          <li key={i} className={i < v.stage || over ? 'past' : i === v.stage ? 'now' : ''}>
            <span>{g.icon}</span>
            <small>{tx(g.name)}</small>
          </li>
        ))}
      </ol>

      {!over && <h2 className="question center">{stage.icon} {tx(stage.name)}</h2>}

      {v.me && !over && v.phase !== 'reveal' && (
        <details className="card" open={v.phase === 'plan'}>
          <summary>{t('ltMine')}</summary>
          <StatBars stats={v.me.stats} />
        </details>
      )}

      {v.phase === 'plan' && !over && (v.me ? (v.me.plan ? <p className="waitbox">{t('ltPlanned', v.done.length, v.total)}</p> : <PlanForm key={v.stage} hours={v.hours} others={room.players.filter((p) => p.id !== room.you && v.players.some((x) => x.id === p.id)).map((p) => p.id)} nameOf={nameOf} onSubmit={(plan, date) => act({ type: 'plan', plan, date })} />) : <p className="waitbox">{t('ltPlanned', v.done.length, v.total)}</p>)}

      {v.phase === 'event' && !over && (
        v.event && v.me?.choice === null ? (
          <div className="card ltevent">
            <p className="ltcardtag">🎴 {t('ltEvent')}</p>
            <h3>{tx(v.event.text)}</h3>
            <div className="ltopts">
              {v.event.options.map((o, i) => (
                <button key={i} className="choice" onClick={() => act({ type: 'choose', option: i })}>
                  <b>{tx(o.label)}</b>
                  <FxChips fx={o.fx} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="waitbox">{t('ltChosen', v.done.length, v.total)}</p>
        )
      )}

      {(v.phase === 'reveal' || over) && v.last && (
        <>
          {!over && v.last.dates.length > 0 && (
            <div className="card">
              <h3>💌 {t('ltDates')}</h3>
              <ul className="tylog">
                {v.last.dates.map((d, i) => <li key={i}>{d.mutual ? t('ltDateMutual', nameOf(d.a), nameOf(d.b)) : t('ltDateOne', nameOf(d.a), nameOf(d.b))}</li>)}
              </ul>
            </div>
          )}
          <div className="ltpeople">
            {[...v.players].sort((a, b) => b.score - a.score).map((p) => (
              <div key={p.id} className={`card ltperson ${p.id === room.you ? 'me' : ''}`}>
                <div className="row between">
                  <b className="pnames"><Avatar name={nameOf(p.id)} /> {nameOf(p.id)}</b>
                  <span className="pval">{t('ltScore', p.score)}</span>
                </div>
                {over && v.titles && (
                  <p className="lttitles">{STAT_KEYS.filter((k) => v.titles![k]?.includes(p.id)).map((k) => <span key={k} className="chip static">🏅 {tx(LT_TITLES[k])}</span>)}</p>
                )}
                {!over && v.last!.events[p.id] && <p className="muted small">🎴 {tx(v.last!.events[p.id]!.text)} → <b>{tx(v.last!.events[p.id]!.pick)}</b></p>}
                <StatBars stats={p.stats} delta={over ? undefined : v.last!.deltas[p.id]} />
              </div>
            ))}
          </div>
          {!over && (isHost ? <button className="btn primary big" onClick={() => act({ type: 'next' })}>{v.lastStage ? t('ltFinish') : t('ltNextStage')}</button> : <p className="muted center">{t('rdWaitHost')}</p>)}
          {over && <p className="muted center">{t('ltOverNote')}</p>}
        </>
      )}

      {isHost && !over && (v.phase === 'plan' || v.phase === 'event') && (
        <div className="row between tyhost">
          <span className="muted small">{v.phase === 'plan' ? t('ltPlanned', v.done.length, v.total) : t('ltChosen', v.done.length, v.total)}</span>
          <button className="link" onClick={() => act({ type: 'skip' })}>{t('ltSkip')}</button>
        </div>
      )}
    </section>
  );
}

function PlanForm({ hours, others, nameOf, onSubmit }: { hours: number; others: string[]; nameOf: (id: string) => string; onSubmit: (p: LifePlan, date: string | null) => void }) {
  const { t, tx } = useT();
  const [plan, setPlan] = useState<LifePlan>({ study: 0, work: 0, friends: 0, exercise: 0, hobby: 0, family: 0 });
  const [date, setDate] = useState<string | null>(null);
  const used = LT_ACTS.reduce((a, k) => a + plan[k], 0);
  const left = hours - used;
  const set = (k: keyof LifePlan, d: number) => setPlan((p) => ({ ...p, [k]: Math.max(0, Math.min(p[k] + d, p[k] + (d > 0 ? left : 0))) }));
  return (
    <div className="card ltplan">
      <h3>{t('ltPlanTitle')}</h3>
      <p className={`lthours ${left === 0 ? 'full' : ''}`}>{t('ltLeft', left)}</p>
      {LT_ACTS.map((k) => (
        <div key={k} className="ltact">
          <span>{ACT_ICON[k]} {tx(ACT_NAMES[k])}</span>
          <button type="button" className="btn ghost" aria-label="-1" disabled={plan[k] === 0} onClick={() => set(k, -1)}>−</button>
          <b className="lthrs">{plan[k]}</b>
          <button type="button" className="btn ghost" aria-label="+1" disabled={left === 0} onClick={() => set(k, 1)}>＋</button>
          <span className="ltdots" aria-hidden="true">{'●'.repeat(plan[k])}</span>
        </div>
      ))}
      {others.length > 0 && (
        <>
          <p className="muted small">{t('ltDateAsk')}</p>
          <div className="chips">
            <button type="button" className={`chip ${date === null ? 'on' : ''}`} onClick={() => setDate(null)}>{t('ltNoDate')}</button>
            {others.map((id) => <button key={id} type="button" className={`chip ${date === id ? 'on' : ''}`} onClick={() => setDate(id)}>{nameOf(id)}</button>)}
          </div>
        </>
      )}
      <button className="btn primary big" disabled={left !== 0} onClick={() => onSubmit(plan, date)}>{t('ltSubmit')}</button>
    </div>
  );
}
