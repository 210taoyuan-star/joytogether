// 商業大亨：原創的經營棋盤遊戲。擲骰子在 24 格的小鎮繞圈，買下店面、收租金、整區到手就能擴店。
// 沒人要買的店會變成全員暗標拍賣。玩到指定圈數或只剩一人有錢時結束，比總資產（現金 + 店面 + 分店）。
// 棋盤、店名、卡片與數值都是本平台自己設計的。
import type { Ctx, GameDef, PlayerRef, Text } from './types.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export const TYCOON_START_CASH = 1000;
export const TYCOON_SALARY = 150;
export const TYCOON_MAX_BRANCH = 3;

export interface District {
  name: Text;
  color: string;
  /** 每開一家分店的花費。 */
  branchCost: number;
}

export const DISTRICTS: District[] = [
  { name: tt('老街', 'Old Street'), color: '#b5835a', branchCost: 50 },
  { name: tt('校園', 'Campus'), color: '#4fa3d9', branchCost: 50 },
  { name: tt('夜市', 'Night Market'), color: '#e0648f', branchCost: 100 },
  { name: tt('田園', 'Countryside'), color: '#5bb26a', branchCost: 100 },
  { name: tt('文化', 'Arts'), color: '#9a6bd1', branchCost: 150 },
  { name: tt('海港', 'Harbour'), color: '#2f7f8f', branchCost: 150 },
];

export type Square =
  | { kind: 'start'; name: Text; icon: string }
  | { kind: 'rest'; name: Text; icon: string }
  | { kind: 'card'; name: Text; icon: string }
  | { kind: 'shop'; name: Text; icon: string; district: number; price: number };

const shop = (zh: string, en: string, icon: string, district: number, price: number): Square => ({ kind: 'shop', name: tt(zh, en), icon, district, price });
const card = (): Square => ({ kind: 'card', name: tt('商機卡', 'Opportunity'), icon: '🎴' });

/** 24 格：四個角落是起點與休息格，四張商機卡，16 家店。 */
export const BOARD: Square[] = [
  { kind: 'start', name: tt('創業中心', 'Startup Hub'), icon: '🏁' },
  shop('豆漿早餐店', 'Soy Milk Breakfast', '🥛', 0, 60),
  card(),
  shop('古早味糖果店', 'Old-Time Sweets', '🍬', 0, 60),
  shop('老街茶行', 'Tea Merchant', '🍵', 0, 80),
  shop('腳踏車行', 'Bike Shop', '🚲', 1, 100),
  { kind: 'rest', name: tt('休息站', 'Rest Stop'), icon: '☕' },
  shop('文具店', 'Stationery', '✏️', 1, 100),
  shop('二手書店', 'Used Books', '📚', 1, 120),
  card(),
  shop('雞排攤', 'Fried Chicken Stand', '🍗', 2, 140),
  shop('手搖飲店', 'Bubble Tea', '🧋', 2, 140),
  { kind: 'rest', name: tt('城市公園', 'City Park'), icon: '🌳' },
  shop('剉冰店', 'Shaved Ice', '🍧', 2, 160),
  shop('有機農場', 'Organic Farm', '🥬', 3, 180),
  card(),
  shop('草莓果園', 'Strawberry Farm', '🍓', 3, 180),
  shop('鄉村民宿', 'Country B&B', '🏡', 3, 200),
  { kind: 'rest', name: tt('市民講堂', 'Town Hall'), icon: '🏛️' },
  shop('小劇場', 'Little Theatre', '🎭', 4, 240),
  shop('美術館', 'Art Gallery', '🖼️', 4, 260),
  card(),
  shop('海景餐廳', 'Seaview Restaurant', '🦐', 5, 280),
  shop('觀光碼頭', 'Tour Pier', '⛴️', 5, 300),
];

const SHOPS = BOARD.map((sq, i) => (sq.kind === 'shop' ? i : -1)).filter((i) => i >= 0);
const shopsOf = (d: number) => SHOPS.filter((i) => (BOARD[i] as Extract<Square, { kind: 'shop' }>).district === d);
const sqShop = (i: number) => BOARD[i] as Extract<Square, { kind: 'shop' }>;

