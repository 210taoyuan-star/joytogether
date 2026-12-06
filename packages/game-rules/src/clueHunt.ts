// 線索尋寶（分組提示猜詞類，原創）：紅藍兩隊各有一位隊長，只有隊長知道 16 個詞各屬於哪一隊。
// 隊長給一個提示詞和數字，隊友同時投票選詞；投票最高的詞依序翻開。
// 與常見玩法不同：沒有「踩到就輸」的詞，改成一個「寶藏詞」，翻到的隊伍 +2。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { addScore, cleanText, has, isIndex, scoreBlock, staged, type Block, type Label, type StagedState } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export const CLUE_WORDS: Text[] = [
  tt('蘋果', 'Apple'), tt('月亮', 'Moon'), tt('火車', 'Train'), tt('鋼琴', 'Piano'), tt('海洋', 'Ocean'), tt('蛋糕', 'Cake'),
  tt('雨傘', 'Umbrella'), tt('醫生', 'Doctor'), tt('森林', 'Forest'), tt('鑰匙', 'Key'), tt('相機', 'Camera'), tt('冰塊', 'Ice'),
  tt('老虎', 'Tiger'), tt('書包', 'Backpack'), tt('星星', 'Star'), tt('牙刷', 'Toothbrush'), tt('足球', 'Football'), tt('城堡', 'Castle'),
  tt('彩虹', 'Rainbow'), tt('咖啡', 'Coffee'), tt('飛機', 'Airplane'), tt('蜜蜂', 'Bee'), tt('橋', 'Bridge'), tt('鏡子', 'Mirror'),
  tt('火山', 'Volcano'), tt('枕頭', 'Pillow'), tt('郵票', 'Stamp'), tt('西瓜', 'Watermelon'), tt('燈塔', 'Lighthouse'), tt('雪人', 'Snowman'),
  tt('沙漠', 'Desert'), tt('時鐘', 'Clock'), tt('企鵝', 'Penguin'), tt('麵包', 'Bread'), tt('氣球', 'Balloon'), tt('地圖', 'Map'),
  tt('吉他', 'Guitar'), tt('花園', 'Garden'), tt('船', 'Boat'), tt('眼鏡', 'Glasses'), tt('蠟燭', 'Candle'), tt('恐龍', 'Dinosaur'),
  tt('瀑布', 'Waterfall'), tt('信封', 'Envelope'), tt('廚師', 'Chef'), tt('雨衣', 'Raincoat'), tt('風箏', 'Kite'), tt('皇冠', 'Crown'),
  tt('貓', 'Cat'), tt('太陽', 'Sun'), tt('手機', 'Phone'), tt('樹', 'Tree'), tt('帽子', 'Hat'), tt('電影', 'Movie'),
  tt('牛奶', 'Milk'), tt('腳踏車', 'Bicycle'), tt('雲', 'Cloud'), tt('寶石', 'Gem'), tt('音樂', 'Music'), tt('沙灘', 'Beach'),
];

export const FAMILY_WORDS: Text[] = [
  tt('奶奶', 'Grandma'), tt('爺爺', 'Grandpa'), tt('餐桌', 'Dining table'), tt('沙發', 'Sofa'), tt('相簿', 'Photo album'), tt('生日', 'Birthday'),
  tt('野餐', 'Picnic'), tt('故事書', 'Storybook'), tt('積木', 'Building blocks'), tt('廚房', 'Kitchen'), tt('花園', 'Garden'), tt('小狗', 'Puppy'),
  tt('腳踏車', 'Bicycle'), tt('拼圖', 'Jigsaw'), tt('枕頭', 'Pillow'), tt('晚餐', 'Dinner'), tt('風箏', 'Kite'), tt('雨鞋', 'Rain boots'),
  tt('鬧鐘', 'Alarm clock'), tt('書包', 'Schoolbag'), tt('冰淇淋', 'Ice cream'), tt('露營', 'Camping'), tt('毛毯', 'Blanket'), tt('蠟筆', 'Crayons'),
];

