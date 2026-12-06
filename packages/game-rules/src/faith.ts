// 信心大考驗：聖經人物站在抉擇的關口。每人同時回答兩題：
//   A「如果是你，你會怎麼做？」（沒有對錯，只統計）
//   B「聖經裡他怎麼做？」（答對 +1）
// 公布時附經文出處與一題討論問題。選項順序每輪打亂。
import type { Text } from './types.ts';
import { shuffle, randInt } from './rng.ts';
import { addScore, isIndex, scoreBlock, staged, type Block } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export interface FaithScenario {
  who: Text;
  situation: Text;
  /** 第 0 個是聖經記載的做法。 */
  options: [Text, Text, Text];
  ref: Text;
  ask: Text;
}

// 經文依和合本；英文出處用通行書卷名。
export const FAITH_SCENARIOS: FaithScenario[] = [
  {
    who: tt('大衛', 'David'),
    situation: tt('少年大衛要去迎戰巨人歌利亞，掃羅王把自己的盔甲給他穿。', 'Young David is about to face the giant Goliath. King Saul offers him his own armor.'),
    options: [tt('脫下盔甲，拿著杖、機弦和五塊光滑的石子', 'Take the armor off and go with his staff, a sling and five smooth stones'), tt('穿上王的盔甲，比較安全', 'Wear the king’s armor to be safe'), tt('等大軍一起出戰', 'Wait and go with the whole army')],
    ref: tt('撒母耳記上 17:38–40', '1 Samuel 17:38–40'),
    ask: tt('你生活中有沒有「別人的盔甲」，看起來安全，卻不適合你？', 'Is there “someone else’s armor” in your life that looks safe but doesn’t fit you?'),
  },
  {
    who: tt('彼得', 'Peter'),
    situation: tt('夜裡風浪很大，耶穌在海面上走過來，對船上的彼得說：「你來吧。」', 'In a storm at night, Jesus walks on the water and tells Peter in the boat, “Come.”'),
    options: [tt('從船上下去走向耶穌，看見風大害怕下沉，就喊「主啊，救我」', 'Step out toward Jesus, sink when he sees the wind, and cry “Lord, save me”'), tt('留在船上等風浪停', 'Stay in the boat until the storm passes'), tt('游泳過去比較保險', 'Swim over to be safe')],
    ref: tt('馬太福音 14:28–31', 'Matthew 14:28–31'),
    ask: tt('當你「下沉」的時候，你會向誰呼救？', 'When you start to sink, who do you call out to?'),
  },
  {
    who: tt('但以理', 'Daniel'),
    situation: tt('王下了禁令：三十天內不可向王以外的神或人求什麼，違者丟進獅子坑。', 'The king decrees that for thirty days no one may pray to anyone but the king, or be thrown to the lions.'),
    options: [tt('照常回家開窗，一日三次跪下禱告感謝', 'Go home, open his windows and pray three times a day as before'), tt('暫停禱告三十天', 'Stop praying for thirty days'), tt('躲起來偷偷禱告', 'Hide and pray in secret')],
    ref: tt('但以理書 6:10', 'Daniel 6:10'),
    ask: tt('有什麼好習慣，是你在壓力下仍想持守的？', 'What good habit do you want to keep even under pressure?'),
  },
  {
    who: tt('路得', 'Ruth'),
    situation: tt('婆婆拿俄米失去丈夫和兒子，勸兒媳路得回娘家重新開始。', 'Naomi has lost her husband and sons, and urges her daughter-in-law Ruth to go home and start over.'),
    options: [tt('說「你往哪裡去，我也往那裡去」，跟著拿俄米', 'Say “Where you go I will go” and stay with Naomi'), tt('回到娘家摩押', 'Return to her family in Moab'), tt('自己去別的城市生活', 'Move to another city on her own')],
    ref: tt('路得記 1:16', 'Ruth 1:16'),
    ask: tt('你身邊有沒有一個人，需要你陪他走一段路？', 'Is there someone near you who needs you to walk with them?'),
  },
  {
    who: tt('以斯帖', 'Esther'),
    situation: tt('同胞面臨滅族危機。沒有被王召見就進去見王，可能會被處死。', 'Her people face destruction. Going to the king without being summoned could mean death.'),
    options: [tt('請眾人為她禁食三天，然後冒死進去見王', 'Ask everyone to fast for three days, then go to the king despite the risk'), tt('保持沉默，保住自己', 'Stay silent and stay safe'), tt('寫一封信請別人轉交', 'Write a letter and have someone deliver it')],
    ref: tt('以斯帖記 4:16', 'Esther 4:16'),
    ask: tt('有什麼事，是你知道該站出來、卻還在猶豫的？', 'Is there something you know you should stand up for, but you’re still hesitating?'),
  },
  {
    who: tt('約瑟', 'Joseph'),
    situation: tt('多年前把他賣去埃及的哥哥們，現在因饑荒來向已經當上宰相的他求糧。', 'The brothers who sold him years ago now come to him, Egypt’s governor, begging for food in a famine.'),
    options: [tt('表明身分，饒恕他們，接全家來埃及供養', 'Reveal himself, forgive them and provide for the whole family in Egypt'), tt('把他們關進監獄報仇', 'Throw them in prison for revenge'), tt('給糧食，但從此不再見面', 'Give food but never see them again')],
    ref: tt('創世記 45:4–11', 'Genesis 45:4–11'),
    ask: tt('饒恕對你來說，最難的是哪一部分？', 'What is the hardest part of forgiving for you?'),
  },
  {
    who: tt('挪亞', 'Noah'),
    situation: tt('神吩咐挪亞造一艘大方舟，那時還看不到洪水的跡象。', 'God tells Noah to build a huge ark, while there is no sign of a flood.'),
    options: [tt('凡神所吩咐的，他都照樣行了', 'Do everything just as God commanded'), tt('等開始下雨再造', 'Wait until it starts raining'), tt('搬到高山上就好', 'Just move up a mountain')],
    ref: tt('創世記 6:22', 'Genesis 6:22'),
    ask: tt('還沒看見結果就去做，對你來說容易嗎？', 'Is it easy for you to obey before you see the outcome?'),
  },
  {
    who: tt('基甸', 'Gideon'),
    situation: tt('基甸要對抗米甸大軍，神卻說：「跟隨你的人過多。」', 'Gideon faces the Midianite army, but God says, “You have too many men.”'),
    options: [tt('照神的吩咐，讓軍隊減到三百人', 'Cut the army down to three hundred as God said'), tt('再多招一些兵', 'Recruit even more soldiers'), tt('只帶自己的家人去', 'Go with only his own family')],
    ref: tt('士師記 7:2–7', 'Judges 7:2–7'),
    ask: tt('什麼時候，你覺得「不夠」反而讓你更倚靠神？', 'When has “not enough” made you rely on God more?'),
  },
  {
    who: tt('摩西', 'Moses'),
    situation: tt('前面是紅海，後面是埃及追兵，百姓非常害怕。', 'The Red Sea is ahead, Egypt’s army behind, and the people are terrified.'),
    options: [tt('照神吩咐向海伸杖，海水分開', 'Stretch his staff over the sea as God said, and the waters part'), tt('帶百姓回埃及投降', 'Lead the people back to Egypt to surrender'), tt('叫大家各自逃命', 'Tell everyone to run for their lives')],
    ref: tt('出埃及記 14:13–16、21', 'Exodus 14:13–16, 21'),
    ask: tt('你現在有沒有前有海、後有追兵的處境？', 'Are you between a sea and an army right now?'),
  },
  {
    who: tt('亞伯拉罕', 'Abraham'),
    situation: tt('神呼召他離開本地、本族、父家，往一個還不知道在哪裡的地方去。', 'God calls him to leave his country, people and family for a land he hasn’t seen.'),
    options: [tt('照著神的吩咐出發', 'Set out as God told him'), tt('留在熟悉的家鄉', 'Stay in his familiar hometown'), tt('先派人去探路，確定了再走', 'Send scouts first and go once it’s certain')],
    ref: tt('創世記 12:1–4', 'Genesis 12:1–4'),
    ask: tt('神現在有沒有邀請你踏出某一步？', 'Is God inviting you to take a step right now?'),
  },
];

