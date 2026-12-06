// 談心與雙人系列（第三波）：三種共用模板 + 原創題庫。
// shareGame：每題大家寫一句，公布時一起看（不計分）。
// pollGame：情境選擇，公布分布後討論（不計分）。
// dualGame：兩人同時回答「我會選／我猜你會選」，猜中得分。
import type { GameId, Text } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { addScore, cleanText, ids, isIndex, staged, type Block, type Label, type StagedState, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });
const WAIT = tt('等其他人作答…', 'Waiting for others…');

function rounds(options: Record<string, unknown>, def: number, min: number, max: number): number {
  const v = options.rounds;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), min), max) : Math.min(def, max);
}
const qSteps = (n: number): Step[] => Array.from({ length: n }, (_, i) => ({ kind: 'q', reveal: true, i }));
const progressI = (s: StagedState, st: Step) => ({ i: (st.i as number) + 1, n: s.steps.length });
const pickPack = <T,>(packs: Record<string, T[]>, o: Record<string, unknown>, def: string): T[] =>
  typeof o.pack === 'string' && Object.hasOwn(packs, o.pack) ? packs[o.pack] : packs[def];

function bars(s: StagedState, options: Label[], pid: string | null): Block {
  const got = s.inputs[s.step];
  return {
    t: 'bars',
    rows: options.map((label, i) => {
      const pids = Object.keys(got).filter((id) => got[id] === i);
      return { label, count: pids.length, pids, mine: pid !== null && got[pid] === i };
    }),
  };
}

/* ================= 模板：分享卡 ================= */

interface ShareSpec {
  id: GameId;
  name: Text;
  desc: Text;
  minPlayers: number;
  maxPlayers: number;
  packs: Record<string, Text[]>;
  defPack: string;
  defRounds: number;
  max?: number;
  placeholder?: Text;
  outro: Text;
}

export function shareGame(spec: ShareSpec) {
  const max = spec.max ?? 80;
  return staged<{ qs: Text[] }>({
    id: spec.id,
    ranked: false,
    name: spec.name,
    desc: spec.desc,
    minPlayers: spec.minPlayers,
    maxPlayers: spec.maxPlayers,
    bots: false,
    setup(_p, ctx, o) {
      const pool = pickPack(spec.packs, o, spec.defPack);
      const qs = shuffle(pool, ctx.rng).slice(0, rounds(o, spec.defRounds, 1, pool.length));
      return { steps: qSteps(qs.length), data: { qs } };
    },
    accept: (_s, _st, _p, v) => cleanText(v, max),
    viewInput: (s, st, pid) => ({
      prompt: s.data.qs[st.i],
      wait: WAIT,
      input: { kind: 'text', max, placeholder: spec.placeholder ?? tt('寫一句就好；不想答可以寫「跳過」', 'One line is enough; write “pass” to skip'), mine: pid ? s.inputs[s.step][pid] ?? null : null },
    }),
    viewReveal(s) {
      const got = s.inputs[s.step] as Record<string, string>;
      return [
        { t: 'story', lines: ids(s).filter((id) => got[id]).map((id) => ({ pid: id, text: got[id] })) },
        { t: 'note', text: tt('挑一則想多聽的，請他多說一點。', 'Pick one you’d like to hear more about and ask.') },
      ];
    },
    viewSummary: () => [{ t: 'note', text: spec.outro }],
    progress: progressI,
  });
}

/* ================= 模板：情境選擇 ================= */

export interface PollQ {
  q: Text;
  options: Text[];
  talk: Text;
}

interface PollSpec {
  id: GameId;
  name: Text;
  desc: Text;
  minPlayers: number;
  maxPlayers: number;
  packs: Record<string, PollQ[]>;
  defPack: string;
  defRounds: number;
  outro: Text;
}