/** 商機卡：只有正向或中性的生活事件。 */
type CardFx = { t: 'money'; n: number } | { t: 'toStart' } | { t: 'move'; n: number } | { t: 'fromEach'; n: number } | { t: 'toEach'; n: number };
export const TYCOON_CARDS: { text: Text; fx: CardFx }[] = [
  { text: tt('顧客在網路上給你五星好評，生意變好，獲得 60', 'Five-star reviews bring customers. Gain 60'), fx: { t: 'money', n: 60 } },
  { text: tt('參加週末市集擺攤，賣得不錯，獲得 40', 'Weekend market stall sells well. Gain 40'), fx: { t: 'money', n: 40 } },
  { text: tt('獲得青年創業獎，獲得 100', 'You win a young entrepreneur award. Gain 100'), fx: { t: 'money', n: 100 } },
  { text: tt('開課教大家做手作，獲得 50', 'You teach a craft class. Gain 50'), fx: { t: 'money', n: 50 } },
  { text: tt('店面設備維修，付 40', 'Shop equipment repairs. Pay 40'), fx: { t: 'money', n: -40 } },
  { text: tt('繳交營業稅，付 50', 'Business tax is due. Pay 50'), fx: { t: 'money', n: -50 } },
  { text: tt('請員工吃慶功宴，付 30', 'You treat your staff to dinner. Pay 30'), fx: { t: 'money', n: -30 } },
  { text: tt('捐款給在地公益團體，付 30', 'You donate to a local charity. Pay 30'), fx: { t: 'money', n: -30 } },
  { text: tt('回創業中心參加講座，直接前往起點並領補助', 'Attend a workshop: go to the Startup Hub and collect your grant'), fx: { t: 'toStart' } },
  { text: tt('發現捷徑，前進 3 格', 'You find a shortcut. Move forward 3'), fx: { t: 'move', n: 3 } },
  { text: tt('走錯路了，後退 2 格', 'Wrong turn! Move back 2'), fx: { t: 'move', n: -2 } },
  { text: tt('辦開幕派對，每位玩家送你 20 賀禮', 'Your opening party: every player gives you 20'), fx: { t: 'fromEach', n: 20 } },
  { text: tt('請大家喝飲料，付給每位玩家 20', 'Drinks on you: pay every player 20'), fx: { t: 'toEach', n: 20 } },
];

export interface TyPlayer extends PlayerRef {
  pos: number;
  cash: number;
  out: boolean;
}

export type TyPhase = 'roll' | 'buy' | 'auction' | 'over';

export interface TycoonState {
  players: TyPlayer[];
  /** 店面格 → 擁有者。 */
  owner: Record<number, string>;
  /** 店面格 → 分店數 0..3。 */
  branches: Record<number, number>;
  turn: number;
  phase: TyPhase;
  round: number;
  maxRounds: number;
  dice: [number, number] | null;
  /** 拍賣中的格子與暗標。 */
  auction: { sq: number; bids: Record<string, number> } | null;
  log: Text[];
  lastCard: Text | null;
}

export type TycoonAction =
  | { type: 'roll' }
  | { type: 'buy' }
  | { type: 'pass' }
  | { type: 'bid'; value: number }
  | { type: 'branch'; sq: number }
  | { type: 'skip' }
  | { type: 'end' };

const fmt = (t: Text, ...a: (string | number)[]): Text => {
  const fill = (s: string) => s.replace(/\{(\d)\}/g, (_, k) => String(a[+k]));
  return { zh: fill(t.zh), en: fill(t.en) };
};
const L = {
  roll: tt('{0} 擲出 {1}+{2}，走到「{3}」', '{0} rolled {1}+{2} and reached “{3}”'),
  salary: tt('{0} 經過創業中心，領補助 {1}', '{0} passed the Startup Hub: +{1}'),
  buy: tt('{0} 買下「{1}」，花了 {2}', '{0} bought “{1}” for {2}'),
  pass: tt('{0} 不買「{1}」，開始拍賣', '{0} passed on “{1}”: auction!'),
  won: tt('{0} 以 {1} 標下「{2}」', '{0} won “{2}” for {1}'),
  noBid: tt('沒人出價，「{0}」留給下一位', 'No bids: “{0}” stays for sale'),
  rent: tt('{0} 付給 {1} 租金 {2}', '{0} paid {1} rent of {2}'),
  card: tt('{0} 抽到商機卡：{1}', '{0} drew a card: {1}'),
  branch: tt('{0} 在「{1}」開了第 {2} 家分店', '{0} opened branch {2} at “{1}”'),
  sell: tt('{0} 週轉不靈，賣掉「{1}」', '{0} is short on cash and sold “{1}”'),
  sellBranch: tt('{0} 週轉不靈，收掉「{1}」一家分店', '{0} is short on cash and closed a branch at “{1}”'),
  out: tt('{0} 資金用完，退出經營', '{0} ran out of money and retired'),
  own: tt('{0} 回到自己的「{1}」', '{0} is at their own “{1}”'),
  skip: tt('主持人幫 {0} 跳過', 'The host skipped for {0}'),
  end: tt('主持人結束了遊戲', 'The host ended the game'),
};

