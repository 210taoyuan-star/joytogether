import type { GameDef, GameId, Text } from './types.ts';
import { guessNumber } from './guessNumber.ts';
import { wheel } from './wheel.ts';
import { commonGround } from './commonGround.ts';
import { aiQuiz } from './aiQuiz.ts';
import { praise } from './praise.ts';
import { gratitude } from './gratitude.ts';
import { faith } from './faith.ts';
import { spectrum } from './spectrum.ts';
import { caption, couple, dateDice, estimate, festQuiz, knowMe, majority, pairs, story, twoTruths, values, whoMost } from './wave1.ts';

export type { ActResult, Ctx, GameDef, GameId, Lang, PlayerRef, Rng, Text } from './types.ts';
export type { RoundPhase } from './rounds.ts';
export type { Block, Input, Label, StagedView } from './staged.ts';
export * from './content.ts';
export * from './partyContent.ts';
export { seededRng, randInt, shuffle } from './rng.ts';
export { estimatePoints } from './wave1.ts';
export { moderate, moderateDeep, type ModCategory, type ModResult } from './moderation.ts';
export { PRAISE_PACK_NAMES, PRAISE_QUALITIES, PRAISE_LESSONS, type PraisePack } from './praise.ts';
export { GRATITUDE_PACK_NAMES, GRATITUDE_PROMPTS, type GratitudePack } from './gratitude.ts';
export { FAITH_SCENARIOS, type FaithScenario } from './faith.ts';
export { SPECTRUMS, spectrumPoints } from './spectrum.ts';
export { GAME_MINUTES, LENGTH_NAMES, NO_FILTER, filterGames, type GameFilter, type LengthFilter } from './catalog.ts';
export { praise, gratitude, faith, spectrum, guessNumber, wheel, commonGround, aiQuiz, majority, whoMost, twoTruths, estimate, caption, story, knowMe, values, pairs, festQuiz, couple, dateDice };

export const GAMES: Record<GameId, GameDef> = {
  commonGround, guessNumber, wheel, aiQuiz,
  majority, whoMost, twoTruths, estimate, caption, story, knowMe, values, pairs, festQuiz, couple, dateDice, praise, gratitude, faith, spectrum,
};

/** 大廳的分組：破冰優先。 */
export const GAME_GROUPS: { name: Text; ids: GameId[] }[] = [
  { name: { zh: '破冰認識', en: 'Icebreakers' }, ids: ['commonGround', 'twoTruths', 'pairs', 'knowMe', 'values'] },
  { name: { zh: '鼓勵感恩', en: 'Encourage & give thanks' }, ids: ['praise', 'gratitude'] },
  { name: { zh: '派對同樂', en: 'Party' }, ids: ['wheel', 'guessNumber', 'majority', 'whoMost', 'spectrum', 'caption', 'story'] },
  { name: { zh: '知識問答', en: 'Quiz' }, ids: ['estimate', 'festQuiz', 'faith', 'aiQuiz'] },
  { name: { zh: '情侶兩人', en: 'For two' }, ids: ['couple', 'dateDice'] },
];
export const GAME_ORDER: GameId[] = GAME_GROUPS.flatMap((g) => g.ids);

export function isGameId(x: unknown): x is GameId {
  return typeof x === 'string' && Object.hasOwn(GAMES, x);
}