export function pollGame(spec: PollSpec) {
  return staged<{ qs: PollQ[] }>({
    id: spec.id,
    ranked: false,
    name: spec.name,
    desc: spec.desc,
    minPlayers: spec.minPlayers,
    maxPlayers: spec.maxPlayers,
    bots: true,
    setup(_p, ctx, o) {
      const pool = pickPack(spec.packs, o, spec.defPack);
      const qs = shuffle(pool, ctx.rng).slice(0, rounds(o, spec.defRounds, 1, pool.length));
      return { steps: qSteps(qs.length), data: { qs } };
    },
    accept: (s, st, _p, v) => (isIndex(v, s.data.qs[st.i].options.length) ? v : undefined),
    viewInput: (s, st, pid) => ({ prompt: s.data.qs[st.i].q, wait: WAIT, input: { kind: 'choice', options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null } }),
    viewReveal: (s, st, pid) => [bars(s, s.data.qs[st.i].options, pid), { t: 'note', text: s.data.qs[st.i].talk }],
    viewSummary: () => [{ t: 'note', text: spec.outro }],
    progress: progressI,
    bot: (s, st, _b, ctx) => randInt(ctx.rng, 0, s.data.qs[st.i].options.length - 1),
  });
}

/* ================= 模板：雙人默契 ================= */

export interface DualQ {
  q: Text;
  options: Text[];
}

interface DualSpec {
  id: GameId;
  name: Text;
  desc: Text;
  qs: DualQ[];
  defRounds: number;
  outro: Text;
}

export function dualGame(spec: DualSpec) {
  return staged<{ qs: DualQ[] }>({
    id: spec.id,
    ranked: false,
    name: spec.name,
    desc: spec.desc,
    minPlayers: 2,
    maxPlayers: 2,
    bots: false,
    setup(_p, ctx, o) {
      const qs = shuffle(spec.qs, ctx.rng).slice(0, rounds(o, spec.defRounds, 3, spec.qs.length));
      return { steps: qSteps(qs.length), data: { qs } };
    },
    accept(s, st, _p, v) {
      const n = s.data.qs[st.i].options.length;
      return Array.isArray(v) && v.length === 2 && isIndex(v[0], n) && isIndex(v[1], n) ? [v[0], v[1]] : undefined;
    },
    onClose(s) {
      const got = s.inputs[s.step] as Record<string, [number, number]>;
      let scores = s.scores;
      for (const me of ids(s)) {
        const other = ids(s).find((id) => id !== me);
        if (other && got[me] && got[other] && got[me][1] === got[other][0]) scores = addScore(scores, me, 1);
      }
      return { ...s, scores };
    },
    viewInput: (s, st, pid) => ({
      prompt: s.data.qs[st.i].q,
      wait: WAIT,
      input: { kind: 'dual', a: tt('我會選', 'My pick'), b: tt('我猜對方會選', 'My guess for you'), options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null },
    }),
    viewReveal(s, st, pid) {
      const q = s.data.qs[st.i];
      const got = s.inputs[s.step] as Record<string, [number, number]>;
      const rows = ids(s).map((me) => {
        const other = ids(s).find((id) => id !== me);
        const m = got[me];
        const right = !!(m && other && got[other] && m[1] === got[other][0]);
        return {
          pids: [me],
          text: m ? tt(`自己選「${q.options[m[0]].zh}」，猜對方「${q.options[m[1]].zh}」`, `Picked “${q.options[m[0]].en}”, guessed “${q.options[m[1]].en}”`) : tt('沒有作答', 'No answer'),
          value: right ? tt('猜中 +1', 'Right +1') : tt('沒猜中', 'Missed'),
          good: right,
          mine: me === pid,
        };
      });
      return [{ t: 'rows', rows }, { t: 'note', text: rows.every((r) => r.good) ? tt('心有靈犀！', 'Perfectly in tune!') : tt('猜錯的地方，正好聊聊為什麼。', 'Where you missed, talk about why.') }];
    },
    viewSummary(s) {
      const total = ids(s).reduce((a, id) => a + (s.scores[id] ?? 0), 0);
      const of = s.steps.length * Math.max(1, s.players.length);
      return [{ t: 'answer', label: tt('你們互相猜中', 'You guessed each other'), value: tt(`${total} / ${of} 次`, `${total} of ${of}`) }, { t: 'note', text: spec.outro }];
    },
    progress: progressI,
  });
}

/* ================= 題庫 ================= */

