// 商業大亨畫面：7×7 外圈棋盤（24 格），中間顯示骰子與輪到誰；下方是要做的動作、資產表與紀錄。
import { useState, type FormEvent } from 'react';
import type { Text } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import type { GameProps } from './common.ts';

interface Cell {
  kind: 'start' | 'rest' | 'card' | 'shop';
  name: Text;
  icon: string;
  district?: number;
  price?: number;
  owner: string | null;
  branches: number;
  rent: number | null;
}
interface TyView {
  board: Cell[];
  districts: { name: Text; color: string; branchCost: number }[];
  players: { id: string; pos: number; cash: number; out: boolean; worth: number }[];
  turn: string | null;
  phase: 'roll' | 'buy' | 'auction' | 'over';
  round: number;
  maxRounds: number;
  dice: [number, number] | null;
  auction: { sq: number; done: string[]; mine: number | null; max: number } | null;
  canBranch: number[];
  log: Text[];
  lastCard: Text | null;
}

const COLORS = ['#e4572e', '#2e86ab', '#f2a541', '#5bb26a', '#9a6bd1', '#e0648f'];
const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/** 第 i 格在 7×7 格線上的位置：上排 0–6 左到右、右欄 7–11、下排 12–18 右到左、左欄 19–23。 */
function place(i: number): { gridRow: number; gridColumn: number } {
  if (i <= 6) return { gridRow: 1, gridColumn: i + 1 };
  if (i <= 11) return { gridRow: i - 5, gridColumn: 7 };
  if (i <= 18) return { gridRow: 7, gridColumn: 19 - i };
  return { gridRow: 25 - i, gridColumn: 1 };
}

/** 棋子上的字：中文名取最後一個字（小樂 → 樂），英文取第一個字母；去掉 AI 前綴，免得 AI 玩家都是「A」。 */
function initial(name: string): string {
  const n = name.replace(/^AI\s*/i, '').trim() || name;
  const chars = [...n];
  return /[\u3400-\u9fff]/.test(n) ? chars[chars.length - 1]! : chars[0]!.toUpperCase();
}