export const CHRISTMAS_WORDS: Text[] = [
  tt('聖誕樹', 'Christmas tree'), tt('星星', 'Star'), tt('馬槽', 'Manger'), tt('天使', 'Angel'), tt('牧羊人', 'Shepherd'), tt('博士', 'Wise men'),
  tt('禮物', 'Gift'), tt('襪子', 'Stocking'), tt('鈴鐺', 'Bell'), tt('雪花', 'Snowflake'), tt('麋鹿', 'Reindeer'), tt('雪橇', 'Sleigh'),
  tt('蠟燭', 'Candle'), tt('薑餅人', 'Gingerbread man'), tt('詩歌', 'Carol'), tt('伯利恆', 'Bethlehem'), tt('平安夜', 'Silent night'), tt('花圈', 'Wreath'),
  tt('卡片', 'Card'), tt('煙囪', 'Chimney'), tt('雪人', 'Snowman'), tt('烤火雞', 'Roast turkey'), tt('緞帶', 'Ribbon'), tt('報佳音', 'Carolling'),
];

export type ClueDeck = 'general' | 'family' | 'christmas';
export const CLUE_DECKS: Record<ClueDeck, Text[]> = { general: CLUE_WORDS, family: FAMILY_WORDS, christmas: CHRISTMAS_WORDS };
export const CLUE_DECK_NAMES: Record<ClueDeck, Text> = { general: tt('一般', 'General'), family: tt('家庭', 'Family'), christmas: tt('聖誕', 'Christmas') };

export type Team = 'red' | 'blue';
type Color = Team | 'neutral' | 'treasure';
export const TEAM_NAMES: Record<Team, Text> = { red: tt('紅隊', 'Red team'), blue: tt('藍隊', 'Blue team') };
const OWN = 5;

interface ClueData {
  deck: ClueDeck;
  words: number[]; // 16 個詞庫索引
  colors: Color[]; // 16 個格子的祕密顏色
  open: boolean[];
  teams: Record<string, Team>;
  captains: Record<Team, string>;
  clues: Record<number, { text: string; count: number }>;
  results: Record<number, number[]>; // 這一輪翻開的格子
  points: Record<Team, number>;
}

const other = (t: Team): Team => (t === 'red' ? 'blue' : 'red');
const teamOf = (i: number): Team => (i % 2 === 0 ? 'red' : 'blue');
const word = (d: ClueData, cell: number) => CLUE_DECKS[d.deck][d.words[cell]];
const members = (s: StagedState<ClueData>, t: Team) => s.players.filter((p) => s.data.teams[p.id] === t).map((p) => p.id);
const isCaptain = (d: ClueData, pid: string | null) => pid !== null && (d.captains.red === pid || d.captains.blue === pid);
const unopened = (d: ClueData) => d.open.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0);
const found = (d: ClueData, t: Team) => d.colors.filter((c, i) => c === t && d.open[i]).length;
const over = (d: ClueData) => found(d, 'red') === OWN || found(d, 'blue') === OWN;

function board(d: ClueData, showKey: boolean): Block {
  return { t: 'board', cells: d.words.map((_, i) => ({ text: word(d, i), color: d.open[i] || showKey ? d.colors[i] : null, open: d.open[i] })) };
}

function teamLine(s: StagedState<ClueData>): Block {
  return {
    t: 'rows',
    rows: (['red', 'blue'] as Team[]).map((t) => ({
      label: TEAM_NAMES[t],
      pids: members(s, t),
      text: tt(`隊長：${s.players.find((p) => p.id === s.data.captains[t])?.name ?? ''}`, `Captain: ${s.players.find((p) => p.id === s.data.captains[t])?.name ?? ''}`),
      value: tt(`${s.data.points[t]} 分・找到 ${found(s.data, t)}/${OWN}`, `${s.data.points[t]} pts · ${found(s.data, t)}/${OWN} found`),
    })),
  };
}

const resultLabel = (c: Color, t: Team): Label =>
  c === t ? tt(`${TEAM_NAMES[t].zh}的詞 +1`, `${TEAM_NAMES[t].en} word +1`)
  : c === 'treasure' ? tt(`寶藏！${TEAM_NAMES[t].zh} +2`, `Treasure! ${TEAM_NAMES[t].en} +2`)
  : c === 'neutral' ? tt('中立詞', 'Neutral')
  : tt(`${TEAM_NAMES[other(t)].zh}的詞，對方 +1`, `${TEAM_NAMES[other(t)].en} word, they get +1`);

