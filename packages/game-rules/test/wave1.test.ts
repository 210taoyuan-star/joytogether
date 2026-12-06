import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, caption, couple, dateDice, estimate, estimatePoints, festQuiz, knowMe, majority, pairs, seededRng, story, twoTruths, values, whoMost } from '../src/index.ts';
import type { Ctx, GameDef, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (seed = 1): Ctx => ({ rng: seededRng(seed), now: 1000, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const [A, B, C, D] = ['a', 'b', 'c', 'd'].map((x) => P(x));
const BOT = P('bot', true);

function must<S>(r: { ok: true; state: S } | { ok: false; error: string }): S {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}
const sub = <S>(g: GameDef<S>, s: S, pid: string, value: unknown) => must(g.act(s, pid, { type: 'submit', value }, ctx(), false));
const host = <S>(g: GameDef<S>, s: S, type: 'next' | 'close') => must(g.act(s, 'a', { type }, ctx(), true));
const view = <S>(g: GameDef<S>, s: S, pid: string | null) => g.view(s, pid) as StagedView;

test('多數派：全員作答後自動公布，多數派得分', () => {
  let s = majority.init([A, B, C], ctx(), { rounds: 3 });
  s = sub(majority, s, 'a', 0);
  s = sub(majority, s, 'b', 0);
  assert.equal(view(majority, s, 'a').phase, 'input');
  s = sub(majority, s, 'c', 1);
  assert.equal(view(majority, s, 'a').phase, 'reveal');
  assert.deepEqual(majority.scores!(s), { a: 1, b: 1 });
  assert.deepEqual(majority.act(s, 'b', { type: 'next' }, ctx(), false), { ok: false, error: 'host_only' });
});

test('誰最可能：不能投自己，公布時不洩漏誰投給誰', () => {
  let s = whoMost.init([A, B, C], ctx(), {});
  assert.deepEqual(whoMost.act(s, 'a', { type: 'submit', value: 'a' }, ctx(), false), { ok: false, error: 'bad_choice' });
  s = sub(whoMost, s, 'a', 'b');
  s = sub(whoMost, s, 'b', 'c');
  s = sub(whoMost, s, 'c', 'b');
  const v = view(whoMost, s, 'c');
  assert.equal(v.phase, 'reveal');
  const text = JSON.stringify(v);
  assert.ok(text.includes('"pids":["b"]'));
  assert.ok(!text.includes('"a"'), 'voter a must not appear');
  assert.equal(whoMost.scores!(s), null, '不計分的遊戲不進排名');
});

test('二真一假：假話在公布前不外流，猜中與騙過都得分', () => {
  let s = twoTruths.init([A, B, C], ctx(2), {});
  const st = (pid: string, lie: number) => ({ texts: [`${pid}1`, `${pid}2`, `${pid}3`], lie });
  s = sub(twoTruths, s, 'a', st('a', 2));
  s = sub(twoTruths, s, 'b', st('b', 0));
  s = sub(twoTruths, s, 'c', st('c', 1));
  const v = view(twoTruths, s, 'a');
  const subject = v.focus!;
  assert.ok(!JSON.stringify(view(twoTruths, s, subject === 'a' ? 'b' : 'a')).includes('"lie"'));
  assert.equal(view(twoTruths, s, subject).input, null, '主角不能猜自己');
  const guessers = ['a', 'b', 'c'].filter((x) => x !== subject);
  const lie = { a: 2, b: 0, c: 1 }[subject as 'a' | 'b' | 'c'];
  s = sub(twoTruths, s, guessers[0], lie);
  s = sub(twoTruths, s, guessers[1], (lie + 1) % 3);
  assert.equal(view(twoTruths, s, 'a').phase, 'reveal');
  assert.equal(s.scores[guessers[0]], 1);
  assert.equal(s.scores[subject], 1);
});

test('二真一假：句子要三句且不能是空白', () => {
  const s = twoTruths.init([A, B, C], ctx(), {});
  assert.equal(twoTruths.act(s, 'a', { type: 'submit', value: { texts: ['x', ' ', 'y'], lie: 0 } }, ctx(), false).ok, false);
  assert.equal(twoTruths.act(s, 'a', { type: 'submit', value: { texts: ['x', 'y'], lie: 0 } }, ctx(), false).ok, false);
});

test('估估看：計分依誤差倍數', () => {
  assert.equal(estimatePoints(100, 100), 10);
  assert.equal(estimatePoints(200, 100), 5);
  assert.equal(estimatePoints(400, 100), 0);
  assert.equal(estimatePoints(0, 100), 0);
  let s = estimate.init([A, BOT], ctx(), { rounds: 3 });
  const move = estimate.botAction!(s, 'bot', ctx(5));
  assert.ok(move && typeof (move as { value: number }).value === 'number');
  assert.equal(estimate.act(s, 'a', { type: 'submit', value: -3 }, ctx(), false).ok, false);
  s = sub(estimate, s, 'a', s.data.qs[0].answer);
  assert.equal(s.scores.a, undefined, '還沒收卷不計分');
  s = sub(estimate, s, 'bot', 1);
  assert.equal(s.scores.a, 10);
});

test('神標題：投票時看不到作者，也不能投自己', () => {
  let s = caption.init([A, B, C], ctx(3), { rounds: 1 });
  s = sub(caption, s, 'a', '標題A');
  s = sub(caption, s, 'b', '標題B');
  s = sub(caption, s, 'c', '標題C');
  const v = view(caption, s, 'a');
  assert.equal(v.input?.kind, 'entry');
  const entries = (v.input as { entries: { id: number; text: string }[] }).entries;
  assert.equal(entries.length, 2);
  assert.ok(!JSON.stringify(v).includes('"pid"'));
  const own = s.data.entries[0].findIndex((e) => e.pid === 'a');
  assert.equal(caption.act(s, 'a', { type: 'submit', value: own }, ctx(), false).ok, false);
  const target = (pid: string) => s.data.entries[0].findIndex((e) => e.pid === pid);
  s = sub(caption, s, 'a', target('b'));
  s = sub(caption, s, 'b', target('c'));
  s = sub(caption, s, 'c', target('b'));
  assert.equal(s.scores.b, 2);
});

test('故事接龍：只有輪到的人能寫，秘密詞只給本人', () => {
  let s = story.init([A, B, C], ctx(4), { rounds: 1 });
  const first = s.steps[0].pid as string;
  const other = ['a', 'b', 'c'].find((x) => x !== first)!;
  assert.deepEqual(story.act(s, other, { type: 'submit', value: '搶答' }, ctx(), false), { ok: false, error: 'not_your_turn' });
  const myWord = JSON.stringify(view(story, s, other).context);
  const firstWord = JSON.stringify(view(story, s, first).context);
  assert.notEqual(myWord, firstWord);
  for (const st of s.steps.filter((x) => x.kind === 'turn')) s = sub(story, s, st.pid, `${st.pid} 的一句`);
  assert.equal(view(story, s, 'a').input?.kind, 'match');
  for (const g of ['a', 'b', 'c']) {
    const map = Object.fromEntries(['a', 'b', 'c'].filter((x) => x !== g).map((t) => [t, s.data.pool.indexOf(s.data.assigned[t])]));
    s = sub(story, s, g, map);
  }
  assert.equal(view(story, s, 'a').phase, 'reveal');
  assert.deepEqual(story.scores!(s), { a: 2, b: 2, c: 2 });
});

test('家人懂我嗎：猜中主角答案得分，主角離開就跳過', () => {
  let s = knowMe.init([A, B, C], ctx(), { rounds: 3 });
  const subject = s.steps[0].subject as string;
  s = sub(knowMe, s, subject, 1);
  const others = ['a', 'b', 'c'].filter((x) => x !== subject);
  s = sub(knowMe, s, others[0], 1);
  s = sub(knowMe, s, others[1], 0);
  assert.equal(s.scores[others[0]], 1);
  assert.equal(s.scores[others[1]], undefined);
  s = host(knowMe, s, 'next');
  const next = s.steps[s.step].subject as string;
  s = knowMe.onPlayerLeft!(s, next);
  assert.notEqual(s.steps[s.step].subject, next);
});

test('價值卡：要選滿且不重複，個人排序只給本人', () => {
  let s = values.init([A, B], ctx(), { deck: 'church', pick: 5 });
  assert.equal(values.act(s, 'a', { type: 'submit', value: [0, 1, 2] }, ctx(), false).ok, false);
  assert.equal(values.act(s, 'a', { type: 'submit', value: [0, 0, 1, 2, 3] }, ctx(), false).ok, false);
  s = sub(values, s, 'a', [0, 1, 2, 3, 4]);
  s = sub(values, s, 'b', [5, 1, 2, 3, 4]);
  assert.ok(values.isOver(s));
  const va = JSON.stringify(view(values, s, 'a'));
  const vb = JSON.stringify(view(values, s, 'b'));
  assert.ok(va.includes('只有你看得到'));
  assert.notEqual(va, vb);
});

test('默契拍檔：單數人時最後一組三人，同答案兩人都得分', () => {
  let s = pairs.init([A, B, C], ctx(), { rounds: 3 });
  assert.equal(s.data.groups.length, 1);
  assert.equal(s.data.groups[0].length, 3);
  s = sub(pairs, s, 'a', 0);
  s = sub(pairs, s, 'b', 0);
  s = sub(pairs, s, 'c', 1);
  assert.deepEqual(s.scores, { a: 1, b: 1 });
});

test('知識問答：聖經題庫可選，AI 只在作答階段出手', () => {
  const s = festQuiz.init([A, BOT], ctx(), { pack: 'bible', rounds: 3 });
  assert.equal(s.steps.length, 3);
  assert.ok(festQuiz.botAction!(s, 'bot', ctx()));
  assert.equal(festQuiz.botAction!(s, 'a', ctx()), null);
});

test('雙人版：猜中對方的答案才得分', () => {
  let s = couple.init([A, B], ctx(), {});
  s = sub(couple, s, 'a', [0, 1]);
  s = sub(couple, s, 'b', [1, 2]);
  assert.deepEqual(s.scores, { a: 1 });
});

test('只限真人的遊戲：AI 玩家不會被排進去', () => {
  const s = whoMost.init([A, B, C, BOT], ctx(), {});
  assert.deepEqual(s.players.map((p) => p.id), ['a', 'b', 'c']);
  assert.equal(GAMES.whoMost.humansOnly, true);
  assert.equal(GAMES.majority.humansOnly, false);
});

test('約會骰子：每人每次只能重擲一顆', () => {
  let s = dateDice.init([A, B], ctx(), {});
  assert.equal(dateDice.act(s, 'a', { type: 'reroll', die: 0 }, ctx(), false).ok, false);
  s = must(dateDice.act(s, 'a', { type: 'roll' }, ctx(), false));
  s = must(dateDice.act(s, 'a', { type: 'reroll', die: 1 }, ctx(), false));
  assert.deepEqual(dateDice.act(s, 'a', { type: 'reroll', die: 2 }, ctx(), false), { ok: false, error: 'already_rerolled' });
  s = must(dateDice.act(s, 'b', { type: 'reroll', die: 2 }, ctx(), false));
  s = must(dateDice.act(s, 'b', { type: 'save' }, ctx(), false));
  assert.equal(s.saved.length, 1);
});

test('主持人可以不等最後一人直接收卷', () => {
  let s = majority.init([A, B, C], ctx(), { rounds: 3 });
  s = sub(majority, s, 'a', 0);
  s = host(majority, s, 'close');
  assert.equal(view(majority, s, 'a').phase, 'reveal');
  assert.deepEqual(majority.scores!(s), { a: 1 });
});

test('本場排名：同分同名次，玩家看得到完整排名', () => {
  let s = majority.init([A, B, C, D], ctx(), { rounds: 3 });
  for (let r = 0; r < 3; r++) {
    for (const [pid, c] of [['a', 0], ['b', 0], ['c', 1], ['d', r === 0 ? 0 : 1]] as const) s = sub(majority, s, pid, c);
    s = host(majority, s, 'next');
  }
  const v = view(majority, s, 'c');
  assert.equal(v.phase, 'summary');
  const sb = v.summary!.find((b) => b.t === 'scores') as Extract<NonNullable<StagedView['summary']>[number], { t: 'scores' }>;
  assert.equal(sb.rows.length, 4);
  assert.equal(sb.rows[0].rank, 1);
  assert.ok(sb.mine && sb.mine.of === 4);
});
