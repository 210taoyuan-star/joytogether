// 心中刻度（刻度猜心類，原創）：一把兩端相反的尺，出題人看到祕密刻度 1–100，
// 只用一句短提示讓大家猜。猜得越近分數越高；出題人拿猜題者的平均分，鼓勵給好提示。
// 出題人由真人輪流；AI 玩家只猜，不出題。
import type { Text } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { addScore, cleanText, has, ids, scoreBlock, staged, type Block, type StagedState } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

/** 左端＝1，右端＝100。 */
export const SPECTRUMS: [Text, Text][] = [
  [tt('冷門', 'Niche'), tt('熱門', 'Popular')],
  [tt('便宜', 'Cheap'), tt('昂貴', 'Expensive')],
  [tt('小孩最愛', 'Kids love it'), tt('大人最愛', 'Adults love it')],
  [tt('超安靜', 'Very quiet'), tt('超吵', 'Very loud')],
  [tt('很健康', 'Very healthy'), tt('很不健康', 'Very unhealthy')],
  [tt('超簡單', 'Super easy'), tt('超困難', 'Super hard')],
  [tt('無聊', 'Boring'), tt('刺激', 'Thrilling')],
  [tt('古早味', 'Old-school'), tt('很新潮', 'Trendy')],
  [tt('隨處可見', 'Everywhere'), tt('超稀有', 'Super rare')],
  [tt('很危險', 'Dangerous'), tt('很安全', 'Safe')],
  [tt('很軟', 'Soft'), tt('很硬', 'Hard')],
  [tt('適合早餐', 'Breakfast food'), tt('適合宵夜', 'Late-night snack')],
  [tt('一個人做', 'Do alone'), tt('一群人做', 'Do in a group')],
  [tt('沒用的超能力', 'Useless superpower'), tt('超強的超能力', 'Amazing superpower')],
  [tt('很快就忘', 'Forgettable'), tt('一輩子難忘', 'Unforgettable')],
  [tt('可愛', 'Cute'), tt('可怕', 'Scary')],
  [tt('浪費時間', 'Waste of time'), tt('很值得', 'Totally worth it')],
  [tt('很台', 'Very Taiwanese'), tt('很國外', 'Very foreign')],
  [tt('夏天', 'Summer thing'), tt('冬天', 'Winter thing')],
  [tt('很好畫', 'Easy to draw'), tt('很難畫', 'Hard to draw')],
];

/** 距離 → 分數。 */
export function spectrumPoints(target: number, guess: number): number {
  const d = Math.abs(target - guess);
  return d <= 5 ? 4 : d <= 10 ? 3 : d <= 20 ? 2 : d <= 30 ? 1 : 0;
}

interface SpectrumData {
  rounds: { pair: number; target: number; giver: string }[];
  clue: Record<number, string>;
}

const nameOf = (s: StagedState<SpectrumData>, pid: string) => s.players.find((p) => p.id === pid)?.name ?? '';
const scale = (s: StagedState<SpectrumData>, i: number): Text => {
  const [l, r] = SPECTRUMS[s.data.rounds[i].pair];
  return tt(`1 ${l.zh} ◀━━━━━━▶ ${r.zh} 100`, `1 ${l.en} ◀━━━━━━▶ ${r.en} 100`);
};

