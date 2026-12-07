// 第四波：笑話擂台、聽見你的心。都建在分段回合引擎上，題庫只在伺服器。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { addScore, cleanText, has, ids, isIndex, scoreBlock, staged, type Block, type Label, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });
const WAIT = tt('等其他人作答…', 'Waiting for others…');

function rounds(options: Record<string, unknown>, def: number, min: number, max: number): number {
  const v = options.rounds;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), min), max) : Math.min(def, max);
}

/* ================= 笑話題庫（正面、老少咸宜；中英文各自是道地的笑話，不是直譯） ================= */

export interface Joke {
  q: Text;
  a: Text;
}

const j = (qz: string, az: string, qe: string, ae: string): Joke => ({ q: { zh: qz, en: qe }, a: { zh: az, en: ae } });

export const JOKES: Joke[] = [
  j('什麼布剪不斷？', '瀑布。', 'Why did the math book look sad?', 'It had too many problems.'),
  j('什麼東西越洗越髒？', '水。', 'What do you call a sleeping dinosaur?', 'A dino-snore.'),
  j('什麼門永遠關不上？', '球門。', 'What has keys but can’t open a single door?', 'A piano.'),
  j('一年中哪一個月有 28 天？', '每個月都有。', 'Why don’t eggs tell jokes?', 'They’d crack each other up.'),
  j('冰塊最想做什麼？', '退伍，因為它當「冰」當太久了。', 'What did the ocean say to the beach?', 'Nothing. It just waved.'),
  j('什麼魚不能吃？', '木魚。', 'What do you call cheese that isn’t yours?', 'Nacho cheese.'),
  j('什麼東西天氣越熱，爬得越高？', '溫度計。', 'Why can’t a bicycle stand up by itself?', 'It’s two tired.'),
  j('什麼東西明明是你的，別人卻用得比你多？', '你的名字。', 'What did one plate say to the other?', 'Lunch is on me.'),
  j('什麼車寸步難行？', '風車。', 'What kind of tree fits in your hand?', 'A palm tree.'),
  j('什麼字大家都會念錯？', '「錯」字。', 'Why are fish so smart?', 'They live in schools.'),
  j('為什麼電腦很少感冒？', '因為它有「防毒」軟體。', 'What do you call a bear with no teeth?', 'A gummy bear.'),
  j('書包最怕什麼？', '被「背」叛。', 'Why did the computer get glasses?', 'To improve its web sight.'),
  j('為什麼海綿考試都考很好？', '因為它吸收力很強。', 'How do bees brush their hair?', 'With a honeycomb.'),
  j('為什麼時鐘總是很累？', '因為它一天到晚都在「走」。', 'What do clouds wear under their clothes?', 'Thunderwear.'),
  j('樹為什麼從來不寂寞？', '因為它有很多「枝」心朋友。', 'What do you call a fake noodle?', 'An impasta.'),
  j('為什麼蜜蜂說話都很甜？', '因為牠們一開口就是「蜜」語。', 'Why is the calendar so popular?', 'It has a lot of dates.'),
  j('為什麼鉛筆很會寫作文？', '因為它很有「芯」。', 'Why did the scarecrow win an award?', 'He was outstanding in his field.'),
  j('什麼人最喜歡盯著別人的頭看？', '理髮師。', 'Why do bananas never feel lonely?', 'They hang around in bunches.'),
  j('什麼路最窄？', '冤家路窄。', 'Why did the student eat the homework?', 'The teacher said it was a piece of cake.'),
  j('哪一種書在書店買不到？', '秘書。', 'What do you call a pile of kittens?', 'A meow-ntain.'),
  j('為什麼月亮從來不吵架？', '因為它都「圓」滿解決。', 'How does the moon cut its hair?', 'Eclipse it.'),
  j('什麼東西上升了就再也下不來？', '年齡。', 'Why did the golfer bring two pairs of pants?', 'In case he got a hole in one.'),
  j('什麼東西沒有腳，卻能走遍全世界？', '郵票。', 'What has hands but can’t clap?', 'A clock.'),
  j('哪一種動物最會搬家？', '蝸牛，走到哪家就帶到哪。', 'What do you call a dog that does magic?', 'A Labracadabrador.'),
  j('什麼東西越分享越多？', '快樂。', 'What gets bigger the more you share it?', 'Happiness.'),
];