export function Tycoon({ view, act, nameOf, room, isHost }: GameProps) {
  const v0 = view as TyView;
  // 主持人用房間的「結束這場」時，遊戲狀態不會變，以房間階段為準。
  const v: TyView = room.phase === 'RESULTS' ? { ...v0, phase: 'over', canBranch: [] } : v0;
  const { t, tx } = useT();
  const color = (pid: string | null) => (pid ? COLORS[Math.max(0, v.players.findIndex((p) => p.id === pid)) % COLORS.length] : 'transparent');
  const me = v.players.find((p) => p.id === room.you) ?? null;
  const mine = me && !me.out ? me : null;
  const myTurn = !!mine && v.turn === mine.id;
  const here = mine ? v.board[mine.pos] : null;
  const turnPos = v.turn && v.phase !== 'over' ? (v.players.find((p) => p.id === v.turn)?.pos ?? null) : null;
  const rank = [...v.players].sort((a, b) => Number(a.out) - Number(b.out) || b.worth - a.worth);

  return (
    <section className="game tycoon">
      <p className="muted center">{v.phase === 'over' ? t('tyOver') : t('tyRound', v.round, v.maxRounds)}</p>
      <div className="tyboard">
        {v.board.map((c, i) => (
          <div
            key={i}
            className={`tycell k-${c.kind}${turnPos === i ? ' turnhere' : ''}${mine && mine.pos === i ? ' mehere' : ''}`}
            style={{ ...place(i), borderTopColor: c.district !== undefined ? v.districts[c.district].color : undefined, ['--tc' as string]: turnPos === i && v.turn ? color(v.turn) : undefined }}
            title={tx(c.name)}
          >
            {mine && mine.pos === i && <span className="tyme" aria-label={t('tyYouHere')}>📍</span>}
            <span className="tyicon">{c.icon}</span>
            <span className="tyname">{tx(c.name)}</span>
            {c.kind === 'shop' && (c.owner ? <span className="tyown" style={{ background: color(c.owner) }}>{'★'.repeat(c.branches) || '·'}</span> : <span className="typrice">${c.price}</span>)}
            <span className="tytokens">
              {v.players.filter((p) => !p.out && p.pos === i).map((p) => (
                <i key={`${p.id}-${p.pos}`} className={`${p.id === room.you ? 'me' : ''}${p.id === v.turn ? ' now' : ''}`} style={{ background: color(p.id) }} title={nameOf(p.id)}>
                  {initial(nameOf(p.id))}
                </i>
              ))}
            </span>
          </div>
        ))}
        <div className="tycenter">
          <div className="tydice" key={`${v.dice?.join() ?? ""}-${v.log.length}-${v.turn}`} aria-label={v.dice ? `${v.dice[0]} + ${v.dice[1]}` : ''}>{v.dice ? `${DIE[v.dice[0]]}${DIE[v.dice[1]]}` : '🎲'}</div>
          {v.turn && v.phase !== 'over' && (
            <p>
              <i className="tydot" style={{ background: color(v.turn) }} /> {t('tyTurn', nameOf(v.turn))}
            </p>
          )}
          {v.lastCard && <p className="tycard">🎴 {tx(v.lastCard)}</p>}
        </div>
      </div>

      {v.phase !== 'over' && (
        <div className="card tyact">
          {v.phase === 'roll' && myTurn && (
            <>
              <button className="btn primary big" onClick={() => act({ type: 'roll' })}>🎲 {t('tyRoll')}</button>
              {v.canBranch.length > 0 && (
                <>
                  <p className="muted small">{t('tyBranchHint')}</p>
                  <div className="row wrap">
                    {v.canBranch.map((i) => (
                      <button key={i} className="btn ghost" onClick={() => act({ type: 'branch', sq: i })}>
                        ＋ {tx(v.board[i].name)}（${v.districts[v.board[i].district!].branchCost}）
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {v.phase === 'buy' && myTurn && here && (
            <>
              <h3>{here.icon} {tx(here.name)}</h3>
              <p>{t('tyBuyAsk', here.price!, mine!.cash)}</p>
              <div className="row">
                <button className="btn primary" disabled={mine!.cash < here.price!} onClick={() => act({ type: 'buy' })}>{t('tyBuy', here.price!)}</button>
                <button className="btn ghost" onClick={() => act({ type: 'pass' })}>{t('tyPass')}</button>
              </div>
            </>
          )}
          {v.phase === 'auction' && v.auction && (
            <>
              <h3>🔨 {t('tyAuction', tx(v.board[v.auction.sq].name))}</h3>
              <p className="muted small">{t('tyAuctionHint', v.board[v.auction.sq].price!)}</p>
              {mine ? (
                v.auction.mine === null ? <BidForm max={v.auction.max} onBid={(n) => act({ type: 'bid', value: n })} /> : <p className="notice ok">{t('tyBidSent', v.auction.mine)}</p>
              ) : null}
              <p className="muted small">{t('tyBidders', v.auction.done.length, v.players.filter((p) => !p.out).length)}</p>
            </>
          )}
          {!myTurn && v.phase !== 'auction' && v.turn && <p className="waitbox">{t('tyWait', nameOf(v.turn))}</p>}
          {isHost && (
            <div className="row between tyhost">
              <button className="link" onClick={() => act({ type: 'skip' })}>{t('tySkip')}</button>
              <button className="link danger" onClick={() => confirm(t('tyEndAsk')) && act({ type: 'end' })}>{t('tyEnd')}</button>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h3>{t('tyWorth')}</h3>
        <ul className="prows">
          {rank.map((p) => (
            <li key={p.id} className={p.out ? 'muted' : ''}>
              <b className="pnames"><i className="tydot" style={{ background: color(p.id) }} /> {nameOf(p.id)}{p.out ? `（${t('tyOut')}）` : ''}</b>
              <span className="pval">{t('tyMoney', p.cash, p.worth)}</span>
            </li>
          ))}
        </ul>
      </div>

      <details className="card" open>
        <summary>{t('tyLog')}</summary>
        <ul className="tylog">{v.log.map((l, i) => <li key={i}>{tx(l)}</li>)}</ul>
      </details>

      <details className="card">
        <summary>{t('tyRules')}</summary>
        <ul className="tylog">
          {(['tyR1', 'tyR2', 'tyR3', 'tyR4', 'tyR5'] as const).map((k) => <li key={k}>{t(k)}</li>)}
        </ul>
      </details>
    </section>
  );
}

/** 暗標出價：可以直接填數字，也可以按 −10／−1／+1／+10。 */
function BidForm({ max, onBid }: { max: number; onBid: (n: number) => void }) {
  const { t } = useT();
  const [val, setVal] = useState('0');
  const n = Number(val.replace(/,/g, ''));
  const valid = val.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= max;
  const step = (d: number) => setVal(String(Math.min(max, Math.max(0, (Number.isFinite(n) ? n : 0) + d))));
  const submit = (e: FormEvent) => (e.preventDefault(), valid && onBid(n));
  return (
    <form className="answerform" onSubmit={submit}>
      <div className="stepper">
        {[-10, -1].map((d) => <button key={d} type="button" className="btn ghost" onClick={() => step(d)}>{d}</button>)}
        <span className="stepval">{val.trim() === '' ? 0 : val}</span>
        {[1, 10].map((d) => <button key={d} type="button" className="btn ghost" onClick={() => step(d)}>+{d}</button>)}
      </div>
      <div className="row">
        <input inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} aria-label={t('ptBidPh')} placeholder={t('ptBidPh')} />
      </div>
      <p className="muted small center">{t('ptMax', max)}・{t('tyZero')}</p>
      <button className="btn primary" disabled={!valid}>{t('tyBidBtn')}</button>
    </form>
  );
}
