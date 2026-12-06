// 共同點破冰：每題選一個答案，公布時看見誰跟你一樣。不排名、可跳過。
import type { GameDef } from './types.ts';
import { shuffle } from './rng.ts';
import { COMMON_GROUND_QUESTIONS, type PollQuestion } from './content.ts';
import { actRounds, initRounds, removeRoundPlayer, tally, type RoundAction, type RoundState } from './rounds.ts';
import { randInt } from './rng.ts';

export interface CommonGroundState extends RoundState {
  questions: PollQuestion[];
}

function pairMatches(s: CommonGroundState, a: string, b: string): number {
  let n = 0;
  for (const r of s.answers) {
    const x = r[a];
    if (x !== undefined && x >= 0 && x === r[b]) n++;
  }
  return n;
}

export const commonGround: GameDef<CommonGroundState, RoundAction> = {
  id: 'commonGround',
  name: { zh: '共同點破冰', en: 'Common Ground' },
  desc: {
    zh: '每題選一個答案，公布時就知道誰跟你一樣。不比輸贏，不想答可以跳過。',
    en: 'Pick an answer each round and see who chose the same. No winners, and you can always skip.',
  },
  minPlayers: 2,
  maxPlayers: 200,

  init(players, ctx, options) {
    const n = typeof options?.rounds === 'number' ? Math.min(Math.max(Math.floor(options.rounds), 3), 10) : 5;
    const questions = shuffle(COMMON_GROUND_QUESTIONS, ctx.rng).slice(0, n);
    return { ...initRounds(players, n), questions };
  },

  act(s, playerId, action, _ctx, isHost) {
    return actRounds(s, playerId, action, isHost, s.questions[s.round].options.length, true);
  },

  view(s, playerId) {
    const q = s.questions[s.round];
    const cur = s.answers[s.round];
    const base = {
      round: s.round,
      total: s.total,
      phase: s.phase,
      question: q,
      myAnswer: playerId ? cur[playerId] ?? null : null,
      answeredCount: Object.keys(cur).length,
      playerCount: s.players.length,
      reveal: s.phase === 'answering' ? null : tally(s, s.round, q.options.length).byOption,
      summary: null as null | { myMatches: { id: string; count: number }[]; bestPair: { a: string; b: string; count: number } | null },
    };
    if (s.phase !== 'summary') return base;

    let bestPair: { a: string; b: string; count: number } | null = null;
    for (let i = 0; i < s.players.length; i++) {
      for (let j = i + 1; j < s.players.length; j++) {
        const count = pairMatches(s, s.players[i].id, s.players[j].id);
        if (count > 0 && (!bestPair || count > bestPair.count)) bestPair = { a: s.players[i].id, b: s.players[j].id, count };
      }
    }
    const myMatches = playerId
      ? s.players
          .filter((p) => p.id !== playerId)
          .map((p) => ({ id: p.id, count: pairMatches(s, playerId, p.id) }))
          .filter((m) => m.count > 0)
          .sort((x, y) => y.count - x.count)
          .slice(0, 3)
      : [];
    return { ...base, summary: { myMatches, bestPair } };
  },

  isOver: (s) => s.phase === 'summary',

  botAction(s, botId, ctx) {
    if (s.phase !== 'answering' || s.answers[s.round][botId] !== undefined) return null;
    if (!s.players.some((p) => p.id === botId)) return null;
    return { type: 'answer', choice: randInt(ctx.rng, 0, s.questions[s.round].options.length - 1) };
  },

  onPlayerLeft: (s, id) => removeRoundPlayer(s, id),
};
