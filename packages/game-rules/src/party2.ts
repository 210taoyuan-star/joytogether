// 派對互動系列（第三波）：誰是臥底、禁忌詞挑戰、比手畫腳、燙手山芋、價值拍賣會。
// 全部建在分段回合引擎上；秘密資訊（臥底詞、題目卡、燙手時間）只在 view 給該看的人。
import type { Text } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { addScore, cleanText, has, ids, isIndex, scoreBlock, staged, type Block, type StagedState, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });
const WAIT = tt('等其他人作答…', 'Waiting for others…');

function rounds(options: Record<string, unknown>, def: number, min: number, max: number): number {
  const v = options.rounds;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), min), max) : Math.min(def, max);
}
const nameIn = (s: StagedState, id: string) => s.players.find((p) => p.id === id)?.name ?? '';

/* ================= 誰是臥底 ================= */

export const UNDERCOVER_PAIRS: [Text, Text][] = [
  [tt('咖啡', 'Coffee'), tt('奶茶', 'Milk tea')],
  [tt('西瓜', 'Watermelon'), tt('哈密瓜', 'Melon')],
  [tt('貓', 'Cat'), tt('老虎', 'Tiger')],
  [tt('腳踏車', 'Bicycle'), tt('機車', 'Scooter')],
  [tt('枕頭', 'Pillow'), tt('棉被', 'Blanket')],
  [tt('海邊', 'Beach'), tt('游泳池', 'Swimming pool')],
  [tt('牙刷', 'Toothbrush'), tt('梳子', 'Comb')],
  [tt('餃子', 'Dumplings'), tt('包子', 'Steamed buns')],
  [tt('鋼琴', 'Piano'), tt('吉他', 'Guitar')],
  [tt('醫生', 'Doctor'), tt('護理師', 'Nurse')],
  [tt('雨傘', 'Umbrella'), tt('雨衣', 'Raincoat')],
  [tt('蛋糕', 'Cake'), tt('麵包', 'Bread')],
  [tt('電影院', 'Cinema'), tt('劇場', 'Theatre')],
  [tt('飛機', 'Airplane'), tt('直升機', 'Helicopter')],
  [tt('眼鏡', 'Glasses'), tt('太陽眼鏡', 'Sunglasses')],
  [tt('聖誕樹', 'Christmas tree'), tt('松樹', 'Pine tree')],
];

interface UcRound {
  pair: [Text, Text];
  under: string;
  /** true：臥底拿第一個詞（平民拿第二個）。 */
  flip: boolean;
}

const wordFor = (r: UcRound, pid: string): Text => ((pid === r.under) !== r.flip ? r.pair[1] : r.pair[0]);
const civWord = (r: UcRound) => (r.flip ? r.pair[1] : r.pair[0]);
const underWord = (r: UcRound) => (r.flip ? r.pair[0] : r.pair[1]);

function descStory(s: StagedState<{ rounds: UcRound[] }>, r: number): Block {
  const k = s.steps.findIndex((x) => x.kind === 'desc' && x.r === r);
  const got = s.inputs[k] as Record<string, string>;
  return { t: 'story', lines: ids(s).filter((id) => got[id]).map((id) => ({ pid: id, text: got[id] })) };
}

