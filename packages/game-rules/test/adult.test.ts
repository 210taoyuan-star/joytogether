import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEAK_CATS, speakPics, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (seed = 1): Ctx => ({ rng: seededRng(seed), now: 1000, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const go = (s: any, pid: string, value: unknown) => {
  const r = speakPics.act(s, pid, { type: 'submit', value }, ctx(), false) as any;
  assert.ok(r.ok, JSON.stringify(r));
  return r.state;
};

test('看圖說說看：不計排名，AI 不參加，每種類型都出得了題', () => {
  const s0 = speakPics.init([P('a'), P('bot', true)], ctx(), {});
  assert.deepEqual(s0.players.map((p) => p.id), ['a']);
  assert.equal(speakPics.scores!(s0), null);
  for (const c of SPEAK_CATS) {
    const s = speakPics.init([P('a')], ctx(3), { category: c, rounds: 5 });
    assert.equal(s.data.items.length, 5, c);
    assert.ok(s.data.items.every((it) => it.cat === c), c);
  }
});

test('看圖說名稱：一開始看不到答案；自己說出就跳過提示和示範', () => {
  let s = speakPics.init([P('a')], ctx(5), { category: 'name', rounds: 3 });
  const word = (s.data.items[0] as any).word.zh;
  const v = speakPics.view(s, 'a') as StagedView;
  assert.equal(JSON.stringify(v).includes(word), false);
  s = go(s, 'a', 0);
  assert.equal(s.data.results[0], 'self');
  assert.equal(s.steps[s.step].kind, 'try');
  assert.equal(s.steps[s.step].i, 1);
});

test('看圖說名稱：要提示 → 第一個字；再要 → 示範念出答案；記錄結果', () => {
  let s = speakPics.init([P('a')], ctx(5), { category: 'name', rounds: 3 });
  const word = (s.data.items[0] as any).word.zh as string;
  s = go(s, 'a', 1);
  assert.equal(s.steps[s.step].kind, 'hint');
  const hint = JSON.stringify(speakPics.view(s, 'a'));
  assert.ok(hint.includes(`第一個字是「${[...word][0]}」`));
  s = go(s, 'a', 1);
  assert.equal(s.steps[s.step].kind, 'model');
  assert.ok(JSON.stringify(speakPics.view(s, 'a')).includes(word));
  s = go(s, 'a', 0);
  assert.equal(s.data.results[0], 'model');
});

test('是非題：記錄聽懂的題數', () => {
  let s = speakPics.init([P('a')], ctx(2), { category: 'yesno', rounds: 3 });
  const it = s.data.items[0] as any;
  s = go(s, 'a', it.yes ? 0 : 1);
  assert.equal(s.data.right, 1);
  assert.equal(s.data.asked, 1);
});

test('聽指令：選項是四張圖，答案對得上念的詞', () => {
  const s = speakPics.init([P('a')], ctx(9), { category: 'listen', rounds: 4 });
  for (const it of s.data.items as any[]) {
    assert.equal(it.options.length, 4);
    assert.ok(it.answer >= 0);
  }
  const v = speakPics.view(s, 'a') as StagedView;
  assert.equal(v.prompt, null);
  assert.ok(v.context.some((b) => b.t === 'speak'));
});