const active = (s: TycoonState) => s.players.filter((p) => !p.out);
const cur = (s: TycoonState) => s.players[s.turn];
const nameOf = (s: TycoonState, pid: string) => s.players.find((p) => p.id === pid)?.name ?? '?';
const log = (s: TycoonState, t: Text) => (s.log = [...s.log, t].slice(-14));
const clone = (s: TycoonState): TycoonState => ({
  ...s,
  players: s.players.map((p) => ({ ...p })),
  owner: { ...s.owner },
  branches: { ...s.branches },
  auction: s.auction && { sq: s.auction.sq, bids: { ...s.auction.bids } },
});

export const ownsDistrict = (s: Pick<TycoonState, 'owner'>, pid: string, d: number) => shopsOf(d).every((i) => s.owner[i] === pid);

/** 停在別人的店要付的租金。 */
export function rentOf(s: Pick<TycoonState, 'owner' | 'branches'>, sq: number): number {
  const sh = sqShop(sq);
  const base = Math.round(sh.price / 10);
  const lv = s.branches[sq] ?? 0;
  if (lv > 0) return base * [1, 5, 12, 25][lv];
  return ownsDistrict(s, s.owner[sq], sh.district) ? base * 2 : base;
}

const shopValue = (s: TycoonState, sq: number) => sqShop(sq).price + (s.branches[sq] ?? 0) * DISTRICTS[sqShop(sq).district].branchCost;
export const netWorth = (s: TycoonState, pid: string) =>
  (s.players.find((p) => p.id === pid)?.cash ?? 0) + SHOPS.filter((i) => s.owner[i] === pid).reduce((a, i) => a + shopValue(s, i), 0);

const named = (t: Text, sq: number, ...rest: (string | number)[]): Text => {
  // 讓中英文各自帶入對應語言的店名。
  const zh = fmt(t, ...rest.map((x) => (x === '\u0000' ? sqShop(sq).name.zh : x))).zh;
  const en = fmt(t, ...rest.map((x) => (x === '\u0000' ? sqShop(sq).name.en : x))).en;
  return { zh, en };
};
const SHOPNAME = '\u0000';

/** 現金不夠時先收分店、再賣店（各半價還給銀行）；還是不夠就退出。回傳實際付得出的錢。 */
function pay(s: TycoonState, pid: string, amount: number): number {
  const p = s.players.find((x) => x.id === pid)!;
  p.cash -= amount;
  while (p.cash < 0) {
    const mine = SHOPS.filter((i) => s.owner[i] === pid);
    const withBranch = mine.filter((i) => (s.branches[i] ?? 0) > 0).sort((a, b) => DISTRICTS[sqShop(a).district].branchCost - DISTRICTS[sqShop(b).district].branchCost);
    if (withBranch.length) {
      const i = withBranch[0];
      s.branches[i]--;
      p.cash += DISTRICTS[sqShop(i).district].branchCost / 2;
      log(s, named(L.sellBranch, i, p.name, SHOPNAME));
      continue;
    }
    if (!mine.length) break;
    const i = mine.sort((a, b) => sqShop(a).price - sqShop(b).price)[0];
    delete s.owner[i];
    p.cash += sqShop(i).price / 2;
    log(s, named(L.sell, i, p.name, SHOPNAME));
  }
  if (p.cash < 0) {
    const paid = amount + p.cash;
    p.cash = 0;
    p.out = true;
    log(s, fmt(L.out, p.name));
    return Math.max(0, paid);
  }
  return amount;
}