export const spectrum = staged<SpectrumData>({
  id: 'spectrum',
  name: tt('心中刻度', 'Mind Scale'),
  desc: tt(
    '出題人看到一把尺上的祕密刻度，只能用一句提示。大家猜 1–100 的數字，越接近分數越高；出題人拿大家的平均分。',
    'The clue giver sees a secret spot on a scale and gives one short clue. Everyone guesses 1–100; closer scores more. The giver earns the average.',
  ),
  minPlayers: 2,
  maxPlayers: 200,
  bots: true,
  setup(players, ctx, o) {
    const humans = players.filter((p) => !p.isBot).map((p) => p.id);
    const n = typeof o.rounds === 'number' && Number.isFinite(o.rounds) ? Math.max(1, Math.min(Math.floor(o.rounds), 15)) : Math.min(Math.max(humans.length, 3), 6);
    const pairs = shuffle(SPECTRUMS.map((_, i) => i), ctx.rng);
    const givers = shuffle(humans, ctx.rng);
    const rounds = Array.from({ length: n }, (_, i) => ({ pair: pairs[i % pairs.length], target: randInt(ctx.rng, 1, 100), giver: givers[i % givers.length] }));
    const steps = rounds.flatMap((_, i) => [
      { kind: 'clue', reveal: false, i },
      { kind: 'guess', reveal: true, i },
    ]);
    return { steps, data: { rounds, clue: {} } };
  },
  expected: (s, st) => {
    const g = s.data.rounds[st.i].giver;
    return st.kind === 'clue' ? [g] : ids(s).filter((id) => id !== g);
  },
  skip: (s, st) => !has(s, s.data.rounds[st.i].giver) || (st.kind === 'guess' && !s.data.clue[st.i]),
  accept(_s, st, _pid, v) {
    if (st.kind === 'clue') return cleanText(v, 20);
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 100 ? v : undefined;
  },
  onClose(s, st) {
    if (st.kind === 'clue') {
      const c = s.inputs[s.step][s.data.rounds[st.i].giver];
      return typeof c === 'string' ? { ...s, data: { ...s.data, clue: { ...s.data.clue, [st.i]: c } } } : s;
    }
    const r = s.data.rounds[st.i];
    let scores = s.scores;
    const pts = Object.entries(s.inputs[s.step]).map(([pid, g]) => [pid, spectrumPoints(r.target, g as number)] as const);
    for (const [pid, p] of pts) scores = addScore(scores, pid, p);
    if (pts.length) scores = addScore(scores, r.giver, Math.round(pts.reduce((a, [, p]) => a + p, 0) / pts.length));
    return { ...s, scores };
  },
  bot(s, st, _id, ctx) {
    const t = s.data.rounds[st.i].target;
    return Math.max(1, Math.min(100, t + randInt(ctx.rng, -25, 25)));
  },
  viewInput(s, st, pid) {
    const r = s.data.rounds[st.i];
    const giverName = nameOf(s, r.giver);
    if (st.kind === 'clue') {
      if (pid === r.giver) {
        return {
          title: tt('你是出題人', 'You give the clue'),
          prompt: scale(s, st.i),
          context: [{ t: 'answer', label: tt('祕密刻度（只有你看得到）', 'Secret spot (only you can see it)'), value: String(r.target) }],
          input: { kind: 'text', max: 20, placeholder: tt('用一個詞或一句短語，讓大家猜到這個刻度', 'One word or short phrase that points to this spot'), mine: s.inputs[s.step][pid] ?? null },
        };
      }
      return { title: tt(`${giverName} 正在想提示`, `${giverName} is thinking of a clue`), prompt: scale(s, st.i), input: null, wait: tt('等出題人寫提示…', 'Waiting for the clue…') };
    }
    const clue = s.data.clue[st.i] ?? '';
    if (s.phase !== 'input') return { title: tt(`${giverName} 的提示：「${clue}」`, `${giverName}’s clue: “${clue}”`), prompt: scale(s, st.i), input: null };
    if (pid === r.giver) {
      return {
        title: tt('大家正在猜', 'Everyone is guessing'),
        prompt: scale(s, st.i),
        context: [{ t: 'answer', label: tt('你的提示', 'Your clue'), value: clue }, { t: 'answer', label: tt('祕密刻度', 'Secret spot'), value: String(r.target) }],
        input: null,
        wait: tt('等大家猜…', 'Waiting for guesses…'),
      };
    }
    return {
      title: tt(`${giverName} 的提示：「${clue}」`, `${giverName}’s clue: “${clue}”`),
      prompt: scale(s, st.i),
      context: [{ t: 'note', text: tt('猜一個 1–100 的數字：越靠左越接近 1，越靠右越接近 100。', 'Guess 1–100: left end is 1, right end is 100.') }],
      input: { kind: 'number', mine: pid ? s.inputs[s.step][pid] ?? null : null },
      wait: tt('等其他人猜…', 'Waiting for others…'),
    };
  },
  viewReveal(s, st, pid): Block[] {
    const r = s.data.rounds[st.i];
    const rows = Object.entries(s.inputs[s.step] as Record<string, number>)
      .map(([id, g]) => ({ id, g, p: spectrumPoints(r.target, g) }))
      .sort((a, b) => Math.abs(a.g - r.target) - Math.abs(b.g - r.target))
      .map(({ id, g, p }) => ({ pids: [id], text: tt(`猜 ${g}`, `Guessed ${g}`), value: tt(`+${p}`, `+${p}`), good: p >= 3, mine: id === pid }));
    const avg = rows.length ? Math.round(Object.values(s.inputs[s.step] as Record<string, number>).reduce((a, g) => a + spectrumPoints(r.target, g), 0) / rows.length) : 0;
    return [
      { t: 'answer', label: tt('祕密刻度', 'The secret spot'), value: String(r.target) },
      { t: 'rows', rows },
      { t: 'note', text: tt(`出題人 ${nameOf(s, r.giver)} 得到大家的平均 +${avg}。差 5 以內 +4、10 以內 +3、20 以內 +2、30 以內 +1。`, `Clue giver ${nameOf(s, r.giver)} gets the average: +${avg}. Within 5: +4, 10: +3, 20: +2, 30: +1.`) },
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid), { t: 'note', text: tt('好提示的祕訣：想一個大家都有共同印象的東西。', 'Tip: a good clue is something everyone pictures the same way.') }],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.rounds.length }),
});
