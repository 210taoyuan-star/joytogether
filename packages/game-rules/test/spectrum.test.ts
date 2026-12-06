import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seededRng, spectrum, spectrumPoints } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (): Ctx => ({ rng: seededRng(2), now: 1000, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const must = <S>(r: { ok: true; state: S } | { ok: false; error: string }): S => { if (!r.ok) throw new Error(r.error); return r.state; };

test('心中刻度：距離計分', () => {
  assert.equal(spectrumPoints(50, 54), 4);
  assert.equal(spectrumPoints(50, 60), 3);
  assert.equal(spectrumPoints(50, 70), 2);
  assert.equal(spectrumPoints(50, 80), 1);
  assert.equal(spectrumPoints(50, 90), 0);
});

test('心中刻度：只有出題人看得到刻度；猜完出題人拿平均分；AI 不出題', () => {
  let s: any = spectrum.init([P('a'), P('b'), P('bot', true)], ctx(), { rounds: 2 });
  assert.ok(s.data.rounds.every((r: any) => r.giver !== 'bot'));
  const r = s.data.rounds[0];
  const other = r.giver === 'a' ? 'b' : 'a';
  const gv = spectrum.view(s, r.giver) as StagedView;
  assert.ok(JSON.stringify(gv.context).includes(String(r.target)));
  const ov = spectrum.view(s, other) as StagedView;
  assert.equal(ov.input, null);
  assert.ok(!JSON.stringify(ov).includes(`"value":"${r.target}"`));
  assert.equal(spectrum.act(s, other, { type: 'submit', value: '偷答' }, ctx(), false).ok, false);
  s = must(spectrum.act(s, r.giver, { type: 'submit', value: '珍珠奶茶' }, ctx(), false));
  assert.equal(spectrum.act(s, other, { type: 'submit', value: 0 }, ctx(), false).ok, false);
  s = must(spectrum.act(s, other, { type: 'submit', value: r.target }, ctx(), false));
  s = must(spectrum.act(s, 'bot', { type: 'submit', value: Math.min(100, r.target + 40) > 100 ? 1 : Math.min(100, r.target + 40) }, ctx(), false));
  assert.equal((spectrum.view(s, other) as StagedView).phase, 'reveal');
  assert.equal(spectrum.scores!(s)![other], 4);
  assert.ok((spectrum.scores!(s)![r.giver] ?? 0) >= 2);
});