function isOverNow(s: TycoonState) {
  return active(s).length <= 1;
}

/** 換下一位還在場的玩家；回到第一位在場玩家時算新的一圈。 */
function nextTurn(s: TycoonState) {
  s.auction = null;
  if (isOverNow(s)) return void (s.phase = 'over');
  const n = s.players.length;
  let t = s.turn;
  do t = (t + 1) % n;
  while (s.players[t].out);
  if (t === s.players.findIndex((p) => !p.out)) s.round++;
  s.turn = t;
  s.phase = s.round > s.maxRounds ? 'over' : 'roll';
}

function settleSquare(s: TycoonState, ctx: Ctx) {
  const p = cur(s);
  const sq = BOARD[p.pos];
  if (sq.kind === 'shop') {
    const o = s.owner[p.pos];
    if (o === undefined) {
      s.phase = 'buy';
      return;
    }
    if (o === p.id) {
      log(s, named(L.own, p.pos, p.name, SHOPNAME));
      return nextTurn(s);
    }
    const owner = s.players.find((x) => x.id === o)!;
    const due = rentOf(s, p.pos);
    const paid = pay(s, p.id, due);
    owner.cash += paid;
    log(s, fmt(L.rent, p.name, owner.name, paid));
    return nextTurn(s);
  }
  if (sq.kind === 'card') {
    const c = TYCOON_CARDS[Math.floor(ctx.rng() * TYCOON_CARDS.length)];
    s.lastCard = c.text;
    log(s, { zh: fmt(L.card, p.name, c.text.zh).zh, en: fmt(L.card, p.name, c.text.en).en });
    const others = active(s).filter((x) => x.id !== p.id);
    switch (c.fx.t) {
      case 'money':
        if (c.fx.n > 0) p.cash += c.fx.n;
        else pay(s, p.id, -c.fx.n);
        return nextTurn(s);
      case 'fromEach':
        for (const o of others) p.cash += pay(s, o.id, c.fx.n);
        return nextTurn(s);
      case 'toEach':
        for (const o of others) {
          if (p.out) break;
          o.cash += pay(s, p.id, c.fx.n);
        }
        return nextTurn(s);
      case 'toStart':
        p.pos = 0;
        p.cash += TYCOON_SALARY;
        log(s, fmt(L.salary, p.name, TYCOON_SALARY));
        return nextTurn(s);
      case 'move': {
        const to = (p.pos + c.fx.n + BOARD.length) % BOARD.length;
        if (c.fx.n > 0 && to < p.pos) {
          p.cash += TYCOON_SALARY;
          log(s, fmt(L.salary, p.name, TYCOON_SALARY));
        }
        p.pos = to;
        // 卡片移動後落在商機卡格就不再抽，避免連鎖。
        if (BOARD[to].kind === 'card') return nextTurn(s);
        return settleSquare(s, ctx);
      }
    }
  }
  nextTurn(s);
}

function resolveAuction(s: TycoonState) {
  const a = s.auction!;
  const order = s.players.map((_, k) => s.players[(s.turn + k) % s.players.length]).filter((p) => !p.out);
  let best: TyPlayer | null = null;
  for (const p of order) if ((a.bids[p.id] ?? 0) > 0 && (!best || a.bids[p.id] > a.bids[best.id])) best = p;
  if (best) {
    best.cash -= a.bids[best.id];
    s.owner[a.sq] = best.id;
    log(s, named(L.won, a.sq, best.name, a.bids[best.id], SHOPNAME));
  } else log(s, named(L.noBid, a.sq, SHOPNAME));
  nextTurn(s);
}

const maxBid = (s: TycoonState, pid: string) => s.players.find((p) => p.id === pid)?.cash ?? 0;

/** 現在可以開分店的格子：整區都是自己的、還沒滿、錢夠，而且只能在擲骰前開。 */
export function branchable(s: TycoonState, pid: string): number[] {
  if (s.phase !== 'roll' || cur(s)?.id !== pid) return [];
  const me = cur(s);
  return SHOPS.filter((i) => {
    const d = sqShop(i).district;
    return s.owner[i] === pid && ownsDistrict(s, pid, d) && (s.branches[i] ?? 0) < TYCOON_MAX_BRANCH && me.cash >= DISTRICTS[d].branchCost;
  });
}

