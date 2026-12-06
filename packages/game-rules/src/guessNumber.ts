// 終極密碼：輪流猜 1–100 的密碼，每猜一次範圍縮小，猜中密碼的人「踩到」。
import type { GameDef, PlayerRef } from './types.ts';
import { randInt, shuffle } from './rng.ts';

export interface GuessNumberState {
  min: number;
  max: number;
  lo: number;
  hi: number;
  secret: number;
  order: string[];
  turn: number;
  history: { playerId: string; guess: number }[];
  loser: string | null;
  aborted: boolean;
}

export type GuessNumberAction = { type: 'guess'; value: number };

export const guessNumber: GameDef<GuessNumberState, GuessNumberAction> = {
  id: 'guessNumber',
  name: { zh: '終極密碼', en: 'Secret Number' },
  desc: {
    zh: '輪流猜 1 到 100 的密碼，範圍越縮越小，猜中的人就「踩到」了！',
    en: 'Take turns guessing a number from 1 to 100. The range shrinks each turn. Whoever hits the secret loses!',
  },
  minPlayers: 2,
  maxPlayers: 50,

  init(players: PlayerRef[], ctx, options) {
    const max = typeof options?.max === 'number' && options.max >= 10 && options.max <= 1000 ? Math.floor(options.max) : 100;
    return {
      min: 1,
      max,
      lo: 1,
      hi: max,
      secret: randInt(ctx.rng, 1, max),
      order: shuffle(players.map((p) => p.id), ctx.rng),
      turn: 0,
      history: [],
      loser: null,
      aborted: false,
    };
  },

  act(s, playerId, action) {
    if (s.loser || s.aborted) return { ok: false, error: 'game_over' };
    if (!action || action.type !== 'guess') return { ok: false, error: 'bad_action' };
    if (s.order[s.turn] !== playerId) return { ok: false, error: 'not_your_turn' };
    const v = action.value;
    if (!Number.isInteger(v) || v < s.lo || v > s.hi) return { ok: false, error: 'out_of_range' };

    const history = [...s.history, { playerId, guess: v }];
    if (v === s.secret) return { ok: true, state: { ...s, history, loser: playerId } };
    const lo = v < s.secret ? v + 1 : s.lo;
    const hi = v > s.secret ? v - 1 : s.hi;
    return { ok: true, state: { ...s, history, lo, hi, turn: (s.turn + 1) % s.order.length } };
  },

  view(s) {
    const over = s.loser !== null || s.aborted;
    return {
      min: s.min,
      max: s.max,
      lo: s.lo,
      hi: s.hi,
      currentPlayerId: over ? null : s.order[s.turn],
      order: s.order,
      history: s.history,
      loser: s.loser,
      aborted: s.aborted,
      secret: over ? s.secret : null,
    };
  },

  isOver: (s) => s.loser !== null || s.aborted,

  // Bots never read the secret: they only see the public range.
  botAction(s, botId, ctx) {
    if (s.loser || s.aborted || s.order[s.turn] !== botId) return null;
    return { type: 'guess', value: randInt(ctx.rng, s.lo, s.hi) };
  },

  onPlayerLeft(s, playerId) {
    const idx = s.order.indexOf(playerId);
    if (idx < 0) return s;
    const order = s.order.filter((id) => id !== playerId);
    if (order.length < 2) return { ...s, order, turn: 0, aborted: s.loser === null };
    let turn = s.turn;
    if (idx < turn) turn -= 1;
    return { ...s, order, turn: turn % order.length };
  },
};