/* ================= 笑話擂台 ================= */

type JokeEntry = { pid: string; text: string } | { pid: null; text: Text };

interface JokeData {
  jokes: Joke[];
  entries: Record<number, JokeEntry[]>;
}

const JOKE_WRITE_MAX = 40;

const entryLabel = (e: JokeEntry, pid: string | null): Label =>
  e.pid !== null && e.pid === pid ? tt(`（你寫的）${e.text}`, `(yours) ${e.text}`) : e.text;

export const jokes = staged<JokeData>({
  id: 'jokes',
  name: tt('笑話擂台', 'Joke Showdown'),
  desc: tt('看笑話的前半句，每人寫一個笑點，和原本的笑點混在一起。猜中原本的笑點得 2 分；有人選你寫的，每人加 1 分。', 'Read a joke setup and write your own punchline. It gets mixed in with the real one. Spot the real punchline for 2 points; get 1 point for every player who picks yours.'),
  minPlayers: 2,
  maxPlayers: 30,
  bots: false,
  setup(_p, ctx, o) {
    const js = shuffle(JOKES, ctx.rng).slice(0, rounds(o, 4, 1, 8));
    const steps: Step[] = js.flatMap((_, i) => [
      { kind: 'write', reveal: false, i },
      { kind: 'guess', reveal: true, i },
    ]);
    return { steps, data: { jokes: js, entries: {} } };
  },
  skip: (s, st) => st.kind === 'guess' && !(s.data.entries[st.i] ?? []).some((e) => e.pid !== null),
  accept(s, st, pid, v) {
    if (st.kind === 'write') return cleanText(v, JOKE_WRITE_MAX);
    const es = s.data.entries[st.i] ?? [];
    return isIndex(v, es.length) && es[v].pid !== pid ? v : undefined;
  },
  onClose(s, st, ctx) {
    if (st.kind === 'write') {
      const mine: JokeEntry[] = Object.entries(s.inputs[s.step]).map(([pid, text]) => ({ pid, text: text as string }));
      const list = shuffle<JokeEntry>([...mine, { pid: null, text: s.data.jokes[st.i].a }], ctx.rng);
      return { ...s, data: { ...s.data, entries: { ...s.data.entries, [st.i]: list } } };
    }
    let scores = s.scores;
    const es = s.data.entries[st.i];
    for (const [pid, v] of Object.entries(s.inputs[s.step])) {
      const e = es[v as number];
      if (e.pid === null) scores = addScore(scores, pid, 2);
      else scores = addScore(scores, e.pid, 1);
    }
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const joke = s.data.jokes[st.i];
    if (st.kind === 'write') {
      return {
        title: tt('寫一個你的笑點', 'Write your punchline'),
        prompt: joke.q,
        wait: WAIT,
        input: { kind: 'text', max: JOKE_WRITE_MAX, placeholder: tt('越像真的越好，或越好笑越好', 'Make it sound real, or just make it funny'), mine: pid ? s.inputs[s.step][pid] ?? null : null },
      };
    }
    const es = s.data.entries[st.i] ?? [];
    return {
      title: tt('哪一個是原本的笑點？（不能選自己寫的）', 'Which is the real punchline? (not your own)'),
      prompt: joke.q,
      wait: WAIT,
      input: { kind: 'choice', options: es.map((e) => entryLabel(e, pid)), mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st, pid) {
    const es = s.data.entries[st.i];
    const got = s.inputs[s.step];
    const rows = es
      .map((e, i) => {
        const voters = Object.keys(got).filter((v) => got[v] === i);
        const n = voters.length;
        return {
          pids: e.pid === null ? undefined : [e.pid],
          label: e.pid === null ? tt('原本的笑點', 'Real punchline') : undefined,
          text: e.text,
          value: tt(`${n} 人選`, `${n} pick${n === 1 ? '' : 's'}`),
          good: e.pid === null,
          mine: e.pid !== null && e.pid === pid,
          n: e.pid === null ? 1e9 : n,
        };
      })
      .sort((a, b) => b.n - a.n)
      .map(({ n: _n, ...r }) => r);
    return [{ t: 'rows', rows }];
  },
  viewSummary: (s, pid) => [
    scoreBlock(s, pid),
    { t: 'note', text: tt('猜中原本的笑點 +2；別人選了你寫的，每人 +1。哪一句讓你笑最久？', 'Spot the real punchline: +2. Each player who picked yours: +1. Which line made you laugh the most?') },
  ],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.jokes.length }),
});

