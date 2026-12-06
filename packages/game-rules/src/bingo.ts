// 歡樂賓果（找人賓果）：每人一張 4×4 卡，每格是「找一個…的人」。
// 現場去問人，找到就在格子填上他的名字；同一張卡上每個人只能用一次，逼大家多認識人。先連成一線的人宣告賓果。
import type { GameDef, PlayerRef, Text } from './types.ts';
import { shuffle } from './rng.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export const BINGO_PROMPTS: Text[] = [
  tt('出過國的人', 'Has been abroad'), tt('會彈樂器的人', 'Plays an instrument'), tt('今天喝了咖啡的人', 'Had coffee today'), tt('養過寵物的人', 'Has had a pet'),
  tt('會說三種語言的人', 'Speaks three languages'), tt('和你同月生日的人', 'Shares your birth month'), tt('喜歡吃辣的人', 'Loves spicy food'), tt('早上六點前起床的人', 'Gets up before 6 a.m.'),
  tt('會游泳的人', 'Can swim'), tt('最近讀完一本書的人', 'Recently finished a book'), tt('有兄弟姊妹的人', 'Has siblings'), tt('會做甜點的人', 'Can bake desserts'),
  tt('喜歡爬山的人', 'Loves hiking'), tt('戴眼鏡的人', 'Wears glasses'), tt('第一次來這裡的人', 'Is here for the first time'), tt('會騎機車的人', 'Rides a scooter'),
  tt('最喜歡夏天的人', 'Loves summer most'), tt('看過日出的人', 'Has watched a sunrise'), tt('會下棋的人', 'Plays chess or Go'), tt('喜歡唱歌的人', 'Loves singing'),
  tt('今天穿藍色衣服的人', 'Wearing blue today'), tt('慣用左手的人', 'Is left-handed'), tt('跑過路跑的人', 'Has run a race'), tt('會煮一道拿手菜的人', 'Has a signature dish'),
  tt('收集某種東西的人', 'Collects something'), tt('在別的縣市長大的人', 'Grew up in another city'), tt('喜歡看電影的人', 'Loves films'), tt('會畫畫的人', 'Can draw'),
  tt('當過志工的人', 'Has volunteered'), tt('種過植物的人', 'Has grown a plant'),
];

const SIZE = 4;
const LINES: number[][] = [
  ...Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => r * SIZE + c)),
  ...Array.from({ length: SIZE }, (_, c) => Array.from({ length: SIZE }, (_, r) => r * SIZE + c)),
  Array.from({ length: SIZE }, (_, i) => i * SIZE + i),
  Array.from({ length: SIZE }, (_, i) => i * SIZE + (SIZE - 1 - i)),
];

export interface BingoState {
  players: PlayerRef[];
  cards: Record<string, number[]>;
  marks: Record<string, (string | null)[]>;
  /** 宣告賓果的順序。 */
  bingos: { pid: string; at: number }[];
}

export type BingoAction = { type: 'mark'; cell: number; who: string } | { type: 'unmark'; cell: number };

export const lineCount = (marks: (string | null)[]) => LINES.filter((l) => l.every((i) => marks[i])).length;

export const bingo: GameDef<BingoState, BingoAction> = {
  id: 'bingo',
  name: tt('歡樂賓果', 'Happy Bingo'),
  desc: tt('找人賓果：每格是「找一個…的人」。到處去問，找到就填他的名字；同一張卡每人只能用一次。先連成一線就賓果！', 'People bingo: each square is “find someone who…”. Go ask around and fill in names; each person once per card. First line wins!'),
  minPlayers: 3,
  maxPlayers: 200,
  humansOnly: true,

  init(players, ctx) {
    const ps = players.filter((p) => !p.isBot);
    const cards: Record<string, number[]> = {};
    const marks: Record<string, (string | null)[]> = {};
    for (const p of ps) {
      cards[p.id] = shuffle(BINGO_PROMPTS.map((_, i) => i), ctx.rng).slice(0, SIZE * SIZE);
      marks[p.id] = Array(SIZE * SIZE).fill(null);
    }
    return { players: ps, cards, marks, bingos: [] };
  },

  act(s, pid, a, ctx) {
    const mine = s.marks[pid];
    if (!mine) return { ok: false, error: 'not_playing' };
    if (!Number.isInteger(a?.cell) || a.cell < 0 || a.cell >= SIZE * SIZE) return { ok: false, error: 'bad_choice' };
    const next = mine.slice();
    if (a.type === 'unmark') next[a.cell] = null;
    else if (a.type === 'mark') {
      if (a.who === pid || !s.players.some((p) => p.id === a.who)) return { ok: false, error: 'bad_choice' };
      if (mine.some((w, i) => w === a.who && i !== a.cell)) return { ok: false, error: 'already_used' };
      next[a.cell] = a.who;
    } else return { ok: false, error: 'bad_action' };
    const marks = { ...s.marks, [pid]: next };
    const bingos = lineCount(next) > 0 && !s.bingos.some((b) => b.pid === pid) ? [...s.bingos, { pid, at: ctx.now }] : s.bingos;
    return { ok: true, state: { ...s, marks, bingos } };
  },

  view(s, pid) {
    const playing = !!pid && !!s.cards[pid];
    return {
      size: SIZE,
      card: playing ? s.cards[pid!].map((k, i) => ({ text: BINGO_PROMPTS[k], who: s.marks[pid!][i] })) : null,
      lines: playing ? lineCount(s.marks[pid!]) : 0,
      bingos: s.bingos.map((b) => b.pid),
      progress: s.players.map((p) => ({ pid: p.id, marked: s.marks[p.id].filter(Boolean).length, lines: lineCount(s.marks[p.id]) })),
      candidates: s.players.map((p) => p.id).filter((id) => id !== pid),
    };
  },

  isOver: () => false,

  scores(s) {
    const out: Record<string, number> = {};
    for (const p of s.players) {
      const order = s.bingos.findIndex((b) => b.pid === p.id);
      out[p.id] = s.marks[p.id].filter(Boolean).length + lineCount(s.marks[p.id]) * 5 + (order >= 0 ? Math.max(0, 10 - order * 3) : 0);
    }
    return out;
  },

  onPlayerLeft: (s, pid) => ({ ...s, players: s.players.filter((p) => p.id !== pid) }),
};