export const tycoon: GameDef<TycoonState, TycoonAction> = {
  id: 'tycoon',
  name: tt('商業大亨', 'Business Tycoon'),
  desc: tt('擲骰子逛小鎮，買下早餐店、手搖飲、海景餐廳，收租金、開分店。沒人買的店就暗標拍賣！玩到指定圈數，總資產最高的人當大亨。', 'Roll around town, buy shops, collect rent and open branches. Unwanted shops go to a sealed-bid auction! Highest net worth after the last round wins.'),
  minPlayers: 2,
  maxPlayers: 6,

  init(players, ctx, o = {}) {
    const order = players.slice(0, 6).map((p) => ({ ...p, pos: 0, cash: TYCOON_START_CASH, out: false }));
    const maxRounds = [8, 12, 16].includes(Number(o.rounds)) ? Number(o.rounds) : 12;
    void ctx;
    return { players: order, owner: {}, branches: {}, turn: 0, phase: 'roll', round: 1, maxRounds, dice: null, auction: null, log: [], lastCard: null };
  },

  act(s0, pid, a, ctx, isHost) {
    if (s0.phase === 'over') return { ok: false, error: 'game_over' };
    const s = clone(s0);
    const me = s.players.find((p) => p.id === pid);
    const myTurn = cur(s)?.id === pid;
    switch (a?.type) {
      case 'end': {
        if (!isHost) return { ok: false, error: 'host_only' };
        log(s, L.end);
        s.phase = 'over';
        s.auction = null;
        return { ok: true, state: s };
      }
      case 'skip': {
        // 有人離席卡住時，主持人代為處理：擲骰、不買、沒出價的人算 0。
        if (!isHost) return { ok: false, error: 'host_only' };
        if (s.phase === 'auction') {
          for (const p of active(s)) if (!(p.id in s.auction!.bids)) s.auction!.bids[p.id] = 0;
          resolveAuction(s);
          return { ok: true, state: s };
        }
        log(s, fmt(L.skip, cur(s).name));
        if (s.phase === 'buy') {
          s.phase = 'auction';
          s.auction = { sq: cur(s).pos, bids: {} };
          return { ok: true, state: s };
        }
        return tycoon.act(s, cur(s).id, { type: 'roll' }, ctx, false);
      }
      case 'roll': {
        if (!myTurn) return { ok: false, error: 'not_your_turn' };
        if (s.phase !== 'roll') return { ok: false, error: 'bad_phase' };
        const d1 = 1 + Math.floor(ctx.rng() * 6);
        const d2 = 1 + Math.floor(ctx.rng() * 6);
        s.dice = [d1, d2];
        s.lastCard = null;
        const p = cur(s);
        const to = (p.pos + d1 + d2) % BOARD.length;
        if (to < p.pos) {
          p.cash += TYCOON_SALARY;
          log(s, fmt(L.salary, p.name, TYCOON_SALARY));
        }
        p.pos = to;
        log(s, { zh: fmt(L.roll, p.name, d1, d2, BOARD[to].name.zh).zh, en: fmt(L.roll, p.name, d1, d2, BOARD[to].name.en).en });
        settleSquare(s, ctx);
        return { ok: true, state: s };
      }
      case 'buy': {
        if (!myTurn) return { ok: false, error: 'not_your_turn' };
        if (s.phase !== 'buy') return { ok: false, error: 'bad_phase' };
        const p = cur(s);
        const price = sqShop(p.pos).price;
        if (p.cash < price) return { ok: false, error: 'no_money' };
        p.cash -= price;
        s.owner[p.pos] = p.id;
        log(s, named(L.buy, p.pos, p.name, SHOPNAME, price));
        nextTurn(s);
        return { ok: true, state: s };
      }
      case 'pass': {
        if (!myTurn) return { ok: false, error: 'not_your_turn' };
        if (s.phase !== 'buy') return { ok: false, error: 'bad_phase' };
        log(s, named(L.pass, cur(s).pos, cur(s).name, SHOPNAME));
        s.phase = 'auction';
        s.auction = { sq: cur(s).pos, bids: {} };
        return { ok: true, state: s };
      }
      case 'bid': {
        if (s.phase !== 'auction' || !me || me.out) return { ok: false, error: 'bad_phase' };
        const v = Number(a.value);
        if (!Number.isInteger(v) || v < 0 || v > maxBid(s, pid)) return { ok: false, error: 'bad_bid' };
        s.auction!.bids[pid] = v;
        if (active(s).every((p) => p.id in s.auction!.bids)) resolveAuction(s);
        return { ok: true, state: s };
      }
      case 'branch': {
        if (!myTurn) return { ok: false, error: 'not_your_turn' };
        if (!branchable(s, pid).includes(a.sq)) return { ok: false, error: 'cannot_build' };
        const d = sqShop(a.sq).district;
        cur(s).cash -= DISTRICTS[d].branchCost;
        s.branches[a.sq] = (s.branches[a.sq] ?? 0) + 1;
        log(s, named(L.branch, a.sq, cur(s).name, SHOPNAME, s.branches[a.sq]));
        return { ok: true, state: s };
      }
      default:
        return { ok: false, error: 'bad_action' };
    }
  },

  view(s, pid) {
    const me = s.players.find((p) => p.id === pid) ?? null;
    return {
      board: BOARD.map((sq, i) => ({
        ...sq,
        owner: s.owner[i] ?? null,
        branches: s.branches[i] ?? 0,
        rent: sq.kind === 'shop' && s.owner[i] !== undefined ? rentOf(s, i) : null,
      })),
      districts: DISTRICTS,
      players: s.players.map((p) => ({ id: p.id, pos: p.pos, cash: p.cash, out: p.out, worth: netWorth(s, p.id) })),
      turn: cur(s)?.id ?? null,
      phase: s.phase,
      round: Math.min(s.round, s.maxRounds),
      maxRounds: s.maxRounds,
      dice: s.dice,
      // 暗標：只看得到誰出過價，和自己的出價。
      auction: s.auction && {
        sq: s.auction.sq,
        done: Object.keys(s.auction.bids),
        mine: pid && pid in s.auction.bids ? s.auction.bids[pid] : null,
        max: me && !me.out ? me.cash : 0,
      },
      canBranch: pid ? branchable(s, pid) : [],
      log: s.log.slice().reverse(),
      lastCard: s.lastCard,
    };
  },

  isOver: (s) => s.phase === 'over',

  scores(s) {
    const out: Record<string, number> = {};
    for (const p of s.players) out[p.id] = p.out ? 0 : netWorth(s, p.id);
    return out;
  },

  botAction(s, botId, ctx) {
    const me = s.players.find((p) => p.id === botId);
    if (!me || me.out || s.phase === 'over') return null;
    if (s.phase === 'auction') {
      if (botId in s.auction!.bids) return null;
      const price = sqShop(s.auction!.sq).price;
      const room = me.cash - 150;
      const want = Math.floor(price * (0.5 + ctx.rng() * 0.4));
      return { type: 'bid', value: Math.max(0, Math.min(room, want)) };
    }
    if (cur(s).id !== botId) return null;
    if (s.phase === 'buy') return me.cash - sqShop(me.pos).price >= 150 ? { type: 'buy' } : { type: 'pass' };
    const b = branchable(s, botId).filter((i) => me.cash - DISTRICTS[sqShop(i).district].branchCost >= 250);
    if (b.length) return { type: 'branch', sq: b.sort((x, y) => (s.branches[x] ?? 0) - (s.branches[y] ?? 0))[0] };
    return { type: 'roll' };
  },

  onPlayerLeft(s0, pid) {
    const s = clone(s0);
    const k = s.players.findIndex((p) => p.id === pid);
    if (k < 0) return s0;
    for (const i of SHOPS) if (s.owner[i] === pid) (delete s.owner[i], delete s.branches[i]);
    const wasTurn = k === s.turn;
    if (s.auction) delete s.auction.bids[pid];
    s.players.splice(k, 1);
    if (!s.players.length) return { ...s, phase: 'over' };
    if (k < s.turn) s.turn--;
    if (s.turn >= s.players.length) s.turn = 0;
    if (isOverNow(s)) s.phase = 'over';
    else if (wasTurn) {
      // 輪到的人走了：交給下一位（turn 已經指向下一位）。
      s.turn = (k - 1 + s.players.length) % s.players.length;
      nextTurn(s);
    } else if (s.auction && active(s).every((p) => p.id in s.auction!.bids)) resolveAuction(s);
    return s;
  },
};