export const HEART_CARDS: Record<'light' | 'deep', Text[]> = {
  light: [
    tt('最近一次笑到停不下來是什麼事？', 'When did you last laugh so hard you couldn’t stop?'),
    tt('如果明天放一天假，你會怎麼過？', 'If you had tomorrow off, how would you spend it?'),
    tt('你小時候最喜歡的卡通或玩具是？', 'Your favourite cartoon or toy as a kid?'),
    tt('最近讓你開心的一件小事？', 'A small thing that made you happy lately?'),
    tt('你的拿手菜，或最想學會的一道菜？', 'Your signature dish, or one you’d love to learn?'),
    tt('一個你很推薦別人去的地方？', 'A place you always recommend to people?'),
    tt('如果可以立刻學會一項技能，你選什麼？', 'If you could master one skill instantly, what would it be?'),
    tt('最近一首一直重播的歌？', 'A song you’ve had on repeat lately?'),
    tt('你最常被朋友說的一個特點？', 'Something friends often say about you?'),
    tt('最近一次做了讓自己驕傲的事？', 'Something you did recently that made you proud?'),
  ],
  deep: [
    tt('誰是對你影響很大的一個人？為什麼？', 'Who has shaped you the most, and why?'),
    tt('最近一段時間，你最感謝的是什麼？', 'What are you most grateful for these days?'),
    tt('有什麼事是你以前很怕、現在不怕了？', 'Something you used to fear but don’t anymore?'),
    tt('你覺得自己這一年最大的成長是？', 'Your biggest growth this past year?'),
    tt('什麼時候你會覺得「被理解了」？', 'When do you feel truly understood?'),
    tt('如果可以對十年前的自己說一句話，你會說什麼？', 'One sentence to yourself ten years ago?'),
    tt('最近有什麼事一直放在心上？（可以只說一點點）', 'Something on your mind lately? (Share as little as you like)'),
    tt('你希望別人記得你是一個怎樣的人？', 'How would you like people to remember you?'),
    tt('一個你很珍惜的回憶？', 'A memory you treasure?'),
    tt('你最近在學習放下什麼？', 'What are you learning to let go of?'),
  ],
};

export const TIME_MACHINE: Text[] = [
  tt('你還記得我們第一次見面的情景嗎？', 'Do you remember the first time we met?'),
  tt('對方做過最讓你感動的一件事？', 'The most touching thing the other has done for you?'),
  tt('我們一起去過最難忘的地方？', 'The most memorable place we’ve been together?'),
  tt('一起經歷過最好笑的糗事？', 'The funniest mishap we’ve shared?'),
  tt('哪一刻你覺得「就是這個人了」？', 'When did you know “this is the one”?'),
  tt('一起度過最難的一段時間，是什麼讓我們撐過去？', 'The hardest season we went through — what got us through?'),
  tt('你最喜歡我們的哪一個小習慣或暗號？', 'Your favourite little habit or inside joke of ours?'),
  tt('如果可以重來一天，你想回到哪一天？', 'If you could relive one day together, which one?'),
  tt('對方收過你送的禮物裡，你最滿意哪一個？', 'Which gift you gave the other are you proudest of?'),
  tt('最近一次覺得很幸福是什麼時候？', 'When did you last feel really happy together?'),
];

