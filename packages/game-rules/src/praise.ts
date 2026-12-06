// 讚美時光：教人具體地讚美，也學會大方收下讚美。
// 流程：讚美小學堂（一題）→ 每位主角輪流：大家選他的優點 → 寫一件具體的事 → 主角選出最溫暖的一句 → 總結「大家眼中的你」。
// 正向原則（規格書 0.3）：安慰、造就、勸勉、鼓勵、讚美。不計分、不排名，只限真人。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { cleanText, has, ids, isIndex, staged, type Block, type StagedState } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export type PraisePack = 'general' | 'church';

export const PRAISE_QUALITIES: Record<PraisePack, Text[]> = {
  general: [
    tt('細心', 'Thoughtful'), tt('溫暖', 'Warm'), tt('幽默', 'Funny'), tt('有耐心', 'Patient'),
    tt('勇敢', 'Brave'), tt('樂於助人', 'Helpful'), tt('誠實', 'Honest'), tt('有創意', 'Creative'),
    tt('很會傾聽', 'A good listener'), tt('負責任', 'Responsible'), tt('樂觀', 'Positive'), tt('大方分享', 'Generous'),
  ],
  // 參考加拉太書 5:22–23 聖靈的果子，再加上小組裡常見的美好品格
  church: [
    tt('仁愛', 'Love'), tt('喜樂', 'Joy'), tt('和平', 'Peace'), tt('忍耐', 'Patience'),
    tt('恩慈', 'Kindness'), tt('良善', 'Goodness'), tt('信實', 'Faithfulness'), tt('溫柔', 'Gentleness'),
    tt('節制', 'Self-control'), tt('樂意服事', 'Serves gladly'), tt('為人禱告', 'Prays for others'), tt('謙卑', 'Humble'),
  ],
};

export const PRAISE_PACK_NAMES: Record<PraisePack, Text> = {
  general: tt('一般', 'General'),
  church: tt('教會小組（聖靈果子）', 'Church group (fruit of the Spirit)'),
};

/** 讚美小學堂：每場抽一題，教「怎麼讚美」與「怎麼收下讚美」。 */
export const PRAISE_LESSONS: { q: Text; options: Text[]; answer: number; explain: Text }[] = [
  {
    q: tt('哪一句是「具體」的讚美？', 'Which one is a specific compliment?'),
    options: [tt('你人很好。', 'You’re nice.'), tt('你今天主動幫新朋友倒水，讓他很快就放鬆了，謝謝你！', 'You poured water for the new guest today and they relaxed right away. Thank you!'), tt('你還不錯啦。', 'You’re not bad.')],
    answer: 1,
    explain: tt('好的讚美有三步：看見（他做了什麼）＋影響（帶來什麼好處）＋感謝。', 'Good praise has three parts: what you saw, the difference it made, and thank you.'),
  },
  {
    q: tt('朋友稱讚你，最好的回應是？', 'A friend compliments you. The best reply is…'),
    options: [tt('沒有啦，我很普通。', 'Oh no, I’m nothing special.'), tt('謝謝你，我很開心你注意到！', 'Thank you, I’m glad you noticed!'), tt('你才厲害吧。', 'No, you’re the amazing one.')],
    answer: 1,
    explain: tt('收下讚美，說聲謝謝就好。一直推辭，會讓對方的好意落空。', 'Just say thank you. Brushing it off leaves their kindness hanging.'),
  },
  {
    q: tt('哪一句是在讚美「品格」？', 'Which one praises character?'),
    options: [tt('你的衣服好好看。', 'Your outfit looks great.'), tt('你答應的事都會做到，我很信任你。', 'You always do what you say. I trust you.'), tt('你的手機好新。', 'Your phone is so new.')],
    answer: 1,
    explain: tt('外表也可以讚美，但看見對方的努力和選擇，更能造就人。', 'Looks are fine to praise, but noticing someone’s effort and choices builds them up more.'),
  },
];

const FORMULA = tt('公式：看見（他做了什麼）＋影響（帶給你什麼）＋感謝', 'Formula: what you saw + the difference it made + thank you');
const EXAMPLE = tt('例如：上次我搬家，你一早就來幫忙，讓我好安心，謝謝你！', 'e.g. When I moved, you came early to help. I felt so supported. Thank you!');
const MAX_WHY = 60;

type Praise = { pid: string; q: number | null; text: string };
interface PraiseData {
  pack: PraisePack;
  lesson: number;
  order: string[];
  praise: Record<string, Praise[]>;
  fav: Record<string, number>;
}

const nameOf = (s: StagedState<PraiseData>, pid: string) => s.players.find((p) => p.id === pid)?.name ?? '';
const quals = (s: StagedState<PraiseData>) => PRAISE_QUALITIES[s.data.pack];