interface FaithData {
  picks: number[]; // FAITH_SCENARIOS index
  orders: number[][]; // 顯示順序 → 原始選項
}

const A = tt('如果是你，你會怎麼做？', 'If it were you, what would you do?');
const B = tt('聖經裡他怎麼做？', 'What did they do in the Bible?');

export const faith = staged<FaithData>({
  id: 'faith',
  name: tt('信心大考驗', 'Faith Challenge'),
  desc: tt(
    '聖經人物站在抉擇的關口：先誠實回答「你會怎麼做」，再猜「聖經裡他怎麼做」。答對得分，公布時一起讀經文、聊一題。',
    'Bible heroes at a crossroads. Answer honestly what you would do, then guess what they did. Score for correct answers, then read the verse and talk.',
  ),
  minPlayers: 1,
  maxPlayers: 200,
  bots: true,
  setup(_p, ctx, o) {
    const n = typeof o.rounds === 'number' && Number.isFinite(o.rounds) ? Math.max(1, Math.min(Math.floor(o.rounds), FAITH_SCENARIOS.length)) : 5;
    const picks = shuffle(FAITH_SCENARIOS.map((_, i) => i), ctx.rng).slice(0, n);
    const orders = picks.map(() => shuffle([0, 1, 2], ctx.rng));
    return { steps: picks.map((_, i) => ({ kind: 'q', reveal: true, i })), data: { picks, orders } };
  },
  accept(_s, _st, _pid, v) {
    return Array.isArray(v) && v.length === 2 && isIndex(v[0], 3) && isIndex(v[1], 3) ? [v[0], v[1]] : undefined;
  },
  onClose(s, st) {
    const correct = s.data.orders[st.i].indexOf(0);
    let scores = s.scores;
    for (const [pid, v] of Object.entries(s.inputs[s.step])) if ((v as number[])[1] === correct) scores = addScore(scores, pid, 1);
    return { ...s, scores };
  },
  bot(s, st, _id, ctx) {
    const correct = s.data.orders[st.i].indexOf(0);
    return [randInt(ctx.rng, 0, 2), ctx.rng() < 0.6 ? correct : randInt(ctx.rng, 0, 2)];
  },
  viewInput(s, st, pid) {
    const sc = FAITH_SCENARIOS[s.data.picks[st.i]];
    return {
      title: tt(`${sc.who.zh} 的抉擇`, `${sc.who.en}’s choice`),
      prompt: sc.situation,
      input: { kind: 'dual', a: A, b: B, options: s.data.orders[st.i].map((k) => sc.options[k]), mine: pid ? s.inputs[s.step][pid] ?? null : null },
      wait: tt('等其他人作答…', 'Waiting for others…'),
    };
  },
  viewReveal(s, st, pid): Block[] {
    const sc = FAITH_SCENARIOS[s.data.picks[st.i]];
    const order = s.data.orders[st.i];
    const got = s.inputs[s.step] as Record<string, number[]>;
    const bars = (k: 0 | 1, good: boolean): Block => ({
      t: 'bars',
      rows: order.map((orig, i) => {
        const pids = Object.keys(got).filter((id) => got[id][k] === i);
        return { label: sc.options[orig], count: pids.length, pids, good: good && orig === 0, mine: pid !== null && got[pid]?.[k] === i };
      }),
    });
    return [
      { t: 'answer', label: tt(`聖經裡 ${sc.who.zh} 的選擇`, `What ${sc.who.en} did`), value: sc.options[0] },
      { t: 'note', text: tt(`經文：${sc.ref.zh}`, `Read: ${sc.ref.en}`) },
      { t: 'note', text: tt(`大家說「${A.zh}」`, `Everyone’s answer to “${A.en}”`) },
      bars(0, false),
      { t: 'note', text: tt(`聊一聊：${sc.ask.zh}`, `Talk about it: ${sc.ask.en}`) },
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid), { t: 'note', text: tt('信心不是不害怕，而是害怕時仍然選擇相信。', 'Faith isn’t the absence of fear. It’s choosing to trust while afraid.') }],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.picks.length }),
});