export const undercover = staged<{ rounds: UcRound[] }>({
  id: 'undercover',
  name: tt('誰是臥底', 'Undercover'),
  desc: tt('大家拿到同一個詞，只有一位臥底拿到相近的詞（他自己也不知道）。每人用一句話描述，再投票找出臥底。', 'Everyone gets the same word except one undercover with a similar word (who doesn’t know it). Describe in one line, then vote.'),
  minPlayers: 4,
  maxPlayers: 12,
  bots: false,
  setup(players, ctx, o) {
    const n = rounds(o, 3, 1, 6);
    const pairs = shuffle(UNDERCOVER_PAIRS, ctx.rng).slice(0, n);
    const rs = pairs.map((pair) => ({ pair, under: players[randInt(ctx.rng, 0, players.length - 1)].id, flip: ctx.rng() < 0.5 }));
    const steps: Step[] = rs.flatMap((_, r) => [
      { kind: 'desc', reveal: true, r },
      { kind: 'vote', reveal: true, r },
    ]);
    return { steps, data: { rounds: rs } };
  },
  skip: (s, st) => !has(s, s.data.rounds[st.r].under) || s.players.length < 3,
  accept(s, st, pid, v) {
    const r = s.data.rounds[st.r];
    if (st.kind === 'desc') {
      const c = cleanText(v, 20);
      if (!c) return undefined;
      const w = wordFor(r, pid);
      return c.includes(w.zh) || c.toLowerCase().includes(w.en.toLowerCase()) ? undefined : c;
    }
    return typeof v === 'string' && v !== pid && has(s, v) ? v : undefined;
  },
  onClose(s, st) {
    if (st.kind !== 'vote') return s;
    const r = s.data.rounds[st.r];
    const tally = new Map<string, number>();
    for (const v of Object.values(s.inputs[s.step])) tally.set(v as string, (tally.get(v as string) ?? 0) + 1);
    const top = Math.max(0, ...tally.values());
    const tops = [...tally].filter(([, n]) => n === top).map(([id]) => id);
    const caught = top > 0 && tops.length === 1 && tops[0] === r.under;
    let scores = s.scores;
    if (caught) for (const id of ids(s)) if (id !== r.under) scores = addScore(scores, id, 1);
    if (!caught) scores = addScore(scores, r.under, 2);
    return { ...s, scores, steps: s.steps.map((x) => (x === st ? { ...x, caught } : x)) };
  },
  viewInput(s, st, pid) {
    const r = s.data.rounds[st.r];
    const mine: Block[] = pid ? [{ t: 'chips', label: tt('你的詞（不要說出來）', 'Your word (keep it secret)'), items: [wordFor(r, pid)] }] : [];
    if (st.kind === 'desc') {
      return {
        title: tt(`第 ${st.r + 1} 回合`, `Round ${st.r + 1}`),
        prompt: tt('用一句話描述你的詞，不能直接說出它', 'Describe your word in one line without saying it'),
        context: mine,
        wait: WAIT,
        input: { kind: 'text', max: 20, placeholder: tt('例如：早上常常需要它', 'e.g. I need it in the morning'), mine: pid ? s.inputs[s.step][pid] ?? null : null },
      };
    }
    return {
      title: tt(`第 ${st.r + 1} 回合・投票`, `Round ${st.r + 1} · Vote`),
      prompt: tt('誰的描述最不一樣？投給你覺得是臥底的人', 'Whose description stands out? Vote for the undercover'),
      context: [...mine, descStory(s, st.r)],
      wait: WAIT,
      input: { kind: 'player', candidates: ids(s).filter((id) => id !== pid), mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st) {
    const r = s.data.rounds[st.r];
    if (st.kind === 'desc') return [descStory(s, st.r), { t: 'note', text: tt('看完描述，下一步投票找出臥底。', 'Next: vote for the undercover.') }];
    const tally = new Map<string, number>();
    for (const v of Object.values(s.inputs[s.step])) tally.set(v as string, (tally.get(v as string) ?? 0) + 1);
    return [
      { t: 'answer', label: tt('臥底是', 'The undercover was'), value: nameIn(s, r.under) },
      { t: 'chips', label: tt('大家的詞／臥底的詞', 'Everyone’s word / undercover word'), items: [civWord(r), underWord(r)] },
      { t: 'rows', rows: [...tally].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ pids: [id], text: '', value: tt(`${n} 票`, `${n} vote${n > 1 ? 's' : ''}`), good: id === r.under })) },
      { t: 'note', text: st.caught ? tt('抓到臥底！其他人各 +1。', 'Caught! Everyone else +1.') : tt('臥底成功躲過，臥底 +2。', 'The undercover escaped: +2.') },
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid)],
  progress: (s, st) => ({ i: (st.r as number) + 1, n: s.data.rounds.length }),
});

/* ================= 表演猜題模板：禁忌詞、比手畫腳 ================= */

export interface ActCard {
  word: Text;
  taboo?: Text[];
}