/* ================= 聽見你的心：練表達與傾聽 ================= */

export const FEELINGS: Text[] = [
  tt('開心', 'Happy'),
  tt('緊張', 'Nervous'),
  tt('感謝', 'Grateful'),
  tt('失望', 'Disappointed'),
  tt('驕傲', 'Proud'),
  tt('擔心', 'Worried'),
  tt('興奮', 'Excited'),
  tt('疲累', 'Tired'),
];

export const LISTEN_TOPICS: Text[] = [
  tt('最近一次通勤或搭車', 'Your last commute or ride'),
  tt('一件和家人有關的小事', 'A small moment with family'),
  tt('最近學一樣新東西', 'Learning something new lately'),
  tt('上班或上學的某一天', 'One day at work or school'),
  tt('一次等待的經驗', 'A time you had to wait'),
  tt('最近吃的一頓飯', 'A recent meal'),
  tt('上個週末', 'Last weekend'),
  tt('一通電話或一則訊息', 'A phone call or a message'),
  tt('一份禮物', 'A gift'),
  tt('一次運動或散步', 'A workout or a walk'),
  tt('一次排隊', 'Standing in a line'),
  tt('一次天氣突然變化', 'A sudden change in the weather'),
];

export interface ListenQuiz {
  q: Text;
  options: Text[];
  answer: number;
  explain: Text;
}

const lq = (q: [string, string], options: [string, string][], answer: number, explain: [string, string]): ListenQuiz => ({
  q: tt(...q),
  options: options.map((o) => tt(...o)),
  answer,
  explain: tt(...explain),
});

