// 看圖說說看：給中風後或需要練習說話的大人，和家人一起慢慢練。用大人的口吻，不計排名、不限時間。
// 看圖說名稱、句子接龍：先自己試 → 需要時給提示（第一個字）→ 再需要就示範讓他跟著說。家人按按鈕確認。
// 這是在家陪伴練習，不能取代語言治療師或醫師的評估與建議。題庫只在伺服器。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { isIndex, staged, type Block, type Label, type Step } from './staged.ts';
import type { SpeakCat } from './names.ts';

export { SPEAK_CAT_NAMES, type SpeakCat } from './names.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

interface Word {
  pic: string;
  word: Text;
}
const w = (pic: string, zh: string, en: string): Word => ({ pic, word: tt(zh, en) });

/** 看圖說名稱：生活中常見的東西。 */
export const SPEAK_WORDS: Word[] = [
  w('🪥', '牙刷', 'toothbrush'), w('☕', '咖啡', 'coffee'), w('👓', '眼鏡', 'glasses'), w('🔑', '鑰匙', 'key'),
  w('📱', '手機', 'phone'), w('⌚', '手錶', 'watch'), w('☂️', '雨傘', 'umbrella'), w('👟', '鞋子', 'shoes'),
  w('🛏️', '床', 'bed'), w('🪑', '椅子', 'chair'), w('📺', '電視', 'TV'), w('🍚', '白飯', 'rice'),
  w('🍎', '蘋果', 'apple'), w('🍌', '香蕉', 'banana'), w('🥚', '雞蛋', 'egg'), w('🐶', '狗', 'dog'),
  w('🐱', '貓', 'cat'), w('🚗', '汽車', 'car'), w('🚌', '公車', 'bus'), w('🏠', '房子', 'house'),
  w('🌳', '樹', 'tree'), w('🌸', '花', 'flower'), w('📖', '書', 'book'), w('🍵', '茶', 'tea'),
  w('🥢', '筷子', 'chopsticks'), w('🥄', '湯匙', 'spoon'), w('🧦', '襪子', 'socks'), w('🕰️', '時鐘', 'clock'),
];

interface Sentence {
  pic: string;
  prompt: Text;
  word: Text;
}
const sn = (pic: string, pz: string, pe: string, wz: string, we: string): Sentence => ({ pic, prompt: tt(pz, pe), word: tt(wz, we) });

/** 句子接龍：生活常用句和順口的句子，補上最後一個詞。 */
export const SPEAK_SENTENCES: Sentence[] = [
  sn('💧', '口渴了，我想喝一杯＿＿。', 'I’m thirsty. I’d like a glass of ＿＿.', '水', 'water'),
  sn('🪥', '早上起床，先去刷＿＿。', 'When I get up, I brush my ＿＿.', '牙', 'teeth'),
  sn('☂️', '下雨了，出門要帶＿＿。', 'It’s raining, so I take an ＿＿.', '雨傘', 'umbrella'),
  sn('💡', '天黑了，請幫我開＿＿。', 'It’s dark. Please turn on the ＿＿.', '燈', 'light'),
  sn('🛏️', '晚上累了，我想去＿＿。', 'I’m tired tonight. I want to go to ＿＿.', '睡覺', 'bed'),
  sn('🤝', '謝謝你的＿＿。', 'Thank you for your ＿＿.', '幫忙', 'help'),
  sn('4️⃣', '一、二、三、＿＿。', 'One, two, three, ＿＿.', '四', 'four'),
  sn('📅', '星期一、星期二、星期＿＿。', 'Monday, Tuesday, ＿＿.', '三', 'Wednesday'),
  sn('☀️', '早安，今天天氣很＿＿。', 'Good morning. The weather is ＿＿ today.', '好', 'nice'),
  sn('🧥', '天氣好冷，要穿＿＿。', 'It’s cold. Put on a ＿＿.', '外套', 'coat'),
  sn('👓', '看不清楚，要戴＿＿。', 'I can’t see well. I need my ＿＿.', '眼鏡', 'glasses'),
  sn('🚦', '紅燈停，綠燈＿＿。', 'Red means stop, green means ＿＿.', '行', 'go'),
  sn('🍚', '肚子餓了，該吃＿＿了。', 'I’m hungry. It’s time to ＿＿.', '飯', 'eat'),
  sn('🙏', '你好嗎？我很＿＿。', 'How are you? I’m ＿＿.', '好', 'fine'),
  sn('🌙', '早安、午安、晚＿＿。', 'Good morning, good afternoon, good ＿＿.', '安', 'night'),
];

interface Category {
  pic: string;
  prompt: Text;
  examples: Text;
}
const ct = (pic: string, pz: string, pe: string, ez: string, ee: string): Category => ({ pic, prompt: tt(pz, pe), examples: tt(ez, ee) });