interface ActSpec {
  id: 'taboo' | 'charades';
  name: Text;
  desc: Text;
  cards: ActCard[];
  rule: Text;
}

function actOut(spec: ActSpec) {
  return staged<{ cards: ActCard[] }>({
    id: spec.id,
    name: spec.name,
    desc: spec.desc,
    minPlayers: 3,
    maxPlayers: 30,
    bots: false,
    setup(players, ctx, o) {
      const laps = rounds(o, 1, 1, 3);
      const order = Array.from({ length: laps }, () => shuffle(players.map((p) => p.id), ctx.rng)).flat().slice(0, 30);
      const cards = shuffle(spec.cards, ctx.rng);
      return { steps: order.map((pid, i) => ({ kind: 'turn', reveal: true, i, pid })), data: { cards: order.map((_, i) => cards[i % cards.length]) } };
    },
    expected: (_s, st) => [st.pid],
    skip: (s, st) => !has(s, st.pid),
    accept(s, st, pid, v) {
      const others = ids(s).filter((id) => id !== pid);
      if (!isIndex(v, others.length + 1)) return undefined;
      return v === others.length ? 'none' : others[v];
    },
    onClose(s, st) {
      const g = s.inputs[s.step][st.pid];
      if (typeof g !== 'string' || g === 'none') return s;
      return { ...s, scores: addScore(addScore(s.scores, g, 1), st.pid, 1) };
    },
    viewInput(s, st, pid) {
      const card = s.data.cards[st.i];
      if (pid === st.pid) {
        const others = ids(s).filter((id) => id !== pid);
        return {
          focus: st.pid,
          title: tt('輪到你表演！', 'Your turn to perform!'),
          prompt: card.word,
          context: [
            ...(card.taboo ? [{ t: 'chips', label: tt('不能說的詞', 'Forbidden words'), items: card.taboo } as Block] : []),
            { t: 'note', text: spec.rule },
          ],
          input: { kind: 'choice', options: [...others.map((id) => nameIn(s, id)), tt('沒人猜中／跳過', 'Nobody / skip')], mine: null },
        };
      }
      return { focus: st.pid, title: tt('{p} 正在表演', '{p} is performing'), prompt: tt('大聲說出你的答案！', 'Shout out your guess!'), wait: tt('猜中的人由表演者點選', 'The performer picks who got it') , input: null };
    },
    viewReveal(s, st) {
      const g = s.inputs[s.step][st.pid];
      return [
        { t: 'answer', label: tt('題目是', 'The word was'), value: s.data.cards[st.i].word },
        typeof g === 'string' && g !== 'none'
          ? { t: 'rows', rows: [{ pids: [g], text: tt('猜中了！', 'Got it!'), value: tt('猜中者和表演者各 +1', 'Guesser and performer +1 each'), good: true }] }
          : { t: 'note', text: tt('這題沒人猜中，下一位！', 'Nobody got it. Next!') },
      ];
    },
    viewSummary: (s, pid) => [scoreBlock(s, pid)],
    progress: (s, st) => ({ i: (st.i as number) + 1, n: s.steps.length }),
  });
}

const C = (zh: string, en: string, taboo?: [string, string][]): ActCard => ({ word: tt(zh, en), taboo: taboo?.map(([a, b]) => tt(a, b)) });

