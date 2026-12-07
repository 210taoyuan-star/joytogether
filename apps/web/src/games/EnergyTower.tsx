// 能量塔爭奪戰畫面：上方是自己的隊伍與角色，中間三條路線（藍隊在左、紅隊在右），下方選路線與行動、看隊友的安排、看公布結果。
import { useEffect, useState } from 'react';
import { ET_LANES, ET_ROLES, LANE_NAMES, MOVE_NAMES, TOWER_AT, BASE_AT, BOOST_COST, type Lane, type Move, type Team, type EtRole } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import type { GameProps } from './common.ts';

interface Pick { lane: Lane; move: Move; boost: boolean }
interface LaneResult { blue: { push: number; guard: number }; red: { push: number; guard: number }; shift: number }
interface EtView {
  round: number;
  maxRounds: number;
  phase: 'plan' | 'reveal' | 'over';
  lanes: Record<Lane, number>;
  locks: Record<Lane, { min: number; max: number }>;
  crystals: Record<Team, number>;
  me: { team: Team; role: EtRole; pick: Pick | null } | null;
  players: { id: string; team: Team; role: EtRole; done: boolean; pick: Pick | null; contrib: number }[];
  last: { lanes: Record<Lane, LaneResult>; boosts: string[]; gathered: Record<Team, number> } | null;
  status: Record<Team, { towers: number; bases: number }>;
  winner: Team | 'draw' | null;
}

const MOVE_ICON: Record<Move, string> = { push: '⚡', guard: '🛡️', gather: '💎' };
const pct = (v: number) => ((v + BASE_AT) / (BASE_AT * 2)) * 100;

function LaneBar({ lane, v, lock, res }: { lane: Lane; v: number; lock: { min: number; max: number }; res?: LaneResult }) {
  const { t, tx } = useT();
  const towers = [...TOWER_AT.map((a) => -a), ...TOWER_AT];
  return (
    <div className="etlane">
      <div className="row between etlanehead">
        <b>{tx(LANE_NAMES[lane])}</b>
        {res && <span className={`etshift ${res.shift > 0 ? 'blue' : res.shift < 0 ? 'red' : ''}`}>{res.shift === 0 ? t('etHold') : res.shift > 0 ? t('etBlueGain', res.shift) : t('etRedGain', -res.shift)}</span>}
      </div>
      <div className="ettrack">
        <span className={`etbase b ${v <= -BASE_AT ? 'lit red' : ''}`}>🏰</span>
        <div className="etbar">
          <div className="etfill blue" style={{ width: `${Math.max(0, pct(v) - 50)}%`, left: '50%' }} />
          <div className="etfill red" style={{ width: `${Math.max(0, 50 - pct(v))}%`, left: `${pct(v)}%` }} />
          {towers.map((a) => {
            const lit = a > 0 ? lock.min >= a : lock.max <= a;
            return <span key={a} className={`ettower ${lit ? (a > 0 ? 'lit blue' : 'lit red') : ''}`} style={{ left: `${pct(a)}%` }}>🗼</span>;
          })}
          <span className="etmark" style={{ left: `${pct(v)}%` }} />
        </div>
        <span className={`etbase r ${v >= BASE_AT ? 'lit blue' : ''}`}>🏯</span>
      </div>
      {res && (
        <p className="muted small etres">
          🔵 ⚡{res.blue.push} 🛡️{res.blue.guard}　🔴 ⚡{res.red.push} 🛡️{res.red.guard}
        </p>
      )}
    </div>
  );
}

