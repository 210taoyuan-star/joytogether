import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, GAME_GROUPS, gratitude, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (): Ctx => ({ rng: seededRng(3), now: 1000, lang: 'zh' });
const P = (id: string): PlayerRef => ({ id, name: id.toUpperCase(), isBot: false });
const must = <S>(r: { ok: true; state: S } | { ok: false; error: string }): S => { if (!r.ok) throw new Error(r.error); return r.state; };
const v = (s: any, pid: string | null) => gratitude.view(s, pid) as StagedView;
const sub = (s: any, pid: string, value: unknown) => must(gratitude.act(s, pid, { type: 'submit', value }, ctx(), false));
const next = (s: any) => must(gratitude.act(s, 'a', { type: 'next' }, ctx(), true));

test('數算恩典：每輪分享並累計恩典數，最後匿名送鼓勵', () => {
  assert.equal(GAMES.gratitude.humansOnly, true);
  assert.ok(GAME_GROUPS.some((g) => g.ids.includes('gratitude') && g.ids.includes('praise')));
  let s: any = gratitude.init([P('a'), P('b')], ctx(), { rounds: 2, pack: 'church' });
  s = sub(s, 'a', '今天公車剛好等到');
  s = sub(s, 'b', '媽媽的電話');
  let r = v(s, 'a').reveal!;
  assert.equal((r[0] as any).value.zh, '2 個');
  s = next(s);
  s = sub(s, 'a', '同事幫我分擔工作');
  // 違規文字會被擋
  assert.deepEqual(gratitude.act(s, 'b', { type: 'submit', value: '感謝毒品' }, ctx(), false), { ok: false, error: 'blocked_content' });
  s = sub(s, 'b', '小組的禱告');
  assert.equal((v(s, 'b').reveal![0] as any).value.zh, '4 個');
  s = next(s);
  assert.equal((v(s, 'a').title as any).zh, '恩典夠用');
  s = sub(s, 'a', '你不是一個人，我們一起走。');
  s = sub(s, 'b', '神看見你的眼淚。');
  const rows = (v(s, 'a').reveal![0] as any).rows;
  assert.equal(rows.length, 2);
  assert.ok(rows.every((x: any) => x.pids === undefined), '鼓勵要匿名');
  s = next(s);
  assert.equal(gratitude.isOver(s), true);
  const sum = v(s, 'a').summary!;
  assert.ok(sum.some((b: any) => b.t === 'note' && /12:9/.test(b.text.zh)));
});