/** 說出同類：一次說出三個。 */
export const SPEAK_CATEGORIES: Category[] = [
  ct('🍎', '說出三種水果', 'Name three fruits', '蘋果、香蕉、橘子', 'apple, banana, orange'),
  ct('🐶', '說出三種動物', 'Name three animals', '狗、貓、牛', 'dog, cat, cow'),
  ct('🎨', '說出三種顏色', 'Name three colors', '紅色、藍色、綠色', 'red, blue, green'),
  ct('🚗', '說出三種交通工具', 'Name three ways to travel', '汽車、公車、火車', 'car, bus, train'),
  ct('🍳', '說出三種早餐', 'Name three breakfast foods', '稀飯、饅頭、蛋餅', 'eggs, toast, oatmeal'),
  ct('🥄', '說出三樣廚房裡的東西', 'Name three things in a kitchen', '碗、湯匙、鍋子', 'bowl, spoon, pot'),
  ct('👕', '說出三種衣服', 'Name three kinds of clothes', '襯衫、褲子、外套', 'shirt, pants, coat'),
  ct('👪', '說出三位家人的稱呼', 'Name three family members', '爸爸、媽媽、兒子', 'mom, dad, son'),
  ct('🥦', '說出三種蔬菜', 'Name three vegetables', '高麗菜、紅蘿蔔、花椰菜', 'cabbage, carrot, broccoli'),
  ct('✋', '說出三個身體部位', 'Name three body parts', '手、腳、眼睛', 'hand, foot, eye'),
];

interface YesNo {
  pic: string;
  q: Text;
  yes: boolean;
}
const yn = (pic: string, qz: string, qe: string, yes: boolean): YesNo => ({ pic, q: tt(qz, qe), yes });

/** 是非題：聽懂再回答。 */
export const SPEAK_YESNO: YesNo[] = [
  yn('🧊', '冰塊是冷的嗎？', 'Is ice cold?', true),
  yn('🍌', '香蕉是藍色的嗎？', 'Is a banana blue?', false),
  yn('🐶', '狗會叫嗎？', 'Do dogs bark?', true),
  yn('🐟', '魚會飛嗎？', 'Can fish fly?', false),
  yn('🌙', '晚上看得到太陽嗎？', 'Can you see the sun at night?', false),
  yn('📅', '一年有十二個月嗎？', 'Are there twelve months in a year?', true),
  yn('☂️', '雨傘可以擋雨嗎？', 'Does an umbrella keep off the rain?', true),
  yn('🪨', '石頭可以吃嗎？', 'Can you eat a rock?', false),
  yn('🔥', '火是燙的嗎？', 'Is fire hot?', true),
  yn('🥛', '牛奶是白色的嗎？', 'Is milk white?', true),
  yn('🚗', '汽車有四個輪子嗎？', 'Does a car have four wheels?', true),
  yn('❄️', '冬天比夏天熱嗎？', 'Is winter hotter than summer?', false),
];

export const SPEAK_CATS: SpeakCat[] = ['name', 'sentence', 'category', 'yesno', 'listen'];

/* ---------- 每一題 ---------- */

type Item =
  | { cat: 'name'; pic: string; word: Text }
  | { cat: 'sentence'; pic: string; prompt: Text; word: Text }
  | { cat: 'category'; pic: string; prompt: Text; examples: Text }
  | { cat: 'yesno'; pic: string; q: Text; yes: boolean }
  | { cat: 'listen'; word: Text; options: string[]; answer: number };

/** 每一題的結果：自己說出、看提示後說出、跟著示範說、先跳過。 */
type Result = 'self' | 'hint' | 'model' | 'skip';

interface SpeakData {
  items: Item[];
  results: Record<number, Result>;
  right: number;
  asked: number;
}

const cueOf = (word: Text): Text => tt(`第一個字是「${[...word.zh][0]}」`, `It starts with "${word.en[0]}"`);

const DISCLAIMER = tt(
  '這是在家陪伴練習，不能取代語言治療師或醫師的評估與建議。可以請治療師幫忙挑選適合的練習類型。',
  'This is home practice. It does not replace assessment or advice from a speech therapist or doctor. Ask a therapist which practice types suit you best.',
);

const opts = (a: [string, string], b: [string, string], c?: [string, string]): Label[] => [tt(...a), tt(...b), ...(c ? [tt(...c)] : [])];

