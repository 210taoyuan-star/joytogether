// 小小看圖王：給還不識字的小朋友（約 3–6 歲）。每個答案都是大圖，搭配語音朗讀。
// 答對拿一顆星星，答錯不扣分。主持人可以選題目類型。題庫只在伺服器。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { addScore, isIndex, scoreBlock, staged, type Label, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

import type { KidsCat } from './names.ts';
export { KIDS_CAT_NAMES, type KidsCat } from './names.ts';
export const KIDS_CATS: KidsCat[] = ['animals', 'colors', 'count', 'odd', 'life'];

export interface KidsQ {
  cat: KidsCat;
  q: Text;
  /** 題目附的大圖（例如要數的東西）。 */
  pic?: string;
  /** 選項：圖示加上一兩個字，方便大人一起念。 */
  options: Label[];
  answer: number;
}

type O = [string, string, string]; // 圖示、中文、英文
const opt = ([e, zh, en]: O): Label => (zh ? tt(`${e}\n${zh}`, `${e}\n${en}`) : e);
const k = (cat: KidsCat, qz: string, qe: string, options: O[], answer: number, pic?: string): KidsQ => {
  // 數數題：答案用同樣的圖排出來再加數字（例如 🐟🐟 2），小朋友可以對照圖片。
  const item = cat === 'count' && pic ? [...pic][0] : null;
  const asPic = (o: O): Label => (item && /^\d+$/.test(o[0]) && !o[1] ? `${item.repeat(Number(o[0]))}\n${o[0]}` : opt(o));
  return { cat, q: tt(qz, qe), options: options.map(asPic), answer, ...(pic ? { pic } : {}) };
};
const n = (x: number): O => [String(x), '', ''];
const e = (x: string): O => [x, '', ''];

const DOG: O = ['🐶', '小狗', 'Dog'];
const CAT: O = ['🐱', '小貓', 'Cat'];
const COW: O = ['🐮', '乳牛', 'Cow'];
const CHICK: O = ['🐔', '雞', 'Chicken'];
const PIG: O = ['🐷', '小豬', 'Pig'];
const SHEEP: O = ['🐑', '綿羊', 'Sheep'];
const DUCK: O = ['🦆', '鴨子', 'Duck'];
const FISH: O = ['🐟', '小魚', 'Fish'];
const ELEPHANT: O = ['🐘', '大象', 'Elephant'];
const LION: O = ['🦁', '獅子', 'Lion'];
const RABBIT: O = ['🐰', '兔子', 'Rabbit'];
const TURTLE: O = ['🐢', '烏龜', 'Turtle'];
const BIRD: O = ['🐦', '小鳥', 'Bird'];
const SNAIL: O = ['🐌', '蝸牛', 'Snail'];
const MOUSE: O = ['🐭', '老鼠', 'Mouse'];
const FROG: O = ['🐸', '青蛙', 'Frog'];
const MONKEY: O = ['🐵', '猴子', 'Monkey'];
const GIRAFFE: O = ['🦒', '長頸鹿', 'Giraffe'];
const PENGUIN: O = ['🐧', '企鵝', 'Penguin'];
const BEE: O = ['🐝', '蜜蜂', 'Bee'];

