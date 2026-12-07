// 遊戲目錄：大廳的推薦篩選（目的、長度、人數、AI、關鍵字）。遊戲越來越多時，主持人用這裡快速找到合適的。
import type { GameDef, GameId, Text } from './types.ts';

/** 預設設定下大約玩多久（分鐘）。新增遊戲時一起填。 */
export const GAME_MINUTES: Record<GameId, number> = {
  wheel: 5,
  guessNumber: 5,
  commonGround: 10,
  twoTruths: 15,
  pairs: 10,
  knowMe: 15,
  values: 10,
  praise: 20,
  gratitude: 15,
  majority: 10,
  whoMost: 10,
  spectrum: 15,
  caption: 15,
  jokes: 15,
  kidsPics: 10,
  speakPics: 15,
  bibleVerse: 10,
  classicalQuiz: 10,
  treasureQuiz: 10,
  logicQuiz: 10,
  listen: 20,
  story: 15,
  estimate: 10,
  festQuiz: 10,
  faith: 15,
  aiQuiz: 10,
  couple: 15,
  dateDice: 20,
  bingo: 15,
  heartCards: 15,
  lifeChoices: 10,
  happiness: 10,
  newYear: 15,
  undercover: 20,
  taboo: 15,
  charades: 15,
  hotPotato: 10,
  auction: 15,
  clueHunt: 20,
  tycoon: 30,
  lifeTown: 20,
  energyTower: 20,
  geoQuiz: 10,
  wordQuiz: 10,
  idiomQuiz: 10,
  mathRush: 5,
  animalQuiz: 10,
  emojiQuiz: 10,
  bibleWho: 10,
  love36: 20,
  loveConnect: 15,
  ourFuture: 15,
  timeMachine: 15,
  dailyLove: 5,
};

export type LengthFilter = 'any' | 'short' | 'mid' | 'long';
export const LENGTH_NAMES: Record<Exclude<LengthFilter, 'any'>, Text> = {
  short: { zh: '10 分鐘內', en: 'Up to 10 min' },
  mid: { zh: '15 分鐘左右', en: 'About 15 min' },
  long: { zh: '20 分鐘以上', en: '20 min or more' },
};

export interface GameFilter {
  /** 只看某個分類（GAME_GROUPS 的索引）；null = 全部。 */
  group: number | null;
  length: LengthFilter;
  /** 房間目前的人數；給了就只留人數合適的遊戲。 */
  seats: { all: number; humans: number } | null;
  /** 只留可以加 AI 玩家的遊戲。 */
  aiOk: boolean;
  query: string;
}

export const NO_FILTER: GameFilter = { group: null, length: 'any', seats: null, aiOk: false, query: '' };

function fitsLength(mins: number, f: LengthFilter): boolean {
  if (f === 'short') return mins <= 10;
  if (f === 'mid') return mins > 10 && mins < 20;
  if (f === 'long') return mins >= 20;
  return true;
}

const norm = (s: string) => s.toLowerCase().replace(/[\s・·'’"“”!?！？,，.。:：()（）-]/g, '');

/** 依條件篩出遊戲，保留分類順序。回傳每個分類剩下的遊戲（空分類會拿掉）。 */
export function filterGames(
  games: Record<GameId, Pick<GameDef, 'name' | 'desc' | 'minPlayers' | 'maxPlayers' | 'humansOnly'>>,
  groups: { name: Text; ids: GameId[] }[],
  f: GameFilter,
): { group: number; ids: GameId[] }[] {
  const q = norm(f.query.trim());
  return groups
    .map((g, i) => ({
      group: i,
      ids: g.ids.filter((id) => {
        const game = games[id];
        if (f.group !== null && f.group !== i) return false;
        if (!fitsLength(GAME_MINUTES[id], f.length)) return false;
        if (f.aiOk && game.humansOnly) return false;
        if (f.seats) {
          const n = game.humansOnly ? f.seats.humans : f.seats.all;
          if (n < game.minPlayers || n > game.maxPlayers) return false;
        }
        if (q) {
          const hay = norm([game.name.zh, game.name.en, game.desc.zh, game.desc.en, groups[i].name.zh, groups[i].name.en].join(' '));
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
    }))
    .filter((g) => g.ids.length > 0);
}
