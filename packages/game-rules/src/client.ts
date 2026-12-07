// 前端專用入口：只匯出畫面需要的名稱、圖示、分類與規則常數，不含任何題庫。
// 題目只放在伺服器，進行到哪一題才由伺服器送那一題。前端請一律從這裡 import，不要 import index.ts。
export type { GameId, Lang, Text } from './types.ts';
export type { Block, Input, Label, StagedView } from './staged.ts';
export { GAME_META, type GameMeta } from './meta.ts';
export { GAME_PURPOSE, MODE_NAMES, MODE_ICONS, type PlayMode, type Purpose } from './purpose.ts';
export { SCENES, SCENE_GROUPS, SCENE_AUDIENCES, SCENE_GOALS, SCENE_TIMES } from './scenes.ts';
export { GAME_GROUPS } from './groups.ts';
export { GAME_ICONS, CONFETTI_ICONS } from './icons.ts';
export { GAME_MINUTES, LENGTH_NAMES, NO_FILTER, filterGames, type GameFilter, type LengthFilter } from './catalog.ts';
export { AI_CATEGORY_NAMES, KIDS_CAT_NAMES, SPEAK_CAT_NAMES, CLUE_DECK_NAMES, GRATITUDE_PACK_NAMES, PRAISE_PACK_NAMES, TRIVIA_PACK_NAMES } from './names.ts';
export { STAT_KEYS, STAT_NAMES, ACTS as LT_ACTS, ACT_NAMES, TITLES as LT_TITLES, type Plan as LifePlan, type StatKey } from './lifeTownMeta.ts';
export { LANES as ET_LANES, LANE_NAMES, MOVE_NAMES, ROLES as ET_ROLES, TOWER_AT, BASE_AT, BOOST_COST, type Team, type Lane, type Move, type Role as EtRole } from './energyTower.ts';
export { HOW_TO, type HowStep } from './howto.ts';