export const TABOO_CARDS: ActCard[] = [
  C('咖啡', 'Coffee', [['喝', 'drink'], ['早上', 'morning'], ['黑', 'black'], ['提神', 'awake']]),
  C('手機', 'Phone', [['打電話', 'call'], ['螢幕', 'screen'], ['滑', 'scroll'], ['訊息', 'message']]),
  C('彩虹', 'Rainbow', [['七', 'seven'], ['顏色', 'colours'], ['雨', 'rain'], ['天空', 'sky']]),
  C('生日', 'Birthday', [['蛋糕', 'cake'], ['蠟燭', 'candles'], ['快樂', 'happy'], ['歲', 'age']]),
  C('冰箱', 'Fridge', [['冷', 'cold'], ['廚房', 'kitchen'], ['食物', 'food'], ['冰', 'ice']]),
  C('游泳', 'Swimming', [['水', 'water'], ['池', 'pool'], ['海', 'sea'], ['泳衣', 'swimsuit']]),
  C('圖書館', 'Library', [['書', 'books'], ['借', 'borrow'], ['安靜', 'quiet'], ['讀', 'read']]),
  C('牙醫', 'Dentist', [['牙齒', 'teeth'], ['醫生', 'doctor'], ['蛀牙', 'cavity'], ['刷', 'brush']]),
  C('熊貓', 'Panda', [['黑白', 'black and white'], ['竹子', 'bamboo'], ['熊', 'bear'], ['動物園', 'zoo']]),
  C('雨傘', 'Umbrella', [['雨', 'rain'], ['打開', 'open'], ['濕', 'wet'], ['撐', 'hold']]),
  C('鬧鐘', 'Alarm clock', [['起床', 'wake'], ['時間', 'time'], ['響', 'ring'], ['早上', 'morning']]),
  C('火鍋', 'Hot pot', [['湯', 'soup'], ['煮', 'boil'], ['冬天', 'winter'], ['肉片', 'meat']]),
  C('飛機', 'Airplane', [['飛', 'fly'], ['機場', 'airport'], ['翅膀', 'wings'], ['旅行', 'travel']]),
  C('聖誕老人', 'Santa Claus', [['禮物', 'gifts'], ['紅', 'red'], ['鬍子', 'beard'], ['麋鹿', 'reindeer']]),
  C('眼鏡', 'Glasses', [['看', 'see'], ['眼睛', 'eyes'], ['近視', 'short-sighted'], ['鏡片', 'lens']]),
  C('籃球', 'Basketball', [['球', 'ball'], ['投', 'shoot'], ['籃框', 'hoop'], ['運動', 'sport']]),
  C('婚禮', 'Wedding', [['新娘', 'bride'], ['結婚', 'marry'], ['戒指', 'ring'], ['禮服', 'dress']]),
  C('鋼琴', 'Piano', [['彈', 'play'], ['黑白', 'black and white'], ['鍵', 'keys'], ['音樂', 'music']]),
  C('月亮', 'Moon', [['晚上', 'night'], ['圓', 'round'], ['中秋', 'mid-autumn'], ['星星', 'stars']]),
  C('雪人', 'Snowman', [['雪', 'snow'], ['冬天', 'winter'], ['紅蘿蔔', 'carrot'], ['堆', 'build']]),
];

export const CHARADES_CARDS: ActCard[] = [
  C('刷牙', 'Brushing teeth'), C('釣魚', 'Fishing'), C('打籃球', 'Playing basketball'), C('騎腳踏車', 'Riding a bike'),
  C('煮飯', 'Cooking'), C('游泳', 'Swimming'), C('拍照', 'Taking a photo'), C('彈吉他', 'Playing guitar'),
  C('洗衣服', 'Doing laundry'), C('爬山', 'Hiking'), C('打噴嚏', 'Sneezing'), C('跳舞', 'Dancing'),
  C('猴子', 'Monkey'), C('企鵝', 'Penguin'), C('大象', 'Elephant'), C('袋鼠', 'Kangaroo'),
  C('開車', 'Driving'), C('打電話', 'Making a phone call'), C('放風箏', 'Flying a kite'), C('吃麵', 'Eating noodles'),
  C('划船', 'Rowing a boat'), C('包禮物', 'Wrapping a gift'), C('撐傘', 'Holding an umbrella'), C('打太極', 'Doing tai chi'),
];

export const taboo = actOut({
  id: 'taboo',
  name: tt('禁忌詞挑戰', 'Forbidden Words'),
  desc: tt('輪流描述題目卡，但不能說出卡上的禁忌詞。大家大聲猜，表演者點選猜中的人。', 'Take turns describing a word without saying the forbidden words. Everyone shouts guesses; the describer taps who got it.'),
  cards: TABOO_CARDS,
  rule: tt('用說的描述，但不能說出題目和禁忌詞。', 'Describe it out loud without the word or the forbidden words.'),
});

