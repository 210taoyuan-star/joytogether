import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEELINGS, JOKES, LISTEN_QUIZ, jokes, listen, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (seed = 1): Ctx => ({ rng: seededRng(seed), now: 1000, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const [A, B, C] = ['a', 'b', 'c'].map((x) => P(x));
const ok = (r: any) => { assert.ok(r.ok, JSON.stringify(r)); return r.state; };

test('笑話題庫：中英文都有題目和笑點', () => {
  assert.ok(JOKES.length >= 20);
  for (const j of JOKES) for (const k of ['q', 'a'] as const) assert.ok(j[k].zh && j[k].en);
});

test('笑話擂台：原本的笑點 +2，有人選你寫的 +1，不能選自己的，寫作時看不到別人的答案', () => {
  let s = jokes.init([A, B, C], ctx(), { rounds: 1 });
  s = ok(jokes.act(s, 'a', { type: 'submit', value: '因為它想放假' }, ctx(), false));
  const peek = jokes.view(s, 'b') as StagedView;
  assert.equal(JSON.stringify(peek).includes('因為它想放假'), false);
  s = ok(jokes.act(s, 'b', { type: 'submit', value: '因為它迷路了' }, ctx(), false));
  s = ok(jokes.act(s, 'c', { type: 'submit', value: '因為天氣太熱' }, ctx(), false));
  const es = s.data.entries[0];
  assert.equal(es.length, 4);
  const real = es.findIndex((e: any) => e.pid === null);
  const ofA = es.findIndex((e: any) => e.pid === 'a');
  const ofB = es.findIndex((e: any) => e.pid === 'b');
  assert.deepEqual(jokes.act(s, 'a', { type: 'submit', value: ofA }, ctx(), false), { ok: false, error: 'bad_choice' });
  s = ok(jokes.act(s, 'a', { type: 'submit', value: real }, ctx(), false));
  s = ok(jokes.act(s, 'b', { type: 'submit', value: ofA }, ctx(), false));
  s = ok(jokes.act(s, 'c', { type: 'submit', value: ofB }, ctx(), false));
  assert.equal(s.phase, 'reveal');
  assert.deepEqual(jokes.scores!(s), { a: 3, b: 1 });
});

test('笑話擂台：只限真人，AI 玩家觀戰', () => {
  const s = jokes.init([A, B, P('bot', true)], ctx(), {});
  assert.deepEqual(s.players.map((p) => p.id), ['a', 'b']);
});

test('聽見你的心：祕密感受只有說話的人看得到；猜中時聽的人和說的人都加分', () => {
  let s = listen.init([A, B, C], ctx(3), { rounds: 1 });
  const st = s.steps[s.step];
  assert.equal(st.kind, 'tell');
  const speaker = st.speaker as string;
  const others = ['a', 'b', 'c'].filter((x) => x !== speaker);
  const secret = FEELINGS[s.data.feelings[0]].zh;
  assert.ok(JSON.stringify(listen.view(s, speaker)).includes(secret));
  for (const o of others) assert.equal(JSON.stringify(listen.view(s, o)).includes(`"${secret}"`), false);
  assert.deepEqual(listen.act(s, others[0], { type: 'submit', value: '我' }, ctx(), false), { ok: false, error: 'not_your_turn' });
  s = ok(listen.act(s, speaker, { type: 'submit', value: '等了二十分鐘公車，結果司機對我笑了一下' }, ctx(), false));
  assert.equal(s.steps[s.step].kind, 'guess');
  const right = s.data.options[0].indexOf(s.data.feelings[0]);
  const wrong = (right + 1) % s.data.options[0].length;
  assert.deepEqual(listen.act(s, speaker, { type: 'submit', value: right }, ctx(), false), { ok: false, error: 'not_your_turn' });
  s = ok(listen.act(s, others[0], { type: 'submit', value: right }, ctx(), false));
  s = ok(listen.act(s, others[1], { type: 'submit', value: wrong }, ctx(), false));
  assert.equal(s.phase, 'reveal');
  assert.equal(listen.scores!(s)![others[0]], 1);
  assert.equal(listen.scores!(s)![speaker], 1);
  s = ok(listen.act(s, 'a', { type: 'next' }, ctx(), true));
  assert.equal(s.steps[s.step].kind, 'quiz');
  const q = s.data.quiz[0];
  for (const p of ['a', 'b', 'c']) s = ok(listen.act(s, p, { type: 'submit', value: q.answer }, ctx(), false));
  assert.equal(listen.scores!(s)![speaker], 2);
});

test('聽見你的心：說話的人沒說就跳過猜感受；傾聽題目都有正解和說明', () => {
  let s = listen.init([A, B], ctx(5), { rounds: 1 });
  s = ok(listen.act(s, 'a', { type: 'close' }, ctx(), true));
  assert.equal(s.steps[s.step].kind, 'quiz');
  for (const q of LISTEN_QUIZ) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length);
    assert.ok(q.explain.zh && q.explain.en);
  }
});
