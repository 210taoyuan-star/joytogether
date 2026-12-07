// 大廳的遊戲分組（前端和伺服器共用，不含題庫）。
import type { GameId, Text } from './types.ts';

/** 大廳的分組：破冰優先。 */
export const GAME_GROUPS: { name: Text; ids: GameId[] }[] = [
  { name: { zh: '破冰認識', en: 'Icebreakers' }, ids: ['commonGround', 'bingo', 'twoTruths', 'pairs', 'knowMe', 'values', 'heartCards', 'lifeChoices', 'happiness', 'lifeTown', 'listen'] },
  { name: { zh: '鼓勵感恩', en: 'Encourage & give thanks' }, ids: ['praise', 'gratitude', 'newYear'] },
  { name: { zh: '派對同樂', en: 'Party' }, ids: ['wheel', 'guessNumber', 'undercover', 'taboo', 'charades', 'hotPotato', 'auction', 'tycoon', 'energyTower', 'clueHunt', 'majority', 'whoMost', 'spectrum', 'caption', 'jokes', 'story'] },
  { name: { zh: '知識問答', en: 'Quiz' }, ids: ['estimate', 'festQuiz', 'geoQuiz', 'wordQuiz', 'idiomQuiz', 'mathRush', 'animalQuiz', 'emojiQuiz', 'logicQuiz', 'classicalQuiz', 'treasureQuiz', 'bibleWho', 'bibleVerse', 'faith', 'aiQuiz'] },
  { name: { zh: '情侶兩人', en: 'For two' }, ids: ['couple', 'loveConnect', 'love36', 'ourFuture', 'timeMachine', 'dailyLove', 'dateDice'] },
  { name: { zh: '陪伴練習', en: 'Practice together' }, ids: ['kidsPics', 'speakPics'] },
];