export const charades = actOut({
  id: 'charades',
  name: tt('比手畫腳', 'Charades'),
  desc: tt('輪流看題目卡，只能用動作表演、不能說話。大家大聲猜，表演者點選猜中的人。', 'Take turns acting out a card without speaking. Everyone shouts guesses; the performer taps who got it.'),
  cards: CHARADES_CARDS,
  rule: tt('只能用動作，不能說話、不能發出聲音。', 'Actions only: no talking, no sounds.'),
});

/* ================= 燙手山芋 ================= */

export const POTATO_TOPICS: Text[] = [
  tt('說出一種水果', 'Name a fruit'), tt('說出一種動物', 'Name an animal'), tt('說出一個國家', 'Name a country'), tt('說出一種顏色', 'Name a colour'),
  tt('說出一種交通工具', 'Name a vehicle'), tt('說出一種運動', 'Name a sport'), tt('說出一道台灣小吃', 'Name a Taiwanese snack'), tt('說出一種樂器', 'Name an instrument'),
  tt('說出一個職業', 'Name a job'), tt('說出一種蔬菜', 'Name a vegetable'), tt('說出廚房裡的一樣東西', 'Name something in a kitchen'), tt('說出一種飲料', 'Name a drink'),
  tt('說出一個讚美別人的詞', 'Say a word that compliments someone'), tt('說出一種天氣', 'Name a kind of weather'), tt('說出一部卡通或電影', 'Name a cartoon or film'),
];

export const POTATO_FORFEITS: Text[] = [
  tt('用三個詞介紹自己', 'Introduce yourself in three words'), tt('學一種動物叫', 'Do an animal sound'), tt('稱讚左邊的人一句', 'Compliment the person on your left'),
  tt('分享今天一件開心的事', 'Share one happy thing from today'), tt('做一個最帥／最美的姿勢', 'Strike your best pose'), tt('唱一句你喜歡的歌', 'Sing one line of a song you like'),
];

interface PotatoData {
  order: string[];
  topics: Text[];
  holder: string[];
  fuseAt: (number | null)[];
  boomed: (string | null)[];
  forfeit: number[];
}
const PASSES = 40;

function nextHolder(s: StagedState<PotatoData>, cur: string): string {
  const live = s.data.order.filter((id) => has(s, id) || id === cur);
  const i = live.indexOf(cur);
  for (let k = 1; k <= live.length; k++) {
    const id = live[(i + k) % live.length];
    if (has(s, id) && id !== cur) return id;
  }
  return cur;
}

