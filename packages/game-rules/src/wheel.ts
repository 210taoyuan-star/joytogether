// 幸運大轉盤：主持人轉盤，結果由伺服器決定，畫面只負責動畫。
import { moderate } from './moderation.ts';
import type { GameDef, Lang, PlayerRef } from './types.ts';
import { randInt } from './rng.ts';
import { WHEEL_PRESETS, type WheelPreset } from './content.ts';

export interface WheelState {
  preset: WheelPreset | 'custom';
  options: string[];
  players: PlayerRef[];
  spins: { id: number; index: number; by: string; at: number }[];
  ended: boolean;
}

export type WheelAction =
  | { type: 'spin' }
  | { type: 'setPreset'; preset: WheelPreset }
  | { type: 'setOptions'; options: string[] }
  | { type: 'end' };

const MAX_OPTIONS = 12;
const MAX_OPTION_LEN = 30;

function presetOptions(preset: WheelPreset, players: PlayerRef[], lang: Lang): string[] {
  if (preset === 'players') return players.map((p) => p.name);
  return WHEEL_PRESETS[preset].map((t) => t[lang]);
}

export const wheel: GameDef<WheelState, WheelAction> = {
  id: 'wheel',
  name: { zh: '幸運大轉盤', en: 'Lucky Wheel' },
  desc: {
    zh: '轉出破冰問題、小挑戰，或抽出下一位分享的人。內容可以自己改。',
    en: 'Spin for an icebreaker question, a small challenge, or who shares next. Edit the slices any time.',
  },
  minPlayers: 1,
  maxPlayers: 200,

  init(players, ctx, options) {
    const p = options?.preset;
    const preset: WheelPreset = p === 'challenges' || p === 'players' ? p : 'questions';
    const humans = players.filter((x) => !x.isBot);
    return { preset, options: presetOptions(preset, humans, ctx.lang), players: humans, spins: [], ended: false };
  },

  act(s, playerId, action, ctx, isHost) {
    if (s.ended) return { ok: false, error: 'game_over' };
    if (!isHost) return { ok: false, error: 'host_only' };
    switch (action?.type) {
      case 'spin': {
        if (s.options.length < 2) return { ok: false, error: 'need_options' };
        const id = (s.spins.at(-1)?.id ?? 0) + 1;
        const spin = { id, index: randInt(ctx.rng, 0, s.options.length - 1), by: playerId, at: ctx.now };
        return { ok: true, state: { ...s, spins: [...s.spins, spin].slice(-20) } };
      }
      case 'setPreset': {
        const preset = action.preset;
        if (preset !== 'questions' && preset !== 'challenges' && preset !== 'players') return { ok: false, error: 'bad_action' };
        const options = presetOptions(preset, s.players, ctx.lang);
        if (options.length < 2) return { ok: false, error: 'need_options' };
        return { ok: true, state: { ...s, preset, options, spins: [] } };
      }
      case 'setOptions': {
        if (!Array.isArray(action.options)) return { ok: false, error: 'bad_action' };
        const options = action.options
          .filter((o): o is string => typeof o === 'string')
          .map((o) => o.trim().slice(0, MAX_OPTION_LEN))
          .filter(Boolean)
          .slice(0, MAX_OPTIONS);
        if (options.length < 2) return { ok: false, error: 'need_options' };
        if (options.some((o) => !moderate(o).ok)) return { ok: false, error: 'blocked_content' };
        return { ok: true, state: { ...s, preset: 'custom', options, spins: [] } };
      }
      case 'end':
        return { ok: true, state: { ...s, ended: true } };
      default:
        return { ok: false, error: 'bad_action' };
    }
  },

  view(s) {
    return { preset: s.preset, options: s.options, lastSpin: s.spins.at(-1) ?? null, history: s.spins.slice(-8).reverse(), ended: s.ended };
  },

  isOver: (s) => s.ended,

  onPlayerLeft(s, playerId) {
    const players = s.players.filter((p) => p.id !== playerId);
    if (s.preset !== 'players') return { ...s, players };
    return { ...s, players, options: players.map((p) => p.name), spins: [] };
  },
};
