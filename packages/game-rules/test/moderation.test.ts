import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Rules from '../src/index.ts';
import { caption, moderate, seededRng, wheel } from '../src/index.ts';
import type { Ctx, PlayerRef } from '../src/index.ts';

const ctx = (): Ctx => ({ rng: seededRng(1), now: 1000, lang: 'zh' });
const P = (id: string): PlayerRef => ({ id, name: id, isBot: false });
const cat = (t: string) => { const r = moderate(t); return r.ok ? 'ok' : r.category; };

test('六類違規都擋得到', () => {
  const cases: [string, string][] = [
    ['我們來約炮', 'sexual'], ['send nudes', 'sexual'],
    ['我要殺了你', 'violence'], ['go kill yourself', 'violence'],
    ['你真的很醜', 'bullying'], ['你是智障', 'bullying'], ['you are so stupid', 'bullying'],
    ['我家在中山路 12 號', 'privacy'], ['打給我 0912-345-678', 'privacy'], ['寄到 abc@example.com', 'privacy'],
    ['先匯款給我', 'deception'], ['點這裡 https://bad.example', 'deception'], ['加賴領獎', 'deception'],
    ['今晚一起吸毒', 'drugs'], ['有人要買大麻嗎', 'drugs'], ['want some weed', 'drugs'],
  ];
  for (const [t, c] of cases) assert.equal(cat(t), c, t);
});

test('擋得住常見繞法：空格、標點、簡體字、數字代替字母', () => {
  assert.equal(cat('吸 . 毒'), 'drugs');
  assert.equal(cat('贩毒赚钱'), 'drugs');
  assert.equal(cat('你是白-痴'), 'bullying');
  assert.equal(cat('s3x'), 'sexual');
  assert.equal(cat('ＷＥＥＤ'), 'drugs');
});

test('正常的話不會被誤擋', () => {
  for (const t of ['我昨天去爬山', '謝謝你今天的鼓勵', '你的笑容讓大家很溫暖', '我知道答案了', 'I love this class', 'Great skill!', 'Essex is lovely', '我最喜歡吃火鍋', '下雨天出門要帶傘', '小美', 'Mia', '媽媽的電話', '你媽媽好嗎', '他媽媽很親切', '我抽中獎品了', '終於還完貸款', '爸媽匯款給我付學費', '朋友借錢給我度過難關', '我家在台中']) {
    assert.equal(cat(t), 'ok', t);
  }
});

test('平台內建題庫全部通過過濾（不會誤擋自己的題目）', () => {
  const texts: string[] = [];
  const walk = (v: unknown, d = 0) => {
    if (d > 8 || v === null) return;
    if (typeof v === 'string') return void texts.push(v);
    if (typeof v === 'object') for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x, d + 1);
  };
  for (const [k, v] of Object.entries(Rules)) if (/^[A-Z_]+$/.test(k)) walk(v);
  assert.ok(texts.length > 100, `只收集到 ${texts.length} 句`);
  // 防詐騙、防隱私教學題本來就會提到「驗證碼」「匯款」，那是教大家保護自己，不是玩家輸入
  const allowed = /身分證|個人資料|驗證碼|匯款|密碼|code|money|password|scam|詐騙|AI|電話|phone/i;
  const bad = texts.filter((t) => !moderate(t).ok && !allowed.test(t));
  assert.deepEqual(bad, []);
});

test('遊戲裡送出違規文字會被擋，正常文字照常', () => {
  let s = caption.init([P('a'), P('b'), P('c')], ctx(), { rounds: 1 });
  assert.deepEqual(caption.act(s, 'a', { type: 'submit', value: '你這個肥豬' }, ctx(), false), { ok: false, error: 'blocked_content' });
  const r = caption.act(s, 'a', { type: 'submit', value: '今天也要加油' }, ctx(), false);
  assert.ok(r.ok);
});

test('轉盤自訂內容也會檢查', () => {
  const s = wheel.init([P('a')], ctx(), {});
  assert.deepEqual(wheel.act(s, 'a', { type: 'setOptions', options: ['唱一首歌', '去吸毒'] }, ctx(), true), { ok: false, error: 'blocked_content' });
  assert.ok(wheel.act(s, 'a', { type: 'setOptions', options: ['唱一首歌', '稱讚右邊的人'] }, ctx(), true).ok);
});