export const hotPotato = staged<PotatoData>({
  id: 'hotPotato',
  ranked: false,
  name: tt('燙手山芋', 'Hot Potato'),
  desc: tt('山芋在誰手上，誰就要說出一個符合主題的答案再傳出去。它多久會燙到沒人知道，傳太慢就會燙到你！', 'Whoever holds the potato names something on the topic, then passes it. Nobody knows when it gets too hot — pass too slowly and you get burned!'),
  minPlayers: 2,
  maxPlayers: 30,
  bots: true,
  setup(players, ctx, o) {
    const n = rounds(o, 3, 1, 5);
    const order = players.map((p) => p.id);
    const steps: Step[] = [];
    for (let r = 0; r < n; r++) {
      for (let k = 0; k < PASSES; k++) steps.push({ kind: 'pass', reveal: false, r, k });
      steps.push({ kind: 'boom', reveal: true, r });
    }
    return {
      steps,
      data: {
        order,
        topics: shuffle(POTATO_TOPICS, ctx.rng).slice(0, n),
        holder: Array.from({ length: n }, () => order[randInt(ctx.rng, 0, order.length - 1)]),
        fuseAt: Array(n).fill(null),
        boomed: Array(n).fill(null),
        forfeit: Array.from({ length: n }, () => randInt(ctx.rng, 0, POTATO_FORFEITS.length - 1)),
      },
    };
  },
  expected: (s, st) => (st.kind === 'pass' ? [s.data.holder[st.r]] : []),
  skip: (s, st) => st.kind === 'pass' && (s.data.boomed[st.r] !== null || s.players.length < 2),
  accept: (_s, st, _p, v) => (st.kind === 'pass' && v === 0 ? 0 : undefined),
  onClose(s, st, ctx) {
    if (st.kind !== 'pass') return s;
    const d = s.data;
    const r = st.r as number;
    const cur = d.holder[r];
    const fuseAt = d.fuseAt.slice();
    const boomed = d.boomed.slice();
    const holder = d.holder.slice();
    if (fuseAt[r] === null) fuseAt[r] = ctx.now + randInt(ctx.rng, 12_000, 40_000);
    if (ctx.now >= (fuseAt[r] as number) || st.k === PASSES - 1) boomed[r] = cur;
    else holder[r] = nextHolder(s, cur);
    return { ...s, data: { ...d, fuseAt, boomed, holder } };
  },
  viewInput(s, st, pid) {
    const r = st.r as number;
    const holder = s.data.holder[r];
    if (st.kind === 'boom') return { input: null };
    if (pid === holder) {
      return {
        focus: holder,
        title: s.data.topics[r],
        prompt: tt('🥔 在你手上！說出一個答案，馬上傳出去！', '🥔 You’ve got it! Say an answer and pass it fast!'),
        input: { kind: 'choice', options: [tt('說完了，傳出去 🥔', 'Said it — pass! 🥔')], mine: null },
      };
    }
    return { focus: holder, title: s.data.topics[r], prompt: tt('🥔 在 {p} 手上…', '🥔 {p} has the potato…'), wait: tt('等著接山芋，先想好答案！', 'Get your answer ready!'), input: null };
  },
  viewReveal(s, st) {
    const r = st.r as number;
    const who = s.data.boomed[r];
    return [
      { t: 'answer', label: tt('🔥 燙到了！', '🔥 Too hot!'), value: who ? nameIn(s, who) : '—' },
      { t: 'chips', label: tt('小任務', 'Mini forfeit'), items: [POTATO_FORFEITS[s.data.forfeit[r]]] },
    ];
  },
  viewSummary(s) {
    return [
      { t: 'rows', rows: s.data.topics.map((label, r) => ({ label, pids: s.data.boomed[r] ? [s.data.boomed[r] as string] : [], text: tt('🔥', '🔥') })) },
      { t: 'note', text: tt('被燙到的人，也是今天最有存在感的人！', 'Whoever got burned was the star of the show!') },
    ];
  },
  progress: (s, st) => ({ i: (st.r as number) + 1, n: s.data.topics.length }),
  bot: () => 0,
});

/* ================= 價值拍賣會 ================= */

export const AUCTION_DECKS: Record<'life' | 'love', Text[]> = {
  life: [
    tt('一輩子的好朋友', 'Lifelong friends'), tt('健康長壽', 'Long, healthy life'), tt('環遊世界', 'Travel the world'), tt('幸福的家庭', 'A happy family'),
    tt('有意義的工作', 'Meaningful work'), tt('財務自由', 'Financial freedom'), tt('內心的平安', 'Inner peace'), tt('被很多人尊敬', 'Respect from many'),
    tt('一項專精的才能', 'Mastery of a talent'), tt('幫助很多人', 'Helping many people'), tt('自由的時間', 'Free time'), tt('一個溫暖的家', 'A warm home'),
  ],
  love: [
    tt('彼此信任', 'Mutual trust'), tt('一起旅行', 'Travelling together'), tt('每天的擁抱', 'A hug every day'), tt('一起成長', 'Growing together'),
    tt('有話直說', 'Open communication'), tt('共同的信仰或價值觀', 'Shared faith or values'), tt('浪漫驚喜', 'Romantic surprises'), tt('經濟上的安全感', 'Financial security'),
    tt('各自的空間', 'Personal space'), tt('一起養育孩子或毛孩', 'Raising kids or pets together'), tt('家人的祝福', 'Family blessing'), tt('一起變老', 'Growing old together'),
  ],
};
export const AUCTION_BUDGET = 100;

interface AuctionData {
  items: Text[];
  spent: Record<string, number>;
  won: Record<string, number[]>;
  results: Record<number, { winners: string[]; price: number }>;
}

const left = (d: AuctionData, pid: string) => AUCTION_BUDGET - (d.spent[pid] ?? 0);

