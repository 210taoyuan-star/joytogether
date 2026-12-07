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
import { jokes, listen } from './wave4.ts';
import { kidsPics } from './kids.ts';
import { speakPics } from './adult.ts';
import { bibleVerse, classicalQuiz, treasureQuiz, logicQuiz } from './quizzes2.ts';
export { bibleVerse, classicalQuiz, treasureQuiz, logicQuiz, VERSE_QS, CLASSICAL_QS, TREASURE_QS, makeLogic } from './quizzes2.ts';
export { speakPics, SPEAK_WORDS, SPEAK_SENTENCES, SPEAK_CATEGORIES, SPEAK_YESNO, SPEAK_CATS, SPEAK_CAT_NAMES, type SpeakCat } from './adult.ts';
export { kidsPics, KIDS_QUESTIONS, KIDS_CATS, KIDS_CAT_NAMES, type KidsCat, type KidsQ } from './kids.ts';
export { jokes, listen, JOKES, randomJoke, FEELINGS, LISTEN_TOPICS, LISTEN_QUIZ, type Joke } from './wave4.ts';
export { GAME_ICONS, CONFETTI_ICONS } from './icons.ts';
export { GAME_PURPOSE, MODE_NAMES, MODE_ICONS, type PlayMode, type Purpose } from './purpose.ts';
export { SCENES, SCENE_GROUPS, SCENE_AUDIENCES, SCENE_GOALS, SCENE_TIMES, type SceneTime, type Scene, type SceneGroup, type SceneAudience, type SceneGoal } from './scenes.ts';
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
  heartCards, timeMachine, love36, newYear, lifeChoices, dailyLove, loveConnect, ourFuture, happiness, geoQuiz, wordQuiz, idiomQuiz, animalQuiz, emojiQuiz, bibleWho, mathRush, undercover, taboo, charades, hotPotato, auction, bingo, clueHunt, tycoon, lifeTown, energyTower, jokes, listen, kidsPics, speakPics, bibleVerse, classicalQuiz, treasureQuiz, logicQuiz,
};

export { GAME_GROUPS } from './groups.ts';
import { GAME_GROUPS } from './groups.ts';
export const GAME_ORDER: GameId[] = GAME_GROUPS.flatMap((g) => g.ids);

export function isGameId(x: unknown): x is GameId {
  return typeof x === 'string' && Object.hasOwn(GAMES, x);
}
export { HOW_TO, type HowStep } from './howto.ts';