export const speakPics = staged<SpeakData>({
  id: 'speakPics',
  ranked: false,
  name: tt('看圖說說看', 'Picture Talk'),
  desc: tt('和家人一起慢慢練說話：看圖說名稱、句子接龍、說出同類、是非題、聽指令。需要時給提示或示範，家人按按鈕確認。不計排名、不限時間。', 'Practice speaking with family at your own pace: name pictures, finish sentences, name things in a group, yes/no questions and listening. Hints and spoken examples when needed. No ranking, no time pressure.'),
  minPlayers: 1,
  maxPlayers: 4,
  bots: false,
  setup(_p, ctx, o) {
    const cat = typeof o.category === 'string' && (SPEAK_CATS as string[]).includes(o.category) ? (o.category as SpeakCat) : null;
    const v = o.rounds;
    const count = typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), 3), 20) : 10;
    const listenItems = (n: number): Item[] =>
      Array.from({ length: n }, () => {
        const four = shuffle(SPEAK_WORDS, ctx.rng).slice(0, 4);
        return { cat: 'listen' as const, word: four[0].word, options: shuffle(four.map((x) => x.pic), ctx.rng), answer: -1, _pic: four[0].pic };
      }).map((x) => ({ cat: x.cat, word: x.word, options: x.options, answer: x.options.indexOf(x._pic) }));
    const pools: Record<SpeakCat, () => Item[]> = {
      name: () => SPEAK_WORDS.map((x) => ({ cat: 'name' as const, ...x })),
      sentence: () => SPEAK_SENTENCES.map((x) => ({ cat: 'sentence' as const, ...x })),
      category: () => SPEAK_CATEGORIES.map((x) => ({ cat: 'category' as const, ...x })),
      yesno: () => SPEAK_YESNO.map((x) => ({ cat: 'yesno' as const, ...x })),
      listen: () => listenItems(count),
    };
    const items = cat ? shuffle(pools[cat](), ctx.rng).slice(0, count) : shuffle(SPEAK_CATS.flatMap((c) => shuffle(pools[c](), ctx.rng).slice(0, Math.ceil(count / 2))), ctx.rng).slice(0, count);
    const steps: Step[] = items.flatMap((it, i): Step[] => {
      if (it.cat === 'yesno' || it.cat === 'listen') return [{ kind: 'pick', reveal: true, i }];
      if (it.cat === 'category') return [{ kind: 'try', reveal: false, i }, { kind: 'hint', reveal: false, i }];
      return [{ kind: 'try', reveal: false, i }, { kind: 'hint', reveal: false, i }, { kind: 'model', reveal: false, i }];
    });
    return { steps, data: { items, results: {}, right: 0, asked: 0 } };
  },
  skip(s, st) {
    // 已經說出來（或跳過）的題目，後面的提示和示範就不用了。
    if (st.kind === 'hint' || st.kind === 'model') return s.data.results[st.i] !== undefined;
    return false;
  },
  accept(s, st, _pid, v) {
    const it = s.data.items[st.i];
    if (st.kind === 'pick') return isIndex(v, it.cat === 'listen' ? it.options.length : 2) ? v : undefined;
    if (st.kind === 'try') return isIndex(v, it.cat === 'category' ? 3 : 2) ? v : undefined;
    return isIndex(v, 2) ? v : undefined;
  },
  onClose(s, st) {
    const it = s.data.items[st.i];
    const vals = Object.values(s.inputs[s.step]) as number[];
    const d = { ...s.data, results: { ...s.data.results } };
    if (st.kind === 'pick') {
      const want = it.cat === 'listen' ? it.answer : it.cat === 'yesno' ? (it.yes ? 0 : 1) : -1;
      d.asked += vals.length;
      d.right += vals.filter((x) => x === want).length;
      return { ...s, data: d };
    }
    if (vals.length === 0) {
      if (st.kind !== 'try') d.results[st.i] = 'skip';
      return { ...s, data: d };
    }
    const best = Math.min(...vals);
    if (st.kind === 'try') {
      // 同類題：0 = 說出三個以上、1 = 說出一兩個，都算自己說出；2 = 要提示。
      const done = it.cat === 'category' ? best <= 1 : best === 0;
      if (done) d.results[st.i] = 'self';
    } else if (st.kind === 'hint') {
      if (best === 0) d.results[st.i] = 'hint';
      else if (it.cat === 'category') d.results[st.i] = 'skip';
    } else if (st.kind === 'model') {
      d.results[st.i] = best === 0 ? 'model' : 'skip';
    }
    return { ...s, data: d };
  },
  viewInput(s, st, pid) {
    const it = s.data.items[st.i];
    const mine = pid ? s.inputs[s.step][pid] ?? null : null;
    const pic = (p: string): Block => ({ t: 'note', text: p });
    if (it.cat === 'yesno') {
      return {
        title: tt('聽聽看，是還是不是？', 'Listen: yes or no?'),
        prompt: it.q,
        context: [pic(it.pic)],
        input: { kind: 'choice', options: opts(['👍\n是', '👍\nYes'], ['👎\n不是', '👎\nNo']), mine },
      };
    }
    if (it.cat === 'listen') {
      const say = tt(`請點「${it.word.zh}」`, `Tap the ${it.word.en}`);
      return {
        title: tt('👂 仔細聽，點出聽到的東西', '👂 Listen, then tap what you hear'),
        prompt: null,
        context: [{ t: 'speak', text: say }],
        input: { kind: 'choice', options: it.options, mine },
      };
    }
    if (it.cat === 'category') {
      if (st.kind === 'try') {
        return {
          title: tt('慢慢說，說幾個都好', 'Take your time. Any number is fine.'),
          prompt: it.prompt,
          context: [pic(it.pic), { t: 'speak', text: '' }],
          input: { kind: 'choice', options: opts(['✅\n說出三個以上', '✅\nThree or more'], ['🙂\n說出一兩個', '🙂\nOne or two'], ['💡\n給我提示', '💡\nGive me a hint']), mine },
        };
      }
      return {
        title: tt('💡 提示：可以這樣說', '💡 Hint: you could say'),
        prompt: it.examples,
        context: [pic(it.pic), { t: 'speak', text: tt(`例如：${it.examples.zh}`, `For example: ${it.examples.en}`) }],
        input: { kind: 'choice', options: opts(['✅\n跟著說出來了', '✅\nSaid them'], ['⏭️\n下一題', '⏭️\nNext']), mine },
      };
    }
    // 看圖說名稱、句子接龍
    const ask: Label = it.cat === 'name' ? tt('這是什麼？', 'What is this?') : it.prompt;
    if (st.kind === 'try') {
      return {
        title: tt('看圖說說看，慢慢來', 'Say it at your own pace'),
        prompt: ask,
        context: [pic(it.pic), { t: 'speak', text: '' }],
        input: { kind: 'choice', options: opts(['✅\n說出來了', '✅\nSaid it'], ['💡\n給我提示', '💡\nGive me a hint']), mine },
      };
    }
    if (st.kind === 'hint') {
      const cue = cueOf(it.word);
      return {
        title: tt('💡 提示', '💡 Hint'),
        prompt: ask,
        context: [pic(it.pic), { t: 'note', text: cue }, { t: 'speak', text: cue }],
        input: { kind: 'choice', options: opts(['✅\n說出來了', '✅\nSaid it'], ['🔊\n念給我聽', '🔊\nSay it for me']), mine },
      };
    }
    return {
      title: tt('🔊 跟著說一次', '🔊 Say it after me'),
      prompt: it.word,
      context: [pic(it.pic), { t: 'speak', text: it.word }],
      input: { kind: 'choice', options: opts(['✅\n跟著說了', '✅\nSaid it'], ['⏭️\n下一題', '⏭️\nNext']), mine },
    };
  },
  viewReveal(s, st) {
    const it = s.data.items[st.i];
    if (it.cat === 'listen') {
      return [{ t: 'answer', label: tt('剛才念的是', 'You heard'), value: tt(`${it.options[it.answer]}\n${it.word.zh}`, `${it.options[it.answer]}\n${it.word.en}`) }, { t: 'note', text: tt('很好，我們繼續。', 'Well done. Let’s keep going.') }];
    }
    if (it.cat === 'yesno') {
      return [{ t: 'answer', label: it.q, value: it.yes ? tt('👍 是', '👍 Yes') : tt('👎 不是', '👎 No') }, { t: 'note', text: tt('很好，我們繼續。', 'Well done. Let’s keep going.') }];
    }
    return [];
  },
  viewSummary(s) {
    const r = Object.values(s.data.results);
    const c = (k: Result) => r.filter((x) => x === k).length;
    const rows: Block = {
      t: 'rows',
      rows: [
        { text: tt('✅ 自己說出來', '✅ Said it on my own'), value: String(c('self')) },
        { text: tt('💡 看提示後說出來', '💡 Said it with a hint'), value: String(c('hint')) },
        { text: tt('🔊 跟著示範說', '🔊 Said it after the example'), value: String(c('model')) },
        { text: tt('⏭️ 先跳過', '⏭️ Skipped for now'), value: String(c('skip')) },
        ...(s.data.asked ? [{ text: tt('👂 聽懂的題目', '👂 Understood correctly'), value: `${s.data.right} / ${s.data.asked}` }] : []),
      ],
    };
    return [
      { t: 'note', text: tt('今天辛苦了！每一次開口都是進步。', 'Great work today! Every word you say is progress.') },
      rows,
      { t: 'note', text: tt('可以記下今天的結果，下次比比看。說不出來的詞，下次再練就好。', 'Note today’s results and compare next time. Words that didn’t come out today can wait for next time.') },
      { t: 'note', text: DISCLAIMER },
    ];
  },
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.items.length }),
});