/** 愛的 36 個問題（原創改寫、分三階段，由淺入深）。 */
export const LOVE_36: Record<'s1' | 's2' | 's3', Text[]> = {
  s1: [
    tt('如果可以和任何人吃一頓飯，你會邀請誰？', 'If you could have dinner with anyone, who would it be?'),
    tt('什麼樣的一天，對你來說是「完美的一天」？', 'What would a “perfect day” look like for you?'),
    tt('你最近一次唱歌給自己聽是什麼時候？', 'When did you last sing to yourself?'),
    tt('有什麼事你一直想做，但還沒做？', 'Something you’ve long wanted to do but haven’t yet?'),
    tt('你最感謝自己人生中的哪一件事？', 'What in your life are you most thankful for?'),
    tt('如果能改變你長大的過程中一件事，你會改什麼？', 'If you could change one thing about how you grew up, what would it be?'),
  ],
  s2: [
    tt('你覺得友誼裡最重要的是什麼？', 'What matters most to you in a friendship?'),
    tt('你最珍貴的一段回憶是什麼？', 'What is your most treasured memory?'),
    tt('有什麼事是你覺得「人生一定要做一次」的？', 'What is something you think everyone should do once?'),
    tt('你和家人的關係，有什麼你很珍惜的地方？', 'What do you treasure about your relationship with your family?'),
    tt('你覺得愛和被愛，哪一個比較難？', 'Which is harder for you: loving or being loved?'),
    tt('說出你覺得我身上三個優點。', 'Name three strengths you see in me.'),
  ],
  s3: [
    tt('你最近一次在別人面前哭是什麼時候？（可以只說一點點）', 'When did you last cry in front of someone? (Share as little as you like)'),
    tt('說一件你很欣賞我、但還沒說出口的事。', 'Tell me something you admire about me that you haven’t said yet.'),
    tt('如果明天就要搬去很遠的地方，你最捨不得什麼？', 'If you moved far away tomorrow, what would you miss most?'),
    tt('你希望我們之間多一點什麼？', 'What would you like more of between us?'),
    tt('有什麼事，你希望我更了解你？', 'What do you wish I understood better about you?'),
    tt('看著對方四秒鐘，然後說出現在的感覺。', 'Look at each other for four seconds, then share how you feel.'),
  ],
};

export const NEW_YEAR: Text[] = [
  tt('用三個詞形容你的這一年。', 'Describe your year in three words.'),
  tt('這一年最想感謝的一個人？', 'One person you most want to thank this year?'),
  tt('明年最想完成的一件事？', 'The one thing you most want to do next year?'),
  tt('明年想養成的一個好習慣？', 'A good habit you want to build next year?'),
  tt('這一年學到最重要的一課？', 'The most important lesson of your year?'),
  tt('明年想去的一個地方？', 'A place you want to visit next year?'),
  tt('給明年的自己一句鼓勵。', 'A word of encouragement for yourself next year.'),
  tt('這一年最開心的一個瞬間？', 'Your happiest moment this year?'),
  tt('如果明年有一個主題詞，你會選什麼？', 'If next year had a theme word, what would it be?'),
  tt('明年想為身邊的人做的一件事？', 'Something you want to do for the people around you next year?'),
];

export const LIFE_CHOICES: PollQ[] = [
  { q: tt('你拿到一筆意外獎金，你會…', 'You get an unexpected bonus. You…'), options: [tt('存起來', 'Save it'), tt('帶家人去旅行', 'Take the family on a trip'), tt('學一項新技能', 'Learn a new skill'), tt('捐一部分出去', 'Give some of it away')], talk: tt('你的選擇背後，最重視的是什麼？', 'What value is behind your choice?') },
  { q: tt('有兩份工作：一份薪水高但很忙，一份薪水普通但準時下班。', 'Two jobs: one pays well but is busy, one pays less but you leave on time.'), options: [tt('高薪很忙', 'Higher pay, busy'), tt('普通但準時', 'Less pay, on time')], talk: tt('人生不同階段，答案會不會不一樣？', 'Would your answer change at a different stage of life?') },
  { q: tt('好朋友約你週末幫忙搬家，但你已經很累了。', 'A good friend asks for help moving this weekend, but you’re exhausted.'), options: [tt('還是去幫忙', 'Help anyway'), tt('誠實說需要休息', 'Honestly say I need rest'), tt('改去幫一半時間', 'Help for half the time')], talk: tt('照顧別人和照顧自己，你怎麼平衡？', 'How do you balance caring for others and for yourself?') },
  { q: tt('可以選一個超能力：', 'Pick one superpower:'), options: [tt('瞬間移動', 'Teleport'), tt('聽懂動物說話', 'Talk to animals'), tt('暫停時間', 'Pause time'), tt('讀懂別人的心', 'Read minds')], talk: tt('你會拿它做的第一件事是什麼？', 'What’s the first thing you’d do with it?') },
  { q: tt('如果可以搬到任何地方住一年：', 'You can live anywhere for a year:'), options: [tt('海邊小鎮', 'A seaside town'), tt('大城市', 'A big city'), tt('山上', 'The mountains'), tt('國外', 'Abroad')], talk: tt('那裡的哪一點最吸引你？', 'What draws you there?') },
  { q: tt('發現同事犯了一個小錯，但沒人注意到。', 'You notice a colleague’s small mistake that nobody else saw.'), options: [tt('私下提醒他', 'Tell them privately'), tt('幫他默默改好', 'Quietly fix it'), tt('先不管', 'Leave it')], talk: tt('如果換成你犯錯，你希望別人怎麼做？', 'If it were your mistake, what would you want others to do?') },
  { q: tt('退休後最想過的生活？', 'Your ideal life after retirement?'), options: [tt('到處旅行', 'Travel'), tt('含飴弄孫', 'Family time'), tt('當志工', 'Volunteer'), tt('繼續工作', 'Keep working')], talk: tt('現在可以先為它做的一件小事？', 'One small step you could take toward it now?') },
  { q: tt('一個週末只能選一件事：', 'You can only do one thing this weekend:'), options: [tt('在家耍廢', 'Stay home and rest'), tt('朋友聚會', 'See friends'), tt('戶外運動', 'Get outdoors'), tt('學新東西', 'Learn something new')], talk: tt('你是靠什麼「充電」的？', 'How do you recharge?') },
  { q: tt('有機會重新選大學科系，你會：', 'If you could choose your major again, you would:'), options: [tt('選一樣的', 'Choose the same'), tt('選完全不同的', 'Choose something totally different'), tt('不念大學，先去闖', 'Skip university and explore')], talk: tt('是什麼讓你這樣選？', 'What makes you choose that?') },
  { q: tt('朋友借錢，你會：', 'A friend asks to borrow money. You:'), options: [tt('借，不期待還', 'Lend it, expecting nothing back'), tt('借，但講好時間', 'Lend it with a timeline'), tt('不借，但用別的方式幫', 'Don’t lend, but help another way')], talk: tt('友情和金錢，你的界線在哪裡？', 'Where’s your line between friendship and money?') },
];