export const KIDS_QUESTIONS: KidsQ[] = [
  // 動物
  k('animals', '哪一個會「汪汪」叫？', 'Which one says "woof woof"?', [DOG, CAT, COW, CHICK], 0),
  k('animals', '哪一個會「喵喵」叫？', 'Which one says "meow"?', [PIG, CAT, SHEEP, DUCK], 1),
  k('animals', '哪一個會「哞～」？', 'Which one says "moo"?', [DUCK, DOG, COW, RABBIT], 2),
  k('animals', '哪一個會「呱呱」叫？', 'Which one says "quack quack"?', [DUCK, CAT, PIG, LION], 0),
  k('animals', '哪一個住在水裡？', 'Which one lives in the water?', [ELEPHANT, LION, RABBIT, FISH], 3),
  k('animals', '哪一個會飛？', 'Which one can fly?', [TURTLE, BIRD, SNAIL, COW], 1),
  k('animals', '哪一個最大？', 'Which one is the biggest?', [MOUSE, CHICK, ELEPHANT, RABBIT], 2),
  k('animals', '哪一個脖子最長？', 'Which one has the longest neck?', [GIRAFFE, PIG, DOG, FROG], 0),
  k('animals', '哪一個最愛吃香蕉？', 'Which one loves bananas?', [FISH, MONKEY, SHEEP, BEE], 1),
  k('animals', '哪一個會跳來跳去，還會「呱呱」叫？', 'Which one hops and says "ribbit"?', [FROG, TURTLE, ELEPHANT, BIRD], 0),
  k('animals', '哪一個住在很冷的冰上？', 'Which one lives on cold ice?', [LION, MONKEY, PENGUIN, PIG], 2),
  k('animals', '哪一個會做蜂蜜？', 'Which one makes honey?', [BEE, CAT, DUCK, MOUSE], 0),
  k('animals', '哪一個爬得最慢？', 'Which one is the slowest?', [RABBIT, SNAIL, DOG, BIRD], 1),
  // 顏色和形狀
  k('colors', '哪一個是紅色的？', 'Which one is red?', [['🍎', '蘋果', 'Apple'], ['🍌', '香蕉', 'Banana'], ['🥦', '花椰菜', 'Broccoli'], ['🍇', '葡萄', 'Grapes']], 0),
  k('colors', '哪一個是黃色的？', 'Which one is yellow?', [['🍓', '草莓', 'Strawberry'], ['🍆', '茄子', 'Eggplant'], ['🍌', '香蕉', 'Banana'], ['🥦', '花椰菜', 'Broccoli']], 2),
  k('colors', '哪一個是綠色的？', 'Which one is green?', [['🍊', '橘子', 'Orange'], ['🥦', '花椰菜', 'Broccoli'], ['🍓', '草莓', 'Strawberry'], ['🍞', '麵包', 'Bread']], 1),
  k('colors', '晴天的天空是什麼顏色？', 'What color is the sky on a sunny day?', [['🔵', '藍色', 'Blue'], ['🟢', '綠色', 'Green'], ['🔴', '紅色', 'Red'], ['🟣', '紫色', 'Purple']], 0),
  k('colors', '消防車是什麼顏色？', 'What color is a fire truck?', [['🟢', '綠色', 'Green'], ['🔴', '紅色', 'Red'], ['🔵', '藍色', 'Blue']], 1, '🚒'),
  k('colors', '葡萄是什麼顏色？', 'What color are these grapes?', [['🟡', '黃色', 'Yellow'], ['🟢', '綠色', 'Green'], ['🟣', '紫色', 'Purple']], 2, '🍇'),
  k('colors', '哪一個是圓形？', 'Which one is a circle?', [['🔺', '三角形', 'Triangle'], ['🟦', '正方形', 'Square'], ['⚪', '圓形', 'Circle'], ['⭐', '星星', 'Star']], 2),
  k('colors', '哪一個是三角形？', 'Which one is a triangle?', [['🔺', '三角形', 'Triangle'], ['⚪', '圓形', 'Circle'], ['🟦', '正方形', 'Square']], 0),
  k('colors', '哪一個是星星？', 'Which one is a star?', [['❤️', '愛心', 'Heart'], ['⭐', '星星', 'Star'], ['⚪', '圓形', 'Circle']], 1),
  k('colors', '哪一個是愛心？', 'Which one is a heart?', [['🟦', '正方形', 'Square'], ['🔺', '三角形', 'Triangle'], ['❤️', '愛心', 'Heart']], 2),
  k('colors', '香蕉是什麼形狀？', 'What shape is a banana?', [['🌙', '彎彎的', 'Curvy'], ['⚪', '圓圓的', 'Round'], ['🟦', '方方的', 'Square']], 0, '🍌'),
  // 數一數
  k('count', '數一數，有幾顆蘋果？', 'Count them. How many apples?', [n(2), n(3), n(4)], 1, '🍎🍎🍎'),
  k('count', '數一數，有幾隻小鴨？', 'Count them. How many ducks?', [n(1), n(2), n(3)], 1, '🦆🦆'),
  k('count', '數一數，有幾顆星星？', 'Count them. How many stars?', [n(4), n(5), n(6)], 1, '⭐⭐⭐⭐⭐'),
  k('count', '數一數，有幾個氣球？', 'Count them. How many balloons?', [n(4), n(5), n(3)], 0, '🎈🎈🎈🎈'),
  k('count', '數一數，有幾隻小魚？', 'Count them. How many fish?', [n(1), n(2), n(3)], 0, '🐟'),
  k('count', '數一數，有幾朵花？', 'Count them. How many flowers?', [n(5), n(6), n(7)], 1, '🌷🌷🌷🌷🌷🌷'),
  k('count', '數一數，有幾台車車？', 'Count them. How many cars?', [n(2), n(3), n(4)], 1, '🚗🚗🚗'),
  k('count', '數一數，有幾顆草莓？', 'Count them. How many strawberries?', [n(3), n(4), n(5)], 2, '🍓🍓🍓🍓🍓'),
  k('count', '哪一邊比較多？', 'Which side has more?', [['🍪🍪', '', ''], ['🍪🍪🍪🍪', '', '']], 1),
  k('count', '哪一邊比較少？', 'Which side has fewer?', [['🐥🐥🐥', '', ''], ['🐥', '', '']], 1),
  // 找不一樣
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🐶'), e('🐶'), e('🐱'), e('🐶')], 2),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🍎'), e('🍎'), e('🍎'), e('🍌')], 3),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('⭐'), e('🌙'), e('⭐'), e('⭐')], 1),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🚗'), e('🚗'), e('🚗'), e('🚲')], 3),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🌸'), e('🌸'), e('🌸'), e('🍀')], 3),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🔴'), e('🔵'), e('🔴'), e('🔴')], 1),
  k('odd', '哪一個不是動物？', 'Which one is NOT an animal?', [DOG, ['🚗', '車子', 'Car'], CAT, RABBIT], 1),
  k('odd', '哪一個不是水果？', 'Which one is NOT a fruit?', [['🍎', '蘋果', 'Apple'], ['🍌', '香蕉', 'Banana'], ['🧦', '襪子', 'Sock'], ['🍇', '葡萄', 'Grapes']], 2),
  k('odd', '哪一個不能吃？', 'Which one can’t you eat?', [['🍞', '麵包', 'Bread'], ['🧸', '熊熊', 'Teddy bear'], ['🍌', '香蕉', 'Banana'], ['🥕', '紅蘿蔔', 'Carrot']], 1),
  k('odd', '哪一個不會飛？', 'Which one can’t fly?', [BIRD, ['🦋', '蝴蝶', 'Butterfly'], ['✈️', '飛機', 'Airplane'], TURTLE], 3),
  // 生活好習慣
  k('life', '下雨天要帶什麼？', 'What do you take on a rainy day?', [['☂️', '雨傘', 'Umbrella'], ['🕶️', '太陽眼鏡', 'Sunglasses'], ['🏖️', '沙灘', 'Beach'], ['🎈', '氣球', 'Balloon']], 0),
  k('life', '睡覺前要做什麼？', 'What do you do before bed?', [['🍦', '吃冰淇淋', 'Eat ice cream'], ['🪥', '刷牙', 'Brush teeth'], ['⚽', '踢球', 'Play soccer']], 1),
  k('life', '吃飯前要先做什麼？', 'What do you do before eating?', [['🎮', '打電動', 'Play games'], ['🛝', '溜滑梯', 'Go down the slide'], ['🧼', '洗手', 'Wash hands']], 2),
  k('life', '過馬路要看什麼？', 'What do you look at to cross the street?', [['🚦', '紅綠燈', 'Traffic light'], ['🌙', '月亮', 'Moon'], ['🌈', '彩虹', 'Rainbow']], 0),
  k('life', '紅燈亮了要怎麼做？', 'What do you do at a red light?', [['🏃', '快跑', 'Run'], ['✋', '停下來', 'Stop'], ['💃', '跳舞', 'Dance']], 1, '🔴'),
  k('life', '天氣冷要穿什麼？', 'What do you wear when it’s cold?', [['🩳', '短褲', 'Shorts'], ['🧥', '外套', 'Coat'], ['🩴', '拖鞋', 'Flip-flops']], 1),
  k('life', '晚上天上有什麼？', 'What is in the sky at night?', [['☀️', '太陽', 'Sun'], ['🌙', '月亮', 'Moon'], ['🌈', '彩虹', 'Rainbow']], 1),
  k('life', '哪一個是交通工具？', 'Which one do you ride in?', [['🍎', '蘋果', 'Apple'], ['🌳', '大樹', 'Tree'], ['🚌', '公車', 'Bus'], CAT], 2),
  k('life', '生病了誰會幫我們看病？', 'Who helps us when we are sick?', [['🧑‍⚕️', '醫生', 'Doctor'], ['🧑‍🍳', '廚師', 'Chef'], ['🧑‍🌾', '農夫', 'Farmer']], 0),
  k('life', '哪一張是開心的臉？', 'Which face is happy?', [['😢', '難過', 'Sad'], ['😀', '開心', 'Happy'], ['😠', '生氣', 'Angry']], 1),
  k('life', '朋友幫了你，要說什麼？', 'A friend helped you. What do you say?', [['🙏', '謝謝', 'Thank you'], ['🙈', '不說話', 'Say nothing'], ['😝', '做鬼臉', 'Make a face']], 0),
  k('life', '玩具玩完要怎麼做？', 'What do you do after playing with toys?', [['🧺', '收好', 'Put them away'], ['🗑️', '丟掉', 'Throw them out'], ['🛏️', '放床上', 'Leave them on the bed']], 0),
  k('life', '哪一個是喝的？', 'Which one do you drink?', [['🥛', '牛奶', 'Milk'], ['🧱', '積木', 'Blocks'], ['👟', '鞋子', 'Shoe']], 0),
];


