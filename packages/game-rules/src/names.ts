// 各遊戲題庫包的名稱（前端選單要用），題庫本身不在這裡。
import type { Text } from './types.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export type AiCategory = 'myth' | 'can' | 'privacy' | 'scam';

export const AI_CATEGORY_NAMES: Record<AiCategory, Text> = {
  myth: tt('真的還假的', 'True or false'),
  can: tt('AI 會做什麼', 'What AI can do'),
  privacy: tt('隱私紅綠燈', 'Privacy traffic light'),
  scam: tt('防詐大作戰', 'Spot the scam'),
};

export type ClueDeck = 'general' | 'family' | 'christmas';
export const CLUE_DECK_NAMES: Record<ClueDeck, Text> = { general: tt('一般', 'General'), family: tt('家庭', 'Family'), christmas: tt('聖誕', 'Christmas') };

export type GratitudePack = 'general' | 'church';

export const GRATITUDE_PACK_NAMES: Record<GratitudePack, Text> = {
  general: tt('一般', 'General'),
  church: tt('教會小組', 'Church group'),
};

export type PraisePack = 'general' | 'church';

export const PRAISE_PACK_NAMES: Record<PraisePack, Text> = {
  general: tt('一般', 'General'),
  church: tt('教會小組（聖靈果子）', 'Church group (fruit of the Spirit)'),
};

export type TriviaPack = 'festival' | 'bible';
export const TRIVIA_PACK_NAMES: Record<TriviaPack, Text> = { festival: tt('節慶由來', 'Festivals'), bible: tt('聖經入門', 'Bible basics') };

export type KidsCat = 'animals' | 'colors' | 'count' | 'odd' | 'life' | 'vehicles' | 'feelings' | 'body' | 'weather' | 'pattern' | 'pairs' | 'jobs';
export const KIDS_CAT_NAMES: Record<KidsCat, Text> = {
  animals: tt('🐶 動物', '🐶 Animals'),
  colors: tt('🎨 顏色形狀', '🎨 Colors & shapes'),
  count: tt('🔢 數一數', '🔢 Counting'),
  odd: tt('🔍 找不一樣', '🔍 Odd one out'),
  life: tt('🪥 生活好習慣', '🪥 Good habits'),
  vehicles: tt('🚗 交通工具', '🚗 Vehicles'),
  feelings: tt('😊 心情', '😊 Feelings'),
  body: tt('👀 身體', '👀 My body'),
  weather: tt('🌦️ 天氣', '🌦️ Weather'),
  pattern: tt('🔁 接下來是什麼', '🔁 What comes next'),
  pairs: tt('🧩 配一配', '🧩 Matching'),
  jobs: tt('🧑‍🚒 誰的工作', '🧑‍🚒 Jobs'),
};

export type SpeakCat = 'name' | 'sentence' | 'category' | 'yesno' | 'listen';
export const SPEAK_CAT_NAMES: Record<SpeakCat, Text> = {
  name: tt('🖼️ 看圖說名稱', '🖼️ Name the picture'),
  sentence: tt('💬 句子接龍', '💬 Finish the sentence'),
  category: tt('🗂️ 說出同類', '🗂️ Name things in a group'),
  yesno: tt('👍 是非題', '👍 Yes or no'),
  listen: tt('👂 聽指令', '👂 Listen and tap'),
};
