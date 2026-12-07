// 人生小鎮的屬性、活動與稱號名稱（前端畫面用，不含事件卡）。
import type { Text } from './types.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export const STAT_KEYS = ['health', 'joy', 'skill', 'money', 'social', 'family'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

export const ACTS = ['study', 'work', 'friends', 'exercise', 'hobby', 'family'] as const;
export type Act = (typeof ACTS)[number];
export type Plan = Record<Act, number>;

export const STAT_NAMES: Record<StatKey, Text> = {
  health: tt('健康', 'Health'), joy: tt('快樂', 'Joy'), skill: tt('知識', 'Skills'),
  money: tt('存款', 'Savings'), social: tt('友誼', 'Friends'), family: tt('家庭', 'Family'),
};
export const ACT_NAMES: Record<Act, Text> = {
  study: tt('讀書進修', 'Study'), work: tt('工作賺錢', 'Work'), friends: tt('陪朋友', 'Friends'),
  exercise: tt('運動', 'Exercise'), hobby: tt('興趣', 'Hobbies'), family: tt('陪家人', 'Family'),
};

/** 每項最高的人得到一個稱號。 */
export const TITLES: Record<StatKey, Text> = {
  health: tt('健康達人', 'Picture of Health'), joy: tt('快樂天使', 'Joy Bringer'), skill: tt('博學專家', 'Know-It-All'),
  money: tt('理財高手', 'Money Wise'), social: tt('人氣王', 'Friend Magnet'), family: tt('顧家好手', 'Family Heart'),
};
