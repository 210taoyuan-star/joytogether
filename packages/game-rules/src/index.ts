import type { GameDef, GameId, Text } from './types.ts';
import { guessNumber } from './guessNumber.ts';
import { wheel } from './wheel.ts';
import { commonGround } from './commonGround.ts';
import { aiQuiz } from './aiQuiz.ts';
import { praise } from './praise.ts';
import { gratitude } from './gratitude.ts';
import { faith } from './faith.ts';
import { spectrum } from './spectrum.ts';
import { heartCards, timeMachine, love36, newYear, lifeChoices, dailyLove, loveConnect, ourFuture, happiness } from './talk.ts';
import { geoQuiz, wordQuiz, idiomQuiz, animalQuiz, emojiQuiz, bibleWho, mathRush } from './quizzes.ts';
import { undercover, taboo, charades, hotPotato, auction } from './party2.ts';
import { bingo } from './bingo.ts';
import { clueHunt } from './clueHunt.ts';
import { tycoon } from './tycoon.ts';
import { lifeTown } from './lifeTown.ts';
import { energyTower } from './energyTower.ts';
export { GAME_ICONS, CONFETTI_ICONS } from './icons.ts';
export { SCENES, type Scene } from './scenes.ts';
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
export { HEART_CARDS, LOVE_36 } from './talk.ts';
export { makeMath } from './quizzes.ts';
export { AUCTION_BUDGET, AUCTION_DECKS, UNDERCOVER_PAIRS } from './party2.ts';
export { BINGO_PROMPTS, lineCount, type BingoState } from './bingo.ts';
export { CLUE_DECK_NAMES, type ClueDeck } from './clueHunt.ts';
export { BOARD as TYCOON_BOARD, DISTRICTS as TYCOON_DISTRICTS, TYCOON_CARDS, TYCOON_START_CASH, TYCOON_SALARY, rentOf, netWorth, branchable, type TycoonState } from './tycoon.ts';
export { STAGES as LT_STAGES, STAT_KEYS, STAT_NAMES, ACTS as LT_ACTS, ACT_NAMES, LIFE_EVENTS, LT_HOURS, TITLES as LT_TITLES, lifeScore, planEffect, type LifeState, type Plan as LifePlan, type StatKey } from './lifeTown.ts';
export { LANES as ET_LANES, LANE_NAMES, MOVE_NAMES, ROLES as ET_ROLES, TOWER_AT, BASE_AT, BOOST_COST, teamStatus, laneScore, type TowerState, type Team, type Lane, type Move, type Role as EtRole } from './energyTower.ts';
export { heartCards, timeMachine, love36, newYear, lifeChoices, dailyLove, loveConnect, ourFuture, happiness, geoQuiz, wordQuiz, idiomQuiz, animalQuiz, emojiQuiz, bibleWho, mathRush, undercover, taboo, charades, hotPotato, auction, bingo, clueHunt, tycoon, lifeTown, energyTower };
export { praise, gratitude, faith, spectrum, guessNumber, wheel, commonGround, aiQuiz, majority, whoMost, twoTruths, estimate, caption, story, knowMe, values, pairs, festQuiz, couple, dateDice };

export const GAMES: Record<GameId, GameDef> = {
  commonGround, guessNumber, wheel, aiQuiz,
  majority, whoMost, twoTruths, estimate, caption, story, knowMe, values, pairs, festQuiz, couple, dateDice, praise, gratitude, faith, spectrum,
  heartCards, timeMachine, love36, newYear, lifeChoices, dailyLove, loveConnect, ourFuture, happiness, geoQuiz, wordQuiz, idiomQuiz, animalQuiz, emojiQuiz, bibleWho, mathRush, undercover, taboo, charades, hotPotato, auction, bingo, clueHunt, tycoon, lifeTown, energyTower,
};

/** 大廳的分組：破冰優先。 */
export const GAME_GROUPS: { name: Text; ids: GameId[] }[] = [
  { name: { zh: '破冰認識', en: 'Icebreakers' }, ids: ['commonGround', 'bingo', 'twoTruths', 'pairs', 'knowMe', 'values', 'heartCards', 'lifeChoices', 'happiness', 'lifeTown'] },
  { name: { zh: '鼓勵感恩', en: 'Encourage & give thanks' }, ids: ['praise', 'gratitude', 'newYear'] },
  { name: { zh: '派對同樂', en: 'Party' }, ids: ['wheel', 'guessNumber', 'undercover', 'taboo', 'charades', 'hotPotato', 'auction', 'tycoon', 'energyTower', 'clueHunt', 'majority', 'whoMost', 'spectrum', 'caption', 'story'] },
  { name: { zh: '知識問答', en: 'Quiz' }, ids: ['estimate', 'festQuiz', 'geoQuiz', 'wordQuiz', 'idiomQuiz', 'mathRush', 'animalQuiz', 'emojiQuiz', 'bibleWho', 'faith', 'aiQuiz'] },
  { name: { zh: '情侶兩人', en: 'For two' }, ids: ['couple', 'loveConnect', 'love36', 'ourFuture', 'timeMachine', 'dailyLove', 'dateDice'] },
];
export const GAME_ORDER: GameId[] = GAME_GROUPS.flatMap((g) => g.ids);

export function isGameId(x: unknown): x is GameId {
  return typeof x === 'string' && Object.hasOwn(GAMES, x);
}