export const LISTEN_QUIZ: ListenQuiz[] = [
  lq(['朋友說：「我今天報告講到一半，腦袋一片空白。」哪個回應最能讓他覺得被聽見？', 'A friend says: "I blanked out halfway through my presentation today." Which reply helps them feel heard?'],
    [['「下次多練習就好啦。」', '"Just practice more next time."'], ['「聽起來那一刻很慌，後來怎麼了？」', '"Sounds like a scary moment. What happened next?"'], ['「我上次比你更慘…」', '"That’s nothing, last time I…"']], 1,
    ['先接住感受，再邀請對方多說。急著給建議或講自己的事，會讓人覺得沒被聽見。', 'Name the feeling first, then invite them to say more. Jumping to advice or your own story can leave them unheard.']),
  lq(['同事說：「這個專案又改需求了。」哪個回應最好？', 'A coworker says: "The project requirements changed again." Best reply?'],
    [['「又改？聽起來很無力，最麻煩的是哪部分？」', '"Again? That sounds draining. Which part is hardest?"'], ['「老闆就是這樣，習慣就好。」', '"That’s just how bosses are. Get used to it."'], ['「那你趕快改啊。」', '"Then hurry up and change it."']], 0,
    ['說出你聽到的感受，再問一個具體的問題，對方會更願意說下去。', 'Reflect the feeling and ask one specific question. People open up more.']),
  lq(['孩子說：「今天沒有人跟我玩。」哪個回應最好？', 'A child says: "Nobody played with me today." Best reply?'],
    [['「怎麼可能，你想太多。」', '"No way, you’re overthinking it."'], ['「明天你主動去找他們就好。」', '"Just go find them tomorrow."'], ['「一個人的時候很孤單吧？想跟我說說嗎？」', '"That must have felt lonely. Want to tell me about it?"']], 2,
    ['否定感受會讓孩子下次不想說。先陪他感受，之後再一起想辦法。', 'Denying the feeling teaches kids not to share. Sit with the feeling first, solve later.']),
  lq(['另一半說：「我今天好累。」哪個回應最好？', 'Your partner says: "I’m so tired today." Best reply?'],
    [['「我也很累啊。」', '"I’m tired too."'], ['「辛苦了，要不要先休息？想聊再跟我說。」', '"You’ve had a long day. Rest first, and talk whenever you want."'], ['「累就早點睡。」', '"Then go to bed early."']], 1,
    ['比較誰比較累，會把焦點搶走。先肯定對方的辛苦，再給他選擇。', 'Comparing who’s more tired steals the spotlight. Acknowledge their effort and give them a choice.']),
  lq(['朋友說：「我考上想去的學校了！」哪個回應最好？', 'A friend says: "I got into the school I wanted!" Best reply?'],
    [['「恭喜！你準備了很久，現在心情怎麼樣？」', '"Congrats! You worked so hard. How do you feel?"'], ['「那間很難讀喔。」', '"That school is really tough, you know."'], ['「我表哥也考上過。」', '"My cousin got in there too."']], 0,
    ['傾聽不只在難過時。好消息也要接住，讓對方多分享一點喜悅。', 'Listening matters for good news too. Let them enjoy sharing it.']),
  lq(['長輩說：「現在的手機好難用。」哪個回應最好？', 'An older relative says: "Phones are so hard to use now." Best reply?'],
    [['「很簡單啊，你看我。」', '"It’s easy, just watch me."'], ['「用不順真的很煩，你最想先學會哪一個功能？」', '"That is frustrating. Which feature do you want to learn first?"'], ['「那就不要用。」', '"Then don’t use it."']], 1,
    ['「很簡單」會讓人覺得自己笨。先同理，再從對方最想做的事開始。', '"It’s easy" can make people feel slow. Empathize, then start from what they want to do.']),
  lq(['隊友說：「我覺得我拖累大家了。」哪個回應最好？', 'A teammate says: "I feel like I’m dragging everyone down." Best reply?'],
    [['「對啊，你要加油。」', '"Yeah, you need to step up."'], ['「沒有啦，別亂想。」', '"No you’re not, don’t think like that."'], ['「你很在意大家，說出來不容易。是哪個部分讓你這樣覺得？」', '"You care about the team, and that took courage to say. What makes you feel that way?"']], 2,
    ['「別亂想」雖然是好意，卻跳過了對方的感受。先肯定他願意說，再了解原因。', '"Don’t think like that" means well but skips the feeling. Affirm their honesty, then understand why.']),
  lq(['傾聽的時候，哪一個做法最好？', 'Which is the best listening habit?'],
    [['邊聽邊想等一下要怎麼回', 'Plan your reply while they talk'], ['放下手機、看著對方，聽完再回應', 'Put the phone down, look at them, reply after they finish'], ['對方一停頓就馬上接話', 'Jump in as soon as they pause']], 1,
    ['專心本身就是一種尊重。對方說完再回應，常常會聽到更重要的話。', 'Full attention is a form of respect. Waiting until they finish often reveals what matters most.']),
  lq(['想確認自己聽懂了，最好的說法是？', 'Best way to check you understood?'],
    [['「你的意思是…，對嗎？」', '"So what you mean is…, right?"'], ['「我懂我懂。」', '"I get it, I get it."'], ['「好啦，知道了。」', '"Okay, got it."']], 0,
    ['用自己的話重述一次，對方可以馬上補充或更正，誤會就少了。', 'Restating in your own words lets them correct you right away, so fewer misunderstandings.']),
  lq(['朋友說：「我跟家人吵架了。」哪個回應最好？', 'A friend says: "I had a fight with my family." Best reply?'],
    [['「一定是你不對。」', '"It must be your fault."'], ['「吵完心裡應該很不好受，你願意說說發生什麼事嗎？」', '"That must feel awful. Want to tell me what happened?"'], ['「我教你怎麼吵贏。」', '"Let me teach you how to win the argument."']], 1,
    ['先不要評斷誰對誰錯，讓對方把話說完，他才會感到安全。', 'Hold off on judging. Letting them finish helps them feel safe.']),
  lq(['同學說：「明天要比賽，我好緊張。」哪個回應最好？', 'A classmate says: "I’m so nervous about tomorrow’s competition." Best reply?'],
    [['「緊張代表你很在乎。哪一個部分最讓你擔心？」', '"Being nervous means you care. Which part worries you most?"'], ['「緊張什麼，又不難。」', '"Why be nervous? It’s not hard."'], ['「別緊張就好。」', '"Just don’t be nervous."']], 0,
    ['把緊張說成「在乎」，對方會覺得被理解，也更容易說出真正的擔心。', 'Reframing nerves as caring helps them feel understood and name the real worry.']),
  lq(['哪一種提問最能讓對方多說一點？', 'Which question invites someone to say more?'],
    [['「你是不是很生氣？」', '"Are you angry?"'], ['「那時候你心裡在想什麼？」', '"What was going through your mind then?"'], ['「你為什麼要這樣？」', '"Why would you do that?"']], 1,
    ['開放式問題讓對方用自己的話說；是非題容易卡住，「為什麼要這樣」聽起來像質問。', 'Open questions let people answer in their own words. Yes/no questions stall, and "why would you" sounds like blame.']),
];

