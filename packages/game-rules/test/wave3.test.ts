import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAMES, GAME_GROUPS, auction, bingo, hotPotato, charades, clueHunt, happiness, heartCards, loveConnect, makeMath, mathRush, seededRng, taboo, undercover, AUCTION_BUDGET,
} from '../src/index.ts';
import type { Ctx, GameDef, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (seed = 1, now = 1000): Ctx => ({ rng: seededRng(seed), now, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const [A, B, C, D] = ['a', 'b', 'c', 'd'].map((x) => P(x));

function must<S>(r: { ok: true; state: S } | { ok: false; error: string }): S {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}
const sub = <S>(g: GameDef<S>, s: S, pid: string, value: unknown, c = ctx()) => must(g.act(s, pid, { type: 'submit', value }, c, false));
const next = <S>(g: GameDef<S>, s: S) => must(g.act(s, 'a', { type: 'next' }, ctx(), true));
const view = <S>(g: GameDef<S>, s: S, pid: string | null) => g.view(s, pid) as StagedView;

test('第三波：每個遊戲都在分類裡、都能開局', () => {
  const listed = new Set(GAME_GROUPS.flatMap((g) => g.ids));
  for (const id of Object.keys(GAMES)) assert.ok(listed.has(id as never), `${id} 沒有分類`);
  for (const g of Object.values(GAMES)) {
    const n = Math.max(g.minPlayers, Math.min(4, g.maxPlayers));
    const s = g.init([A, B, C, D].slice(0, n), ctx(), {});
    assert.ok(g.view(s, 'a') !== undefined, g.id);
  }
});

test('真心話卡片：寫完才公布，公布時看到大家的回答', () => {
  let s = heartCards.init([A, B], ctx(), { pack: 'deep', rounds: 2 });
  s = sub(heartCards, s, 'a', '我的回答');
  assert.equal(view(heartCards, s, 'b').reveal, null);
  s = sub(heartCards, s, 'b', '他的回答');
  const r = view(heartCards, s, 'a').reveal!;
  assert.deepEqual((r[0] as any).lines.map((l: any) => l.text), ['我的回答', '他的回答']);
});

test('幸福拼圖：要選滿 3 塊且不重複', () => {
  const s = happiness.init([A], ctx(), {});
  assert.equal(happiness.act(s, 'a', { type: 'submit', value: [1, 1, 2] }, ctx(), false).ok, false);
  assert.equal(sub(happiness, s, 'a', [0, 3, 5]).phase, 'reveal');
});

test('愛的連結測驗：只限兩人，猜中對方才得分', () => {
  assert.equal(loveConnect.maxPlayers, 2);
  let s = loveConnect.init([A, B], ctx(), { rounds: 3 });
  s = sub(loveConnect, s, 'a', [0, 1]);
  s = sub(loveConnect, s, 'b', [1, 3]);
  assert.deepEqual(s.scores, { a: 1 });
});

test('數學快手：答案正確、選項不重複，每場題目不同', () => {
  for (const q of makeMath(seededRng(3), 12)) {
    const [a, op, b] = q.q.zh.split(' ');
    const x = Number(a), y = Number(b);
    const ans = op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : x / y;
    assert.equal(Number(q.options[q.answer].zh), ans);
    assert.equal(new Set(q.options.map((o) => o.zh)).size, q.options.length);
  }
  const s1 = mathRush.init([A], ctx(1), {});
  const s2 = mathRush.init([A], ctx(2), {});
  assert.notDeepEqual(view(mathRush, s1, 'a').prompt, view(mathRush, s2, 'a').prompt);
});

test('誰是臥底：只看到自己的詞，描述不能說出詞，抓到臥底平民得分', () => {
  let s = undercover.init([A, B, C, D], ctx(5), { rounds: 1 });
  const r = s.data.rounds[0];
  const words = ['a', 'b', 'c', 'd'].map((id) => (view(undercover, s, id).context[0] as any).items[0].zh);
  assert.equal(new Set(words).size, 2);
  assert.equal(view(undercover, s, null).context.length, 0);
  const myWord = words[0];
  assert.equal(undercover.act(s, 'a', { type: 'submit', value: `就是${myWord}` }, ctx(), false).ok, false);
  for (const id of ['a', 'b', 'c', 'd']) s = sub(undercover, s, id, `${id} 的描述`);
  s = next(undercover, s);
  const civ = ['a', 'b', 'c', 'd'].filter((id) => id !== r.under);
  for (const id of ['a', 'b', 'c', 'd']) s = sub(undercover, s, id, id === r.under ? civ[0] : r.under);
  for (const id of civ) assert.equal(s.scores[id], 1);
  assert.equal(s.scores[r.under] ?? 0, 0);
});

test('禁忌詞／比手畫腳：只有表演者看得到題目，選猜中的人兩人各 +1', () => {
  for (const g of [taboo, charades]) {
    let s = g.init([A, B, C], ctx(), {});
    const performer = s.steps[0].pid as string;
    const other = ['a', 'b', 'c'].find((id) => id !== performer)!;
    assert.equal(view(g, s, other).input, null);
    assert.notEqual(view(g, s, other).prompt, s.data.cards[0].word);
    assert.deepEqual(view(g, s, performer).prompt, s.data.cards[0].word);
    const opts = (view(g, s, performer).input as any).options;
    const pick = opts.indexOf(other);
    s = sub(g, s, performer, pick);
    assert.equal(s.scores[performer], 1);
    assert.equal(s.scores[other], 1);
  }
});

test('燙手山芋：燙手時間不外流，超過時間才按就燙到', () => {
  let s = hotPotato.init([A, B, C], ctx(), { rounds: 1 });
  const first = s.data.holder[0];
  assert.ok(!JSON.stringify(hotPotato.view(s, 'a')).includes('fuse'));
  s = sub(hotPotato, s, first, 0, ctx(1, 0));
  const second = s.data.holder[0];
  assert.notEqual(second, first);
  assert.equal(hotPotato.act(s, first, { type: 'submit', value: 0 }, ctx(), false).ok, false);
  s = sub(hotPotato, s, second, 0, ctx(1, 10 * 60_000));
  assert.equal(s.data.boomed[0], second);
  assert.equal(s.phase, 'reveal');
});

test('價值拍賣會：不能超過預算，最高價得標並扣款，平手都得標', () => {
  let s = auction.init([A, B], ctx(), { rounds: 3 });
  assert.equal(auction.act(s, 'a', { type: 'submit', value: AUCTION_BUDGET + 1 }, ctx(), false).ok, false);
  s = sub(auction, s, 'a', 60);
  s = sub(auction, s, 'b', 30);
  assert.deepEqual(s.data.results[0].winners, ['a']);
  s = next(auction, s);
  assert.equal(auction.act(s, 'a', { type: 'submit', value: 41 }, ctx(), false).ok, false);
  s = sub(auction, s, 'a', 40);
  s = sub(auction, s, 'b', 40);
  assert.deepEqual(s.data.results[1].winners.sort(), ['a', 'b']);
  assert.equal(s.data.spent.a, 100);
});

test('找人賓果：不能填自己、同一人只能用一次，連成一線就宣告', () => {
  const ps = ['a', 'b', 'c', 'd', 'e'].map((x) => P(x));
  let s = bingo.init(ps, ctx(), {});
  assert.equal(bingo.act(s, 'a', { type: 'mark', cell: 0, who: 'a' }, ctx(), false).ok, false);
  s = must(bingo.act(s, 'a', { type: 'mark', cell: 0, who: 'b' }, ctx(), false));
  assert.equal(bingo.act(s, 'a', { type: 'mark', cell: 1, who: 'b' }, ctx(), false).ok, false);
  for (const [cell, who] of [[1, 'c'], [2, 'd'], [3, 'e']] as const) s = must(bingo.act(s, 'a', { type: 'mark', cell, who }, ctx(), false));
  assert.deepEqual(s.bingos.map((b) => b.pid), ['a']);
  assert.equal((bingo.view(s, 'b') as any).card.filter((c: any) => c.who).length, 0);
});

test('線索尋寶：家庭與聖誕詞庫；顏色只有隊長看得到', () => {
  const s = clueHunt.init([A, B, C, D], ctx(), { deck: 'christmas' });
  assert.equal(s.data.deck, 'christmas');
  const cap = s.data.captains.red;
  const mate = ['a', 'b', 'c', 'd'].find((id) => s.data.teams[id] === 'red' && id !== cap)!;
  const board = (pid: string) => (view(clueHunt, s, pid).context[0] as any).cells;
  assert.ok(board(cap).every((c: any) => c.color));
  assert.ok(board(mate).every((c: any) => c.color === null));
});