export const clueHunt = staged<ClueData>({
  id: 'clueHunt',
  name: tt('線索尋寶', 'Clue Hunt'),
  desc: tt(
    '紅藍兩隊，只有隊長知道 16 個詞屬於哪一隊。隊長給一個提示詞和數字，隊友投票選詞。翻到寶藏詞 +2，先找齊 5 個詞的隊伍提早結束。有一般、家庭、聖誕三種詞庫。',
    'Red vs blue. Only captains know which of 16 words belong to which team. The captain gives one clue and a number; teammates vote. The treasure word is +2. First team to find all 5 ends the game. General, family and Christmas decks.',
  ),
  minPlayers: 4,
  maxPlayers: 16,
  bots: false,
  setup(players, ctx, o) {
    const order = shuffle(players.filter((p) => !p.isBot).map((p) => p.id), ctx.rng);
    const teams: Record<string, Team> = {};
    order.forEach((id, i) => (teams[id] = i % 2 === 0 ? 'red' : 'blue'));
    const captains = { red: order[0], blue: order[1] };
    const deck: ClueDeck = o.deck === 'family' || o.deck === 'christmas' ? o.deck : 'general';
    const words = shuffle(CLUE_DECKS[deck].map((_, i) => i), ctx.rng).slice(0, 16);
    const colors = shuffle<Color>([...Array(OWN).fill('red'), ...Array(OWN).fill('blue'), ...Array(5).fill('neutral'), 'treasure'], ctx.rng);
    const n = typeof o.rounds === 'number' && Number.isFinite(o.rounds) ? Math.max(2, Math.min(Math.floor(o.rounds), 12)) : 8;
    const steps = Array.from({ length: n }, (_, i) => [
      { kind: 'clue', reveal: false, i },
      { kind: 'count', reveal: false, i },
      { kind: 'guess', reveal: true, i },
    ]).flat();
    return { steps, data: { deck, words, colors, open: Array(16).fill(false), teams, captains, clues: {}, results: {}, points: { red: 0, blue: 0 } } };
  },
  expected(s, st) {
    const t = teamOf(st.i);
    if (st.kind !== 'guess') return [s.data.captains[t]];
    return members(s, t).filter((id) => id !== s.data.captains[t]);
  },
  skip(s, st) {
    const t = teamOf(st.i);
    if (over(s.data) || !has(s, s.data.captains[t])) return true;
    if (st.kind === 'count') return !s.data.clues[st.i];
    if (st.kind === 'guess') return !s.data.clues[st.i]?.count || members(s, t).filter((id) => id !== s.data.captains[t] && has(s, id)).length === 0;
    return false;
  },
  accept(s, st, _pid, v) {
    if (st.kind === 'clue') {
      const c = cleanText(v, 12);
      if (!c) return undefined;
      const lc = c.toLowerCase();
      // 提示不能直接用板上還沒翻開的詞
      if (unopened(s.data).some((i) => lc.includes(word(s.data, i).zh) || lc.includes(word(s.data, i).en.toLowerCase()))) return undefined;
      return c;
    }
    if (st.kind === 'count') return isIndex(v, 3) ? v : undefined;
    const pick = Math.min(s.data.clues[st.i]?.count ?? 1, unopened(s.data).length);
    if (!Array.isArray(v) || v.length !== pick || new Set(v).size !== v.length || !v.every((x) => isIndex(x, unopened(s.data).length))) return undefined;
    return v;
  },
  onClose(s, st) {
    const t = teamOf(st.i);
    const d = s.data;
    if (st.kind === 'clue') {
      const text = s.inputs[s.step][d.captains[t]];
      return typeof text === 'string' ? { ...s, data: { ...d, clues: { ...d.clues, [st.i]: { text, count: 0 } } } } : s;
    }
    if (st.kind === 'count') {
      const c = s.inputs[s.step][d.captains[t]];
      return typeof c === 'number' ? { ...s, data: { ...d, clues: { ...d.clues, [st.i]: { ...d.clues[st.i], count: c + 1 } } } } : s;
    }
    // 投票：第 1 順位得 pick 票、第 2 順位得 pick-1 票…，取最高的 count 個翻開
    const list = unopened(d);
    const pick = Math.min(d.clues[st.i].count, list.length);
    const votes = new Map<number, number>();
    for (const v of Object.values(s.inputs[s.step]) as number[][]) v.forEach((k, r) => votes.set(list[k], (votes.get(list[k]) ?? 0) + (pick - r)));
    const chosen = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, pick).map(([cell]) => cell);
    const open = d.open.slice();
    const points = { ...d.points };
    let scores = s.scores;
    const give = (team: Team, n: number) => {
      points[team] += n;
      for (const id of members(s, team)) scores = addScore(scores, id, n);
    };
    for (const cell of chosen) {
      open[cell] = true;
      const c = d.colors[cell];
      if (c === t) give(t, 1);
      else if (c === 'treasure') give(t, 2);
      else if (c === other(t)) give(other(t), 1);
    }
    return { ...s, scores, data: { ...d, open, points, results: { ...d.results, [st.i]: chosen } } };
  },
  viewInput(s, st, pid) {
    const d = s.data;
    const t = teamOf(st.i);
    const capName = s.players.find((p) => p.id === d.captains[t])?.name ?? '';
    const key = isCaptain(d, pid);
    const ctxBlocks = [board(d, key), teamLine(s)];
    if (s.phase !== 'input') return { title: TEAM_NAMES[t], prompt: null, context: [], input: null };
    if (st.kind === 'clue') {
      if (pid === d.captains[t]) {
        return {
          title: tt(`你是${TEAM_NAMES[t].zh}隊長`, `You captain the ${TEAM_NAMES[t].en}`),
          prompt: tt('想一個提示詞，連結你們隊的幾個詞（顏色只有隊長看得到；不能直接用板上的詞）', 'Give one clue that links some of your team’s words (only captains see colors; no words from the board)'),
          context: ctxBlocks,
          input: { kind: 'text', max: 12, placeholder: tt('一個詞，例如：水果', 'One word, e.g. Fruit'), mine: s.inputs[s.step][pid!] ?? null },
        };
      }
      return { title: TEAM_NAMES[t], prompt: tt(`${capName} 正在想提示…`, `${capName} is thinking of a clue…`), context: ctxBlocks, input: null, wait: tt('等隊長給提示…', 'Waiting for the captain…') };
    }
    const clue = d.clues[st.i];
    if (st.kind === 'count') {
      if (pid === d.captains[t]) {
        return { title: tt(`提示：「${clue.text}」`, `Clue: “${clue.text}”`), prompt: tt('這個提示對應幾個詞？', 'How many words does it point to?'), context: ctxBlocks, input: { kind: 'choice', options: ['1', '2', '3'], mine: s.inputs[s.step][pid!] ?? null } };
      }
      return { title: TEAM_NAMES[t], prompt: tt(`${capName} 的提示：「${clue.text}」`, `${capName}’s clue: “${clue.text}”`), context: ctxBlocks, input: null, wait: tt('等隊長決定數字…', 'Waiting for the number…') };
    }
    const guessers = members(s, t).filter((id) => id !== d.captains[t]);
    const list = unopened(d);
    const pick = Math.min(clue.count, list.length);
    if (pid && guessers.includes(pid)) {
      return {
        title: tt(`提示：「${clue.text}」× ${clue.count}`, `Clue: “${clue.text}” × ${clue.count}`),
        prompt: tt(`依把握程度選 ${pick} 個詞，第 1 個最有把握。全隊投票最高的會被翻開。`, `Pick ${pick} words, most confident first. The team’s top votes get revealed.`),
        context: [teamLine(s)],
        input: { kind: 'rank', options: list.map((i) => word(d, i)), pick, mine: s.inputs[s.step][pid] ?? null },
      };
    }
    return { title: tt(`${TEAM_NAMES[t].zh}正在猜「${clue.text}」× ${clue.count}`, `${TEAM_NAMES[t].en} is guessing “${clue.text}” × ${clue.count}`), context: ctxBlocks, input: null, wait: tt('等隊友投票…', 'Waiting for the team to vote…') };
  },
  viewReveal(s, st, pid): Block[] {
    const d = s.data;
    const t = teamOf(st.i);
    const clue = d.clues[st.i];
    return [
      { t: 'answer', label: tt(`${TEAM_NAMES[t].zh}的提示`, `${TEAM_NAMES[t].en} clue`), value: `「${clue.text}」× ${clue.count}` },
      { t: 'rows', rows: (d.results[st.i] ?? []).map((cell) => ({ text: word(d, cell), value: resultLabel(d.colors[cell], t), good: d.colors[cell] === t || d.colors[cell] === 'treasure' })) },
      board(d, isCaptain(d, pid)),
      teamLine(s),
    ];
  },
  viewSummary(s, pid) {
    const d = s.data;
    const win: Team | null = d.points.red === d.points.blue ? null : d.points.red > d.points.blue ? 'red' : 'blue';
    return [
      { t: 'answer', label: tt('獲勝隊伍', 'Winner'), value: win ? TEAM_NAMES[win] : tt('平手！', 'A tie!') },
      teamLine(s),
      board({ ...d, open: d.open }, true),
      scoreBlock(s, pid),
    ];
  },
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.steps.length / 3 }),
});
