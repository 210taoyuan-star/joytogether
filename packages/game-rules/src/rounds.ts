// 回合制作答的共用流程：大家作答 → 公布 → 下一題 → 總結。不計時、可跳過。
import type { ActResult, PlayerRef } from './types.ts';

export type RoundPhase = 'answering' | 'reveal' | 'summary';

export interface RoundState {
  round: number;
  total: number;
  phase: RoundPhase;
  /** answers[round][playerId] = option index, or -1 for skip */
  answers: Record<string, number>[];
  players: PlayerRef[];
}

export type RoundAction = { type: 'answer'; choice: number } | { type: 'reveal' } | { type: 'next' };

export function initRounds(players: PlayerRef[], total: number): RoundState {
  return { round: 0, total, phase: 'answering', answers: Array.from({ length: total }, () => ({})), players };
}

export function allAnswered(s: RoundState): boolean {
  const a = s.answers[s.round];
  return s.players.length > 0 && s.players.every((p) => a[p.id] !== undefined);
}

export function actRounds<S extends RoundState>(
  s: S,
  playerId: string,
  action: RoundAction,
  isHost: boolean,
  optionCount: number,
  allowSkip: boolean,
): ActResult<S> {
  switch (action?.type) {
    case 'answer': {
      if (s.phase !== 'answering') return { ok: false, error: 'not_answering' };
      if (!s.players.some((p) => p.id === playerId)) return { ok: false, error: 'not_playing' };
      const c = action.choice;
      const valid = Number.isInteger(c) && ((c >= 0 && c < optionCount) || (allowSkip && c === -1));
      if (!valid) return { ok: false, error: 'bad_choice' };
      const answers = s.answers.slice();
      answers[s.round] = { ...answers[s.round], [playerId]: c };
      const next = { ...s, answers };
      return { ok: true, state: allAnswered(next) ? { ...next, phase: 'reveal' } : next };
    }
    case 'reveal':
      if (!isHost) return { ok: false, error: 'host_only' };
      if (s.phase !== 'answering') return { ok: false, error: 'not_answering' };
      return { ok: true, state: { ...s, phase: 'reveal' } };
    case 'next':
      if (!isHost) return { ok: false, error: 'host_only' };
      if (s.phase !== 'reveal') return { ok: false, error: 'not_revealed' };
      if (s.round + 1 >= s.total) return { ok: true, state: { ...s, phase: 'summary' } };
      return { ok: true, state: { ...s, round: s.round + 1, phase: 'answering' } };
    default:
      return { ok: false, error: 'bad_action' };
  }
}

export function removeRoundPlayer<S extends RoundState>(s: S, playerId: string): S {
  const next = { ...s, players: s.players.filter((p) => p.id !== playerId) };
  if (next.phase === 'answering' && allAnswered(next)) return { ...next, phase: 'reveal' };
  return next;
}

/** Count of answers per option for the current round, plus who skipped. */
export function tally(s: RoundState, round: number, optionCount: number): { counts: number[]; byOption: string[][] } {
  const counts = Array(optionCount).fill(0);
  const byOption: string[][] = Array.from({ length: optionCount }, () => []);
  for (const [pid, c] of Object.entries(s.answers[round] ?? {})) {
    if (c >= 0 && c < optionCount) {
      counts[c]++;
      byOption[c].push(pid);
    }
  }
  return { counts, byOption };
}