const PRAISE: Text[] = [
  tt('答對的小朋友拿到一顆星星 ⭐ 答錯沒關係，一起大聲說一次答案！', 'Right answers get a star ⭐ Wrong is okay. Say the answer out loud together!'),
  tt('好棒！給自己拍拍手 👏', 'Great job! Give yourself a clap 👏'),
  tt('大家都好認真，繼續加油 💪', 'Everyone is trying so hard. Keep going 💪'),
];

interface KidsData {
  qs: KidsQ[];
}

export const kidsPics = staged<KidsData>({
  id: 'kidsPics',
  name: tt('小小看圖王', 'Little Picture Quiz'),
  desc: tt('給還不識字的小朋友：每個答案都是大圖，會自動念題目。認識動物、顏色、形狀、數數和生活好習慣。答對拿星星，答錯不扣分。', 'For kids who can’t read yet: every answer is a big picture and questions are read aloud. Animals, colors, shapes, counting and good habits. Right answers earn stars; no penalties.'),
  minPlayers: 1,
  maxPlayers: 30,
  bots: true,
  setup(_p, ctx, o) {
    const cat = typeof o.category === 'string' && (KIDS_CATS as string[]).includes(o.category) ? (o.category as KidsCat) : null;
    const pool = cat ? KIDS_QUESTIONS.filter((q) => q.cat === cat) : KIDS_QUESTIONS;
    const v = o.rounds;
    const count = typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), 3), 15) : 8;
    // 選項順序每場打亂，答案位置不會固定。
    const qs = shuffle(pool, ctx.rng)
      .slice(0, count)
      .map((q) => {
        const order = shuffle(q.options.map((_, i) => i), ctx.rng);
        return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
      });
    const steps: Step[] = qs.map((_, i) => ({ kind: 'q', reveal: true, i }));
    return { steps, data: { qs } };
  },
  accept: (s, st, _p, v) => (isIndex(v, s.data.qs[st.i].options.length) ? v : undefined),
  onClose(s, st) {
    let scores = s.scores;
    for (const [pid, g] of Object.entries(s.inputs[s.step])) if (g === s.data.qs[st.i].answer) scores = addScore(scores, pid, 1);
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const q = s.data.qs[st.i];
    return {
      prompt: q.q,
      context: q.pic ? [{ t: 'note', text: q.pic }] : [],
      wait: tt('等大家選好…', 'Waiting for everyone…'),
      input: { kind: 'choice', options: q.options, mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    const got = s.inputs[s.step];
    const right = pid !== null && got[pid] === q.answer;
    return [
      { t: 'answer', label: tt('答案是', 'The answer is'), value: q.options[q.answer] },
      ...(pid !== null && got[pid] !== undefined ? [{ t: 'note' as const, text: right ? tt('你答對了！拿到一顆星星 ⭐', 'You got it! Here’s a star ⭐') : tt('沒關係，下一題再試試看 😊', 'That’s okay. Try the next one 😊') }] : []),
      { t: 'note', text: PRAISE[st.i % PRAISE.length] },
    ];
  },
  viewSummary: (s, pid) => [
    scoreBlock(s, pid),
    { t: 'note', text: tt('每答對一題拿一顆星星 ⭐ 每個人都很棒！', 'One star ⭐ for every right answer. Everyone did great!') },
  ],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.qs.length }),
  bot(s, st, _b, ctx) {
    const q = s.data.qs[st.i];
    return ctx.rng() < 0.6 ? q.answer : Math.floor(ctx.rng() * q.options.length);
  },
});
