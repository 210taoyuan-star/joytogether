// 數算恩典（目錄 35 感恩之旅）：每輪大家寫下一件值得感恩的事，一起「數算」今天的恩典；
// 最後一輪「恩典夠用」：每人寫一句鼓勵送給正在難處中的人，匿名公布。
// 正向原則（規格書 0.3）：安慰、造就、勸勉、鼓勵、讚美。不計分、不排名，只限真人。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { cleanText, ids, staged, type Block, type StagedState } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export type GratitudePack = 'general' | 'church';

export const GRATITUDE_PROMPTS: Record<GratitudePack, Text[]> = {
  general: [
    tt('這週讓你微笑的一件小事', 'A small thing that made you smile this week'),
    tt('一位曾經幫助過你的人，他做了什麼？', 'Someone who helped you, and what they did'),
    tt('一件平常覺得理所當然、其實很珍貴的事', 'Something you take for granted that is actually precious'),
    tt('一段曾經很難、後來變成祝福的經歷', 'A hard time that later turned into a blessing'),
    tt('今天想謝謝在場的哪一位？為什麼？', 'Who here would you like to thank today, and why?'),
    tt('你的身體或生活裡，值得感謝的一件事', 'Something about your body or daily life you’re grateful for'),
  ],
  church: [
    tt('這週你看見神恩典的一件小事', 'A small sign of God’s grace you saw this week'),
    tt('一個禱告得著回應的經歷', 'A time a prayer was answered'),
    tt('一位在信仰路上幫助過你的人', 'Someone who helped you on your faith journey'),
    tt('一個在難處中經歷「恩典夠用」的時刻', 'A time you found grace was enough in a hard season'),
    tt('今天想為在場哪一位感恩？為什麼？', 'Who here are you thankful for today, and why?'),
    tt('最近安慰你的一節經文（寫出處和一句）', 'A verse that comforted you lately (reference and a line)'),
  ],
};

export const GRATITUDE_PACK_NAMES: Record<GratitudePack, Text> = {
  general: tt('一般', 'General'),
  church: tt('教會小組', 'Church group'),
};

const MAX = 60;
type Share = { pid: string; text: string };
interface GratitudeData {
  pack: GratitudePack;
  prompts: Text[];
  shares: Record<number, Share[]>;
  comfort: string[];
}

const total = (s: StagedState<GratitudeData>) => Object.values(s.data.shares).reduce((n, l) => n + l.length, 0);
const counter = (s: StagedState<GratitudeData>): Block => ({
  t: 'answer',
  label: s.data.pack === 'church' ? tt('今天一起數算的恩典', 'Blessings counted together today') : tt('今天一起數算的感恩', 'Thanks counted together today'),
  value: tt(`${total(s)} 個`, `${total(s)}`),
});
const comfortTitle = (s: StagedState<GratitudeData>) => (s.data.pack === 'church' ? tt('恩典夠用', 'Grace is enough') : tt('送一句鼓勵', 'Send some encouragement'));

export const gratitude = staged<GratitudeData>({
  id: 'gratitude',
  name: tt('數算恩典', 'Count Your Blessings'),
  desc: tt(
    '每輪寫下一件值得感恩的事，一起數算今天的恩典；最後每人寫一句鼓勵，匿名送給正在難處中的人。',
    'Each round, write down something you’re thankful for and count blessings together. Finally, everyone writes an anonymous word of encouragement for someone going through a hard time.',
  ),
  minPlayers: 2,
  maxPlayers: 12,
  bots: false,
  ranked: false,
  setup(_players, ctx, o) {
    const pack: GratitudePack = o.pack === 'church' ? 'church' : 'general';
    const n = typeof o.rounds === 'number' && Number.isFinite(o.rounds) ? Math.max(1, Math.min(Math.floor(o.rounds), 6)) : 3;
    const prompts = shuffle(GRATITUDE_PROMPTS[pack], ctx.rng).slice(0, n);
    const steps = [...prompts.map((_, i) => ({ kind: 'share', reveal: true, i })), { kind: 'comfort', reveal: true }];
    return { steps, data: { pack, prompts, shares: {}, comfort: [] } };
  },
  expected: (s) => ids(s),
  accept: (_s, _st, _pid, v) => cleanText(v, MAX),
  onClose(s, st, ctx) {
    const list = Object.entries(s.inputs[s.step]).map(([pid, text]) => ({ pid, text: text as string }));
    if (st.kind === 'share') return { ...s, data: { ...s.data, shares: { ...s.data.shares, [st.i]: list } } };
    return { ...s, data: { ...s.data, comfort: shuffle(list.map((x) => x.text), ctx.rng) } };
  },
  viewInput(s, st, pid) {
    const mine = pid ? s.inputs[s.step][pid] ?? null : null;
    const wait = tt('等其他人寫完…', 'Waiting for others…');
    if (st.kind === 'share') {
      return {
        title: s.data.pack === 'church' ? tt('數算恩典', 'Count your blessings') : tt('感恩時刻', 'Gratitude moment'),
        prompt: s.data.prompts[st.i],
        context: s.phase === 'input' && total(s) > 0 ? [counter(s)] : [],
        input: { kind: 'text', max: MAX, placeholder: tt('寫下一件具體的事（最多 60 字）', 'Write one specific thing (up to 60 characters)'), mine },
        wait,
      };
    }
    return {
      title: comfortTitle(s),
      prompt: tt('寫一句話，送給正在難處中的人。公布時不會顯示是誰寫的。', 'Write a line for someone going through a hard time. It will be shown without your name.'),
      input: { kind: 'text', max: MAX, placeholder: tt('例如：你不是一個人，我們一起走。', 'e.g. You’re not alone. We’ll walk this together.'), mine },
      wait,
    };
  },
  viewReveal(s, st, pid): Block[] {
    if (st.kind === 'share') {
      const list = s.data.shares[st.i] ?? [];
      return [counter(s), { t: 'rows', rows: list.map((x) => ({ pids: [x.pid], text: x.text, mine: x.pid === pid })) }];
    }
    return [
      { t: 'rows', rows: s.data.comfort.map((text) => ({ text })) },
      { t: 'note', text: tt('如果其中一句正好是你需要的，把它帶回家。', 'If one of these is what you needed, take it home with you.') },
    ];
  },
  viewSummary(s) {
    const blocks: Block[] = [
      counter(s),
      { t: 'note', text: tt('今晚睡前，再數算一件今天的恩典；明天把一句鼓勵送給需要的人。', 'Before bed tonight, count one more blessing. Tomorrow, pass a word of encouragement to someone who needs it.') },
    ];
    if (s.data.pack === 'church') blocks.push({ t: 'note', text: tt('「我的恩典夠你用的。」（哥林多後書 12:9）', '“My grace is sufficient for you.” (2 Corinthians 12:9)') });
    return blocks;
  },
  progress: (s, st) => (st.kind === 'share' ? { i: (st.i as number) + 1, n: s.data.prompts.length } : null),
});