export function EnergyTower({ view, act, nameOf, room, isHost }: GameProps) {
  const v = view as EtView;
  const { t, tx } = useT();
  const over = v.phase === 'over' || room.phase === 'RESULTS';
  const me = v.me;
  const [lane, setLane] = useState<Lane | null>(me?.pick?.lane ?? null);
  const [move, setMove] = useState<Move | null>(me?.pick?.move ?? null);
  const [boost, setBoost] = useState(me?.pick?.boost ?? false);
  useEffect(() => {
    if (v.phase === 'plan' && !me?.pick) (setLane(null), setMove(null), setBoost(false));
  }, [v.round, v.phase]);
  const canBoost = !!me && v.crystals[me.team] >= BOOST_COST && move !== 'gather';
  const mates = v.players.filter((p) => me && p.team === me.team && p.id !== room.you);
  const done = v.players.filter((p) => p.done).length;
  const roleLine = (r: EtRole) => `${ET_ROLES[r].icon} ${tx(ET_ROLES[r].name)}`;
  const pickLine = (p: Pick | null) => (p ? `${tx(LANE_NAMES[p.lane])} ${MOVE_ICON[p.move]} ${tx(MOVE_NAMES[p.move])}${p.boost ? ' ✨' : ''}` : t('etThinking'));

  return (
    <section className={`game energytower ${me ? `team-${me.team}` : ''}`}>
      <div className="row between etscore">
        <span className="ethud blue">🔵 {t('etBlue')} 🗼{v.status.blue.towers} 💎{v.crystals.blue}</span>
        <span className="muted">{over ? t('etOver') : t('etRound', v.round, v.maxRounds)}</span>
        <span className="ethud red">🔴 {t('etRed')} 🗼{v.status.red.towers} 💎{v.crystals.red}</span>
      </div>

      {me && !over && (
        <div className={`card etme ${me.team}`}>
          <b>{me.team === 'blue' ? t('etYouBlue') : t('etYouRed')}</b>
          <p>{roleLine(me.role)}：{tx(ET_ROLES[me.role].desc)}</p>
        </div>
      )}

      {v.winner && (
        <p className={`etwin ${v.winner}`}>{v.winner === 'draw' ? t('etDraw') : v.winner === 'blue' ? t('etBlueWin') : t('etRedWin')}</p>
      )}

      <div className="card etmap">
        {ET_LANES.map((l) => <LaneBar key={l} lane={l} v={v.lanes[l]} lock={v.locks[l]} res={v.phase !== 'plan' ? v.last?.lanes[l] : undefined} />)}
      </div>

      {v.phase === 'plan' && !over && me && (
        <div className="card etplan">
          <h3>{t('etPlanTitle')}</h3>
          <p className="muted small">{t('etLane')}</p>
          <div className="chips">
            {ET_LANES.map((l) => <button key={l} className={`chip ${lane === l ? 'on' : ''}`} onClick={() => setLane(l)}>{tx(LANE_NAMES[l])}</button>)}
          </div>
          <p className="muted small">{t('etMove')}</p>
          <div className="etmoves">
            {(['push', 'guard', 'gather'] as Move[]).map((m) => (
              <button key={m} className={`choice ${move === m ? 'on' : ''}`} onClick={() => (setMove(m), m === 'gather' && setBoost(false))}>
                <b>{MOVE_ICON[m]} {tx(MOVE_NAMES[m])}</b>
                <small>{t(m === 'push' ? 'etPushHint' : m === 'guard' ? 'etGuardHint' : 'etGatherHint')}</small>
              </button>
            ))}
          </div>
          <label className={`etboost ${canBoost ? '' : 'muted'}`}>
            <input type="checkbox" checked={boost && canBoost} disabled={!canBoost} onChange={(e) => setBoost(e.target.checked)} /> ✨ {t('etBoost', BOOST_COST)}
          </label>
          <button className="btn primary big" disabled={!lane || !move} onClick={() => act({ type: 'pick', lane, move, boost: boost && canBoost })}>
            {me.pick ? t('etChange') : t('etSend')}
          </button>
          {me.pick && <p className="notice ok">{t('etMine', pickLine(me.pick))}</p>}
          {mates.length > 0 && (
            <>
              <p className="muted small">{t('etMates')}</p>
              <ul className="prows">
                {mates.map((p) => (
                  <li key={p.id}><b className="pnames">{roleLine(p.role)} {nameOf(p.id)}</b><span className="pval">{pickLine(p.pick)}</span></li>
                ))}
              </ul>
            </>
          )}
          <p className="muted small center">{t('etDone', done, v.players.length)}</p>
        </div>
      )}

      {v.phase !== 'plan' && v.last && (
        <div className="card">
          <h3>{over ? t('etFinal') : t('etThisRound')}</h3>
          {(['blue', 'red'] as Team[]).map((tm) => (
            <div key={tm}>
              <p className={`etteamtag ${tm}`}>{tm === 'blue' ? `🔵 ${t('etBlue')}` : `🔴 ${t('etRed')}`}{!over && v.last!.gathered[tm] > 0 ? `　💎+${v.last!.gathered[tm]}` : ''}</p>
              <ul className="prows">
                {v.players.filter((p) => p.team === tm).sort((a, b) => b.contrib - a.contrib).map((p) => (
                  <li key={p.id}>
                    <b className="pnames">{ET_ROLES[p.role].icon} {nameOf(p.id)}{v.last!.boosts.includes(p.id) ? ' ✨' : ''}</b>
                    <span className="pval">{over ? t('etContrib', p.contrib) : pickLine(p.pick)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {!over && (isHost ? <button className="btn primary big" onClick={() => act({ type: 'next' })}>{v.winner ? t('etSeeResult') : t('etNext')}</button> : <p className="muted center">{t('rdWaitHost')}</p>)}
        </div>
      )}

      {isHost && v.phase === 'plan' && !over && (
        <div className="row between tyhost">
          <span className="muted small">{t('etDone', done, v.players.length)}</span>
          <button className="link" onClick={() => act({ type: 'skip' })}>{t('etSkip')}</button>
        </div>
      )}

      <details className="card">
        <summary>{t('tyRules')}</summary>
        <ul className="tylog">{(['etR1', 'etR2', 'etR3', 'etR4'] as const).map((k) => <li key={k}>{t(k)}</li>)}</ul>
      </details>
    </section>
  );
}