export const DAILY_LOVE: PollQ[] = [
  { q: tt('今天的挑戰：說出三件感謝對方的事', 'Today: name three things you’re thankful for in each other'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('具體一點的感謝，會讓對方更有感覺。', 'Specific thanks land better.') },
  { q: tt('今天的挑戰：放下手機一起散步 15 分鐘', 'Today: a 15-minute walk together, phones away'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('邊走邊聊今天最開心的事。', 'Talk about the best part of your day as you walk.') },
  { q: tt('今天的挑戰：為對方準備一個小驚喜（不用花錢）', 'Today: a small surprise for each other (no money needed)'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('一張小紙條、一杯熱茶都算。', 'A note or a cup of tea counts.') },
  { q: tt('今天的挑戰：一起煮一道菜', 'Today: cook a dish together'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('分工合作，不批評對方的刀工。', 'Split the jobs, no judging knife skills.') },
  { q: tt('今天的挑戰：說出對方最近一個讓你佩服的地方', 'Today: tell each other one thing you admired lately'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('被看見，是最好的鼓勵。', 'Being seen is the best encouragement.') },
  { q: tt('今天的挑戰：一起看一張以前的照片，聊當時', 'Today: look at an old photo together and reminisce'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('那時候的你們，會想對現在說什麼？', 'What would you back then say to you now?') },
  { q: tt('今天的挑戰：為對方按摩肩膀 5 分鐘', 'Today: a 5-minute shoulder rub for each other'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('問問對方力道剛好嗎。', 'Ask if the pressure is right.') },
  { q: tt('今天的挑戰：一起規劃下一次約會', 'Today: plan your next date together'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('一人出一個點子，再合在一起。', 'Each bring one idea, then combine them.') },
  { q: tt('今天的挑戰：說一句「謝謝你一直都在」', 'Today: say “thank you for always being there”'), options: [tt('現在就做', 'Do it now'), tt('今晚再做', 'Tonight'), tt('換一張', 'Skip this one')], talk: tt('簡單的話，常常最有力量。', 'Simple words often carry the most weight.') },
];

export const LOVE_CONNECT: DualQ[] = [
  { q: tt('哪一種方式最讓你感覺被愛？', 'What makes you feel most loved?'), options: [tt('一句肯定的話', 'Words of affirmation'), tt('專心陪伴', 'Quality time'), tt('幫忙做事', 'Acts of help'), tt('一個擁抱', 'A hug')] },
  { q: tt('心情不好的時候，你最需要？', 'When you’re down, you most need…'), options: [tt('有人聽我說', 'Someone to listen'), tt('給我一點空間', 'Some space'), tt('一起出去走走', 'Get out together'), tt('幫我想辦法', 'Help solving it')] },
  { q: tt('吵架之後，你比較希望？', 'After an argument, you’d rather…'), options: [tt('馬上講開', 'Talk it out now'), tt('冷靜一下再談', 'Cool off, then talk'), tt('先抱一下', 'Hug first'), tt('寫訊息說', 'Write it in a message')] },
  { q: tt('最理想的週末是？', 'Your ideal weekend?'), options: [tt('在家一起放空', 'Lazing at home together'), tt('出門走走', 'A day out'), tt('各自做喜歡的事', 'Doing our own things'), tt('和朋友聚會', 'Seeing friends')] },
  { q: tt('收到哪一種禮物最開心？', 'Which gift would make you happiest?'), options: [tt('親手做的', 'Something handmade'), tt('實用的', 'Something practical'), tt('一起去的體驗', 'An experience together'), tt('一封信', 'A letter')] },
  { q: tt('壓力大時，你最常怎麼紓壓？', 'How do you usually relieve stress?'), options: [tt('睡一覺', 'Sleep'), tt('運動', 'Exercise'), tt('吃好吃的', 'Good food'), tt('找人聊天', 'Talk to someone')] },
  { q: tt('你最在意對方哪一點？', 'What do you value most in a partner?'), options: [tt('誠實', 'Honesty'), tt('體貼', 'Thoughtfulness'), tt('幽默', 'Humour'), tt('可靠', 'Reliability')] },
  { q: tt('一起做什麼最有「我們」的感覺？', 'What together feels most like “us”?'), options: [tt('吃飯聊天', 'Talking over a meal'), tt('一起旅行', 'Travelling'), tt('一起完成一件事', 'Finishing a project'), tt('安靜地待在一起', 'Quiet time together')] },
];

export const OUR_FUTURE: DualQ[] = [
  { q: tt('十年後，你希望我們住在哪裡？', 'In ten years, where would you like us to live?'), options: [tt('城市', 'A city'), tt('郊區', 'The suburbs'), tt('鄉下', 'The countryside'), tt('國外', 'Abroad')] },
  { q: tt('理想的家，最重要的是？', 'In our ideal home, the most important thing is…'), options: [tt('大廚房', 'A big kitchen'), tt('有院子', 'A garden'), tt('離家人近', 'Near family'), tt('交通方便', 'Easy to get around')] },
  { q: tt('一年一次的旅行，你想去？', 'For our yearly trip, you’d pick…'), options: [tt('海島', 'An island'), tt('山林', 'Mountains'), tt('城市探索', 'A city'), tt('回老家', 'Visiting home')] },
  { q: tt('存錢最想優先存給？', 'Our savings should first go to…'), options: [tt('買房', 'A home'), tt('旅行', 'Travel'), tt('退休', 'Retirement'), tt('學習進修', 'Learning')] },
  { q: tt('家事怎麼分最好？', 'Best way to split chores?'), options: [tt('各自固定項目', 'Fixed jobs each'), tt('輪流', 'Take turns'), tt('一起做', 'Do them together'), tt('看誰有空', 'Whoever’s free')] },
  { q: tt('退休後最想一起做的事？', 'What do you most want to do together after retiring?'), options: [tt('環島或環遊世界', 'Travel the world'), tt('種菜養花', 'Gardening'), tt('當志工', 'Volunteering'), tt('開一間小店', 'Open a little shop')] },
  { q: tt('想一起培養的新習慣？', 'A new habit to build together?'), options: [tt('每週運動', 'Weekly exercise'), tt('每月約會', 'A monthly date'), tt('一起閱讀', 'Reading together'), tt('每天說謝謝', 'Saying thanks daily')] },
  { q: tt('一起完成的夢想清單第一項？', 'First item on our shared bucket list?'), options: [tt('看極光', 'See the northern lights'), tt('一起學一種樂器', 'Learn an instrument'), tt('跑一場馬拉松', 'Run a marathon'), tt('自己蓋一個小屋', 'Build a cabin')] },
];

export const HAPPY_PIECES: Text[] = [
  tt('家人', 'Family'), tt('好朋友', 'Good friends'), tt('健康', 'Health'), tt('美食', 'Good food'), tt('旅行', 'Travel'), tt('工作成就', 'Achievement at work'),
  tt('信仰', 'Faith'), tt('音樂', 'Music'), tt('大自然', 'Nature'), tt('學新東西', 'Learning'), tt('幫助別人', 'Helping others'), tt('一個人的安靜時光', 'Quiet time alone'),
];

/* ================= 遊戲 ================= */

export const heartCards = shareGame({
  id: 'heartCards',
  name: tt('真心話卡片', 'Heart-to-Heart Cards'),
  desc: tt('抽一張問題卡，每人寫一句真心話，再一起看、一起聊。有輕鬆和走心兩種卡。', 'Draw a question card, everyone writes an honest answer, then read and talk together. Light or deeper decks.'),
  minPlayers: 2,
  maxPlayers: 30,
  packs: HEART_CARDS,
  defPack: 'light',
  defRounds: 5,
  outro: tt('謝謝大家的真心話。今天記住了誰的哪一句？', 'Thanks for sharing. Whose answer will you remember today?'),
});

export const timeMachine = shareGame({
  id: 'timeMachine',
  name: tt('愛情時光機', 'Love Time Machine'),
  desc: tt('兩個人一起回到共同的回憶：第一次見面、最好笑的糗事、最難忘的地方。', 'Travel back through your shared memories: how you met, funniest mishaps, unforgettable places.'),
  minPlayers: 2,
  maxPlayers: 2,
  packs: { all: TIME_MACHINE },
  defPack: 'all',
  defRounds: 5,
  outro: tt('把今天聊到的其中一個回憶，找機會再去重溫一次吧。', 'Pick one memory from today and relive it soon.'),
});

export const love36 = shareGame({
  id: 'love36',
  name: tt('愛的36個問題', '36 Questions of Love'),
  desc: tt('原創改寫的深度對話題，分三階段由淺入深。兩人各自寫下回答，再一起看。', 'Original deep-conversation questions in three stages, light to deep. Each writes an answer, then read together.'),
  minPlayers: 2,
  maxPlayers: 2,
  packs: LOVE_36,
  defPack: 's1',
  defRounds: 6,
  max: 120,
  outro: tt('慢慢來，下次可以換下一個階段。', 'Take your time; try the next stage next time.'),
});

export const newYear = shareGame({
  id: 'newYear',
  name: tt('新年挑戰王', 'New Year Challenge'),
  desc: tt('回顧這一年、許下明年的願望。每人寫一句，大家一起為彼此加油。', 'Look back on the year and share hopes for the next. Everyone writes a line and cheers each other on.'),
  minPlayers: 1,
  maxPlayers: 200,
  packs: { all: NEW_YEAR },
  defPack: 'all',
  defRounds: 5,
  outro: tt('新年快樂！找一位夥伴，明年互相提醒今天的願望。', 'Happy New Year! Pair up and remind each other of today’s hopes next year.'),
});

export const lifeChoices = pollGame({
  id: 'lifeChoices',
  name: tt('人生選擇模擬器', 'Life Choices'),
  desc: tt('遇到人生情境你會怎麼選？看看大家的選擇分布，再聊聊背後的原因。沒有對錯。', 'What would you choose in life’s situations? See how everyone picked and talk about why. No right answers.'),
  minPlayers: 1,
  maxPlayers: 200,
  packs: { all: LIFE_CHOICES },
  defPack: 'all',
  defRounds: 5,
  outro: tt('每個選擇都有它的原因。今天哪一題讓你最意外？', 'Every choice has its reasons. Which one surprised you most?'),
});

export const dailyLove = pollGame({
  id: 'dailyLove',
  name: tt('每日愛的挑戰', 'Daily Love Challenge'),
  desc: tt('每天抽一張兩人互動小任務，一起決定現在做、晚上做，或換一張。', 'Draw a small daily task for two and decide together: now, tonight, or another card.'),
  minPlayers: 1,
  maxPlayers: 2,
  packs: { all: DAILY_LOVE },
  defPack: 'all',
  defRounds: 3,
  outro: tt('做完記得互相說聲謝謝。明天再來抽一張！', 'Say thanks when you’re done. Draw again tomorrow!'),
});

export const loveConnect = dualGame({
  id: 'loveConnect',
  name: tt('愛的連結測驗', 'Love Connection Quiz'),
  desc: tt('猜猜對方怎麼感受被愛、需要什麼。兩人同時作答，猜中得分，猜錯正好認識彼此。', 'Guess how your partner feels loved and what they need. Answer together; misses are a chance to learn.'),
  qs: LOVE_CONNECT,
  defRounds: 5,
  outro: tt('把今天學到的一件事，這週就用一次。', 'Use one thing you learned today this week.'),
});

export const ourFuture = dualGame({
  id: 'ourFuture',
  name: tt('我們的未來', 'Our Future Together'),
  desc: tt('住哪裡、存錢給什麼、退休想做什麼？兩人同時選，看看你們的未來藍圖有多一致。', 'Where to live, what to save for, life after retiring? Pick together and compare your plans.'),
  qs: OUR_FUTURE,
  defRounds: 5,
  outro: tt('不一樣的地方不是問題，是一起討論的起點。', 'Differences aren’t problems — they’re where planning starts.'),
});

export const happiness = staged<{ pick: number }>({
  id: 'happiness',
  ranked: false,
  name: tt('幸福拼圖', 'Puzzle of Happiness'),
  desc: tt('從 12 塊拼圖選出你最重要的 3 個幸福來源，看看大家的拼圖，再分享第一塊為什麼重要。', 'Choose your top 3 of 12 happiness pieces, compare everyone’s puzzle, then share why your first piece matters.'),
  minPlayers: 1,
  maxPlayers: 200,
  bots: false,
  setup: () => ({ steps: [{ kind: 'pick', reveal: true }, { kind: 'why', reveal: true }], data: { pick: 3 } }),
  accept(s, st, _p, v) {
    if (st.kind === 'why') return cleanText(v, 80);
    return Array.isArray(v) && v.length === s.data.pick && new Set(v).size === v.length && v.every((x) => isIndex(x, HAPPY_PIECES.length)) ? v : undefined;
  },
  viewInput(s, st, pid) {
    if (st.kind === 'pick') return { prompt: tt('選出對你最重要的 3 塊幸福拼圖（依順序）', 'Pick your 3 most important happiness pieces, in order'), wait: WAIT, input: { kind: 'rank', options: HAPPY_PIECES, pick: s.data.pick, mine: pid ? s.inputs[0][pid] ?? null : null } };
    const first = pid ? (s.inputs[0][pid] as number[] | undefined)?.[0] : undefined;
    return {
      prompt: first !== undefined ? tt(`為什麼「${HAPPY_PIECES[first].zh}」是你的第一塊？`, `Why is “${HAPPY_PIECES[first].en}” your first piece?`) : tt('你的第一塊拼圖，為什麼重要？', 'Why does your first piece matter?'),
      wait: WAIT,
      input: { kind: 'text', max: 80, placeholder: tt('一句話就好', 'One sentence is enough'), mine: pid ? s.inputs[1][pid] ?? null : null },
    };
  },
  viewReveal(s, st, pid) {
    if (st.kind === 'pick') {
      const got = s.inputs[0] as Record<string, number[]>;
      const rows = HAPPY_PIECES.map((label, i) => {
        const pids = Object.keys(got).filter((id) => got[id].includes(i));
        return { label, count: pids.length, pids, mine: pid !== null && !!got[pid]?.includes(i) };
      })
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count);
      return [{ t: 'bars', rows }, { t: 'note', text: tt('最多人選的那一塊，是這群人共同的幸福。', 'The most-picked piece is this group’s shared happiness.') }];
    }
    const got = s.inputs[1] as Record<string, string>;
    return [{ t: 'story', lines: ids(s).filter((id) => got[id]).map((id) => ({ pid: id, text: got[id] })) }];
  },
  viewSummary: () => [{ t: 'note', text: tt('這週為你的第一塊拼圖做一件小事吧。', 'Do one small thing for your first piece this week.') }],
});