/** 「大家眼中的你」：依票數排序的優點。 */
function seenAs(s: StagedState<PraiseData>, pid: string): Text[] {
  const count = new Map<number, number>();
  for (const p of s.data.praise[pid] ?? []) if (p.q !== null) count.set(p.q, (count.get(p.q) ?? 0) + 1);
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([q, n]) => (n > 1 ? tt(`${quals(s)[q].zh} ×${n}`, `${quals(s)[q].en} ×${n}`) : quals(s)[q]));
}

export const praise = staged<PraiseData>({
  id: 'praise',
  name: tt('讚美時光', 'Praise Time'),
  desc: tt(
    '輪流當主角：大家選出他的優點，再寫一件具體的事；主角挑出最溫暖的一句。學會具體讚美，也學會說謝謝。',
    'Take turns in the spotlight. Everyone picks a strength and writes one specific moment. The spotlight picks the warmest line. Learn to praise well and to say thank you.',
  ),
  minPlayers: 3,
  maxPlayers: 12,
  bots: false,
  ranked: false,
  setup(players, ctx, o) {
    const pack: PraisePack = o.pack === 'church' ? 'church' : 'general';
    const n = typeof o.rounds === 'number' && Number.isFinite(o.rounds) ? Math.max(1, Math.min(Math.floor(o.rounds), players.length)) : Math.min(players.length, 6);
    const order = shuffle(players.map((p) => p.id), ctx.rng).slice(0, n);
    const steps = [
      { kind: 'learn', reveal: true },
      ...order.flatMap((pid, i) => [
        { kind: 'pick', reveal: false, pid, i },
        { kind: 'why', reveal: true, pid, i },
        { kind: 'thanks', reveal: true, pid, i },
      ]),
    ];
    return { steps, data: { pack, lesson: Math.floor(ctx.rng() * PRAISE_LESSONS.length), order, praise: {}, fav: {} } };
  },
  expected: (s, st) => (st.kind === 'learn' ? ids(s) : st.kind === 'thanks' ? [st.pid] : ids(s).filter((id) => id !== st.pid)),
  skip: (s, st) => st.kind !== 'learn' && (!has(s, st.pid) || (st.kind === 'thanks' && (s.data.praise[st.pid]?.length ?? 0) === 0)),
  accept(s, st, _pid, v) {
    if (st.kind === 'learn') return isIndex(v, 3) ? v : undefined;
    if (st.kind === 'pick') return isIndex(v, quals(s).length) ? v : undefined;
    if (st.kind === 'why') return cleanText(v, MAX_WHY);
    return isIndex(v, s.data.praise[st.pid]?.length ?? 0) ? v : undefined;
  },
  onClose(s, st) {
    if (st.kind === 'why') {
      const picks = s.inputs[s.step - 1] ?? {};
      const list: Praise[] = Object.entries(s.inputs[s.step]).map(([pid, text]) => ({ pid, q: typeof picks[pid] === 'number' ? picks[pid] : null, text: text as string }));
      return { ...s, data: { ...s.data, praise: { ...s.data.praise, [st.pid]: list } } };
    }
    if (st.kind === 'thanks') {
      const v = s.inputs[s.step][st.pid];
      if (typeof v === 'number') return { ...s, data: { ...s.data, fav: { ...s.data.fav, [st.pid]: v } } };
    }
    return s;
  },
  viewInput(s, st, pid) {
    const mine = pid ? s.inputs[s.step][pid] ?? null : null;
    if (st.kind === 'learn') {
      const L = PRAISE_LESSONS[s.data.lesson];
      return { title: tt('讚美小學堂', 'Praise 101'), prompt: L.q, wait: tt('等其他人作答…', 'Waiting for others…'), input: { kind: 'choice', options: L.options, mine } };
    }
    const name = nameOf(s, st.pid);
    const isMe = pid === st.pid;
    if (s.phase !== 'input') return { title: isMe ? tt('給你的讚美', 'Praise for you') : tt(`給 ${name} 的讚美`, `Praise for ${name}`), focus: st.pid, prompt: null, input: null };
    if (st.kind === 'pick') {
      if (isMe) return { title: tt('你是這一輪的主角', 'You’re in the spotlight'), focus: st.pid, prompt: tt('大家正在想你的優點…', 'Everyone is thinking about your strengths…'), input: null, wait: tt('稍等一下，好話就要來了！', 'Hang on, kind words are coming!') };
      return { title: tt(`${name} 的優點`, `${name}’s strength`), focus: st.pid, prompt: tt(`選一個你在 ${name} 身上看到的優點`, `Pick a strength you see in ${name}`), input: { kind: 'choice', options: quals(s), mine }, wait: tt('等其他人選好…', 'Waiting for others…') };
    }
    if (st.kind === 'why') {
      if (isMe) return { title: tt('你是這一輪的主角', 'You’re in the spotlight'), focus: st.pid, prompt: tt('大家正在寫給你的話…', 'Everyone is writing to you…'), input: null, wait: tt('稍等一下，好話就要來了！', 'Hang on, kind words are coming!') };
      const q = pid ? s.inputs[s.step - 1]?.[pid] : undefined;
      const chosen = typeof q === 'number' ? quals(s)[q] : null;
      return {
        title: tt('說出一件具體的事', 'Name one specific moment'),
        focus: st.pid,
        prompt: chosen
          ? tt(`你選了「${chosen.zh}」。寫一件 ${name} 做過的事，和它帶給你的影響。`, `You picked “${chosen.en}”. Write something ${name} did and what it meant to you.`)
          : tt(`寫一件 ${name} 做過、讓你欣賞的事。`, `Write something ${name} did that you appreciate.`),
        context: [{ t: 'note', text: FORMULA }],
        input: { kind: 'text', max: MAX_WHY, placeholder: EXAMPLE, mine },
        wait: tt('等其他人寫完…', 'Waiting for others…'),
      };
    }
    // thanks
    const list = s.data.praise[st.pid] ?? [];
    if (isMe) {
      return {
        title: tt('選出最溫暖的一句', 'Pick the warmest line'),
        focus: st.pid,
        prompt: tt('這些都是大家寫給你的。哪一句最讓你感動？', 'These are all for you. Which one touched you most?'),
        context: [{ t: 'chips', label: tt('大家眼中的你', 'How others see you'), items: seenAs(s, st.pid) }],
        input: { kind: 'entry', entries: list.map((p, id) => ({ id, text: p.text })), mine },
      };
    }
    return { title: tt(`${name} 正在讀大家的話`, `${name} is reading your words`), focus: st.pid, prompt: tt(`等 ${name} 選出最溫暖的一句…`, `Waiting for ${name} to pick the warmest line…`), input: null, wait: tt('等主角選擇…', 'Waiting…') };
  },
  viewReveal(s, st, pid): Block[] {
    if (st.kind === 'learn') {
      const L = PRAISE_LESSONS[s.data.lesson];
      const got = s.inputs[s.step];
      return [
        { t: 'bars', rows: L.options.map((label, i) => { const pids = Object.keys(got).filter((id) => got[id] === i); return { label, count: pids.length, pids, good: i === L.answer, mine: pid !== null && got[pid] === i }; }) },
        { t: 'note', text: L.explain },
      ];
    }
    const name = nameOf(s, st.pid);
    const list = s.data.praise[st.pid] ?? [];
    if (st.kind === 'why') {
      return [
        { t: 'chips', label: tt(`大家眼中的 ${name}`, `How everyone sees ${name}`), items: seenAs(s, st.pid) },
        { t: 'rows', rows: list.map((p) => ({ pids: [p.pid], label: p.q !== null ? quals(s)[p.q] : undefined, text: p.text, mine: p.pid === pid })) },
        { t: 'note', text: tt(`${name}，被讚美時說聲「謝謝」就好，不用推辭。`, `${name}, when someone praises you, just say “thank you”.`) },
      ];
    }
    const fav = s.data.fav[st.pid];
    const p = typeof fav === 'number' ? list[fav] : undefined;
    return p
      ? [
          { t: 'rows', rows: [{ pids: [p.pid], label: tt(`${name} 最感動的一句`, `${name}’s favorite`), text: p.text, good: true, mine: p.pid === pid }] },
          { t: 'note', text: tt('給寫下這句話的人一個掌聲，也給主角一個掌聲！', 'A round of applause for the writer, and for the spotlight!') },
        ]
      : [{ t: 'note', text: tt('謝謝大家的好話！', 'Thanks for all the kind words!') }];
  },
  viewSummary(s, pid) {
    const order = [...s.data.order].sort((a, b) => (a === pid ? -1 : b === pid ? 1 : 0)).filter((id) => (s.data.praise[id]?.length ?? 0) > 0);
    const blocks: Block[] = order.map((id) => ({ t: 'chips', label: id === pid ? tt('大家眼中的你', 'How others see you') : tt(`大家眼中的 ${nameOf(s, id)}`, `How everyone sees ${nameOf(s, id)}`), items: seenAs(s, id) }));
    blocks.push({ t: 'note', text: tt('回家前，把今天聽到的一句好話記下來；這週也去具體讚美一個人。', 'Before you leave, write down one kind word you heard today. This week, give someone a specific compliment.') });
    if (s.data.pack === 'church') blocks.push({ t: 'note', text: tt('「所以，你們該彼此勸慰，互相建立。」（帖撒羅尼迦前書 5:11）', '“Therefore encourage one another and build each other up.” (1 Thessalonians 5:11)') });
    return blocks;
  },
  progress: (s, st) => (st.kind === 'learn' ? null : { i: (st.i as number) + 1, n: s.data.order.length }),
});
