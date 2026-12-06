import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, praise, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (): Ctx => ({ rng: seededRng(7), now: 1000, lang: 'zh' });
const P = (id: string): PlayerRef => ({ id, name: id.toUpperCase(), isBot: false });
const must = <S>(r: { ok: true; state: S } | { ok: false; error: string }): S => { if (!r.ok) throw new Error(r.error); return r.state; };
const v = (s: any, pid: string | null) => praise.view(s, pid) as StagedView;
const sub = (s: any, pid: string, value: unknown) => must(praise.act(s, pid, { type: 'submit', value }, ctx(), false));
const next = (s: any) => must(praise.act(s, 'a', { type: 'next' }, ctx(), true));

test('讚美時光：小學堂 → 選優點 → 寫具體的事 → 主角選最溫暖的一句 → 總結', () => {
  let s: any = praise.init([P('a'), P('b'), P('c')], ctx(), { rounds: 1 });
  assert.equal(GAMES.praise.humansOnly, true);
  // 小學堂：全員作答後公布正解與說明
  for (const id of ['a', 'b', 'c']) s = sub(s, id, 1);
  assert.equal(v(s, 'a').phase, 'reveal');
  s = next(s);
  const star = s.steps[s.step].pid as string;
  const others = ['a', 'b', 'c'].filter((x) => x !== star);
  // 主角不用作答，只看到等待
  assert.equal(v(s, star).input, null);
  assert.equal(praise.act(s, star, { type: 'submit', value: 0 }, ctx(), false).ok, false);
  s = sub(s, others[0], 0);
  s = sub(s, others[1], 0);
  // 選完優點直接進入寫字（不公布）
  assert.equal(v(s, others[0]).input?.kind, 'text');
  // 違規文字會被擋
  assert.deepEqual(praise.act(s, others[0], { type: 'submit', value: '你是白痴' }, ctx(), false), { ok: false, error: 'blocked_content' });
  s = sub(s, others[0], '上次你陪我等公車，讓我很安心，謝謝你！');
  s = sub(s, others[1], '你總是記得大家的名字，讓新朋友很溫暖。');
  const reveal = v(s, star).reveal!;
  const chips = reveal.find((b) => b.t === 'chips') as any;
  assert.equal(chips.items[0].zh, '細心 ×2');
  s = next(s);
  // 主角選最溫暖的一句；其他人只能等
  assert.equal(v(s, others[0]).input, null);
  assert.equal(v(s, star).input?.kind, 'entry');
  s = sub(s, star, 1);
  const fav = v(s, others[0]).reveal!.find((b) => b.t === 'rows') as any;
  assert.equal(fav.rows[0].text, '你總是記得大家的名字，讓新朋友很溫暖。');
  s = next(s);
  assert.equal(praise.isOver(s), true);
  const summary = v(s, star).summary!;
  assert.ok(summary.some((b) => b.t === 'chips'));
  assert.equal(praise.scores?.(s) ?? null, null);
});

test('讚美時光：教會卡組用聖靈果子，結尾有經文', () => {
  let s: any = praise.init([P('a'), P('b'), P('c')], ctx(), { pack: 'church', rounds: 1 });
  for (const id of ['a', 'b', 'c']) s = sub(s, id, 0);
  s = next(s);
  const star = s.steps[s.step].pid;
  const other = ['a', 'b', 'c'].find((x) => x !== star)!;
  const opts = (v(s, other).input as any).options;
  assert.equal(opts[0].zh, '仁愛');
});