interface ListenData {
  topics: Text[];
  feelings: number[]; // 每一輪說話者抽到的感受（FEELINGS 的編號）
  options: number[][]; // 每一輪讓聽的人選的 6 個感受
  quiz: ListenQuiz[];
}

const FEELING_OPTIONS = 6;

export const listen = staged<ListenData>({
  id: 'listen',
  name: tt('聽見你的心', 'Hear Me Out'),
  desc: tt('輪流當說話的人：抽一個話題和一個祕密感受，不說出感受、只用故事表達；大家用心聽，猜猜他的感受。每輪再加一題「怎麼回應最好」的傾聽小測驗。', 'Take turns as the speaker: draw a topic and a secret feeling, then tell a short story without naming the feeling. Everyone listens and guesses it. Each round ends with a quick "best way to respond" listening quiz.'),
  minPlayers: 2,
  maxPlayers: 20,
  bots: false,
  setup(players, ctx, o) {
    const speakers = shuffle(players.map((p) => p.id), ctx.rng);
    const n = rounds(o, Math.min(speakers.length, 5), 1, 10);
    const topics = shuffle(LISTEN_TOPICS, ctx.rng).slice(0, n);
    while (topics.length < n) topics.push(...shuffle(LISTEN_TOPICS, ctx.rng).slice(0, n - topics.length));
    const feelings: number[] = [];
    const options: number[][] = [];
    for (let i = 0; i < n; i++) {
      const all = shuffle(FEELINGS.map((_, k) => k), ctx.rng);
      const pick = all[0];
      feelings.push(pick);
      options.push(shuffle(all.slice(0, FEELING_OPTIONS), ctx.rng));
    }
    const quiz = shuffle(LISTEN_QUIZ, ctx.rng).slice(0, n);
    const steps: Step[] = [];
    for (let i = 0; i < n; i++) {
      const speaker = speakers[i % speakers.length];
      steps.push({ kind: 'tell', reveal: false, i, speaker }, { kind: 'guess', reveal: true, i, speaker });
      if (quiz[i]) steps.push({ kind: 'quiz', reveal: true, i });
    }
    return { steps, data: { topics, feelings, options, quiz } };
  },
  expected(s, st) {
    if (st.kind === 'tell') return [st.speaker];
    if (st.kind === 'guess') return ids(s).filter((id) => id !== st.speaker);
    return ids(s);
  },
  skip(s, st) {
    if (st.kind === 'quiz') return false;
    if (!has(s, st.speaker)) return true;
    if (st.kind === 'guess') {
      const tell = s.steps.findIndex((x) => x.kind === 'tell' && x.i === st.i);
      return s.inputs[tell]?.[st.speaker] === undefined;
    }
    return false;
  },
  accept(s, st, _pid, v) {
    if (st.kind === 'tell') return cleanText(v, 80);
    if (st.kind === 'guess') return isIndex(v, s.data.options[st.i].length) ? v : undefined;
    return isIndex(v, s.data.quiz[st.i].options.length) ? v : undefined;
  },
  onClose(s, st) {
    const got = s.inputs[s.step];
    let scores = s.scores;
    if (st.kind === 'guess') {
      const right = s.data.options[st.i].indexOf(s.data.feelings[st.i]);
      for (const [pid, g] of Object.entries(got)) {
        if (g === right) {
          scores = addScore(scores, pid, 1);
          scores = addScore(scores, st.speaker, 1);
        }
      }
    } else if (st.kind === 'quiz') {
      for (const [pid, g] of Object.entries(got)) if (g === s.data.quiz[st.i].answer) scores = addScore(scores, pid, 1);
    }
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const mine = pid ? s.inputs[s.step][pid] ?? null : null;
    if (st.kind === 'tell') {
      const me = pid === st.speaker;
      return {
        focus: st.speaker,
        title: me ? tt('換你說：用一個小故事表達這個感受', 'Your turn: show this feeling with a short story') : tt('{p} 正在準備一個小故事，先專心聽他說', '{p} is preparing a short story. Get ready to listen.'),
        prompt: s.data.topics[st.i],
        context: me
          ? [
              { t: 'answer', label: tt('你的祕密感受（不要說出這兩個字）', 'Your secret feeling (don’t say the word)'), value: FEELINGS[s.data.feelings[st.i]] },
              { t: 'note', text: tt('可以先開口說給大家聽，再寫一兩句重點送出。', 'Tell it out loud first if you’re together, then type a sentence or two and send.') },
            ]
          : [],
        wait: tt('等 {p} 說完…', 'Waiting for {p}…'),
        input: me ? { kind: 'text', max: 80, placeholder: tt('例如：等了二十分鐘公車，結果…', 'e.g. I waited twenty minutes for the bus, and then…'), mine } : null,
      };
    }
    if (st.kind === 'guess') {
      const tell = s.steps.findIndex((x) => x.kind === 'tell' && x.i === st.i);
      const story = s.inputs[tell][st.speaker] as string;
      const me = pid === st.speaker;
      return {
        focus: st.speaker,
        title: me ? tt('大家正在猜你的感受', 'Everyone is guessing your feeling') : tt('{p} 心裡是什麼感受？', 'How was {p} feeling?'),
        prompt: s.data.topics[st.i],
        context: [{ t: 'story', lines: [{ pid: st.speaker, text: story }] }],
        wait: WAIT,
        input: me ? null : { kind: 'choice', options: s.data.options[st.i].map((k) => FEELINGS[k]), mine },
      };
    }
    const q = s.data.quiz[st.i];
    return { title: tt('傾聽小測驗', 'Listening quiz'), prompt: q.q, wait: WAIT, input: { kind: 'choice', options: q.options, mine } };
  },
  viewReveal(s, st, pid) {
    const got = s.inputs[s.step];
    if (st.kind === 'guess') {
      const opts = s.data.options[st.i];
      const right = opts.indexOf(s.data.feelings[st.i]);
      const feeling = FEELINGS[s.data.feelings[st.i]];
      const blocks: Block[] = [
        { t: 'answer', label: tt('{p} 的感受', '{p}’s feeling'), value: feeling },
        {
          t: 'bars',
          rows: opts.map((k, i) => {
            const who = Object.keys(got).filter((id) => got[id] === i);
            return { label: FEELINGS[k], count: who.length, pids: who, good: i === right, mine: pid !== null && got[pid] === i };
          }),
        },
        { t: 'note', text: tt(`試著回應他：「聽起來你覺得${feeling.zh}，是因為…嗎？」`, `Try responding: "It sounds like you felt ${feeling.en.toLowerCase()} because…?"`) },
      ];
      return blocks;
    }
    const q = s.data.quiz[st.i];
    return [
      { t: 'answer', label: tt('最好的回應', 'Best reply'), value: q.options[q.answer] },
      {
        t: 'bars',
        rows: q.options.map((o, i) => {
          const who = Object.keys(got).filter((id) => got[id] === i);
          return { label: o, count: who.length, pids: who, good: i === q.answer, mine: pid !== null && got[pid] === i };
        }),
      },
      { t: 'note', text: q.explain },
    ];
  },
  viewSummary: (s, pid) => [
    scoreBlock(s, pid),
    { t: 'note', text: tt('猜中感受：聽的人 +1、說的人也 +1（說得越清楚，越多人懂）；小測驗答對 +1。', 'Guessing the feeling: +1 for the listener and +1 for the speaker (clear stories get more). Quiz: +1 for the best reply.') },
    { t: 'chips', label: tt('傾聽三步驟', 'Three listening steps'), items: [tt('專心聽完', 'Listen fully'), tt('說出你聽到的感受', 'Name the feeling you heard'), tt('問一個開放式問題', 'Ask one open question')] },
  ],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.topics.length }),
});

export const randomJoke = (rng: () => number): Joke => JOKES[Math.floor(rng() * JOKES.length)];