export const auction = staged<AuctionData>({
  id: 'auction',
  ranked: false,
  name: tt('價值拍賣會', 'Values Auction'),
  desc: tt('每人有 100 枚虛擬金幣，暗標競標人生（或愛情）裡的價值。出價最高的得標；最後聊聊你為什麼願意為它花最多。', 'Everyone has 100 virtual coins to bid secretly on life (or love) values. Highest bid wins; then talk about what you spent most on and why.'),
  minPlayers: 2,
  maxPlayers: 30,
  bots: true,
  setup(_p, ctx, o) {
    const deck = o.deck === 'love' ? AUCTION_DECKS.love : AUCTION_DECKS.life;
    const items = shuffle(deck, ctx.rng).slice(0, rounds(o, 6, 3, deck.length));
    return { steps: items.map((_, i) => ({ kind: 'bid', reveal: true, i })), data: { items, spent: {}, won: {}, results: {} } };
  },
  accept: (s, _st, pid, v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= left(s.data, pid) ? v : undefined),
  onClose(s, st) {
    const got = s.inputs[s.step] as Record<string, number>;
    const max = Math.max(0, ...Object.values(got));
    const winners = max > 0 ? Object.keys(got).filter((id) => got[id] === max) : [];
    const spent = { ...s.data.spent };
    const won = { ...s.data.won };
    for (const id of winners) {
      spent[id] = (spent[id] ?? 0) + max;
      won[id] = [...(won[id] ?? []), st.i];
    }
    return { ...s, data: { ...s.data, spent, won, results: { ...s.data.results, [st.i]: { winners, price: max } } } };
  },
  viewInput(s, st, pid) {
    return {
      title: tt('暗標出價：別人看不到你出多少', 'Sealed bid: nobody sees your bid'),
      prompt: s.data.items[st.i],
      context: pid ? [{ t: 'answer', label: tt('你剩下', 'You have'), value: tt(`${left(s.data, pid)} 金幣`, `${left(s.data, pid)} coins`) }] : [],
      wait: WAIT,
      input: { kind: 'number', min: 0, max: pid ? left(s.data, pid) : 0, unit: tt('金幣（0 = 不出價）', 'coins (0 = pass)'), mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st) {
    const res = s.data.results[st.i];
    const got = s.inputs[s.step] as Record<string, number>;
    return [
      res && res.winners.length
        ? { t: 'answer', label: tt('得標', 'Won by'), value: tt(`${res.winners.map((id) => nameIn(s, id)).join('、')}（${res.price} 金幣）`, `${res.winners.map((id) => nameIn(s, id)).join(', ')} (${res.price} coins)`) }
        : { t: 'answer', label: tt('流標', 'No sale'), value: tt('沒人出價', 'Nobody bid') },
      { t: 'rows', rows: Object.keys(got).sort((a, b) => got[b] - got[a]).map((id) => ({ pids: [id], text: '', value: tt(`${got[id]} 金幣`, `${got[id]} coins`), good: res?.winners.includes(id) })) },
      ...(res && res.winners.length > 1 ? [{ t: 'note', text: tt('同價平手：大家都得標，也都付錢。', 'A tie: all top bidders win and pay.') } as Block] : []),
    ];
  },
  viewSummary(s) {
    return [
      {
        t: 'rows',
        rows: ids(s).map((id) => ({
          pids: [id],
          text: (s.data.won[id] ?? []).length ? { zh: (s.data.won[id] ?? []).map((i) => s.data.items[i].zh).join('、'), en: (s.data.won[id] ?? []).map((i) => s.data.items[i].en).join(', ') } : tt('（沒有買）', '(nothing)'),
          value: tt(`剩 ${left(s.data, id)}`, `${left(s.data, id)} left`),
        })),
      },
      { t: 'note', text: tt('聊聊：你為哪一樣花最多？為什麼？', 'Talk: what did you spend the most on, and why?') },
    ];
  },
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.items.length }),
  bot: (s, _st, b, ctx) => randInt(ctx.rng, 0, Math.min(left(s.data, b), 40)),
});
