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
  {
    who: tt('撒母耳', 'Samuel'),
    situation: tt('少年撒母耳夜裡第三次聽見有聲音呼叫他的名字，以利明白是耶和華在呼喚他。', 'Young Samuel hears his name called in the night a third time, and Eli realizes it is the LORD.'),
    options: [tt('照以利教的回答：「請說，僕人敬聽。」', 'Answer as Eli taught: “Speak, for your servant is listening.”'), tt('當作做夢，繼續睡覺', 'Treat it as a dream and go back to sleep'), tt('跑去叫醒別人一起聽', 'Wake others up to listen too')],
    ref: tt('撒母耳記上 3:8–10', '1 Samuel 3:8–10'),
    ask: tt('你最近有沒有一段安靜聆聽神的時間？', 'Do you have quiet time to listen to God lately?'),
  },
  {
    who: tt('約拿', 'Jonah'),
    situation: tt('神吩咐約拿去尼尼微大城，向那裡的人傳警告。', 'God tells Jonah to go to the great city of Nineveh and warn its people.'),
    options: [tt('起初坐船往反方向的他施逃跑', 'At first, board a ship and flee the other way to Tarshish'), tt('立刻出發去尼尼微', 'Leave for Nineveh right away'), tt('寫信寄去尼尼微', 'Send a letter to Nineveh')],
    ref: tt('約拿書 1:1–3', 'Jonah 1:1–3'),
    ask: tt('你有沒有一件想逃開、卻知道該去做的事？', 'Is there something you want to run from but know you should do?'),
  },
  {
    who: tt('撒該', 'Zacchaeus'),
    situation: tt('撒該爬上樹想看耶穌，耶穌抬頭說：「今天我必住在你家裡。」', 'Zacchaeus climbs a tree to see Jesus. Jesus looks up and says, “I must stay at your house today.”'),
    options: [tt('急忙下來歡喜接待，還說要把一半家產分給窮人', 'Hurry down, welcome him gladly, and promise half his goods to the poor'), tt('躲在樹上不敢下來', 'Stay hidden in the tree'), tt('說家裡太亂，改天再說', 'Say the house is a mess, maybe another day')],
    ref: tt('路加福音 19:5–8', 'Luke 19:5–8'),
    ask: tt('被接納的經驗，曾經怎樣改變了你？', 'How has being accepted changed you?'),
  },
  {
    who: tt('馬利亞（耶穌的母親）', 'Mary, mother of Jesus'),
    situation: tt('天使告訴少女馬利亞，她要懷孕生子，給他起名叫耶穌。', 'An angel tells young Mary she will conceive and give birth to a son named Jesus.'),
    options: [tt('說：「我是主的使女，情願照你的話成就在我身上。」', 'Say, “I am the Lord’s servant. May it be to me as you have said.”'), tt('拒絕，這太難解釋了', 'Refuse; it would be too hard to explain'), tt('要求天使先給一個證據', 'Demand a sign first')],
    ref: tt('路加福音 1:30–38', 'Luke 1:30–38'),
    ask: tt('當計畫被打亂時，你怎麼回應？', 'How do you respond when your plans are turned upside down?'),
  },
  {
    who: tt('約書亞', 'Joshua'),
    situation: tt('耶利哥城門緊閉，神吩咐約書亞用一個很奇特的方法攻城。', 'Jericho is shut tight, and God gives Joshua a very unusual battle plan.'),
    options: [tt('照吩咐每天繞城一次，第七天繞七次，然後吹角呼喊', 'March around once a day, seven times on day seven, then blow trumpets and shout'), tt('架梯子強攻', 'Storm the walls with ladders'), tt('圍城等他們投降', 'Lay siege and wait')],
    ref: tt('約書亞記 6:3–5、15–20', 'Joshua 6:3–5, 15–20'),
    ask: tt('神的方法看起來不合理時，你還願意照著做嗎？', 'Will you obey when God’s way doesn’t seem to make sense?'),
  },
  {
    who: tt('所羅門', 'Solomon'),
    situation: tt('神在夢中對年輕的所羅門王說：「你願我賜你什麼，你可以求。」', 'God appears to young King Solomon in a dream: “Ask for whatever you want me to give you.”'),
    options: [tt('求一顆智慧的心，能判斷百姓、辨別是非', 'Ask for a wise heart to govern the people and tell right from wrong'), tt('求長壽', 'Ask for a long life'), tt('求財富', 'Ask for wealth')],
    ref: tt('列王紀上 3:5–9', '1 Kings 3:5–9'),
    ask: tt('如果現在可以求一樣，你會求什麼？為什麼？', 'If you could ask for one thing now, what would it be and why?'),
  },
  {
    who: tt('沙得拉、米煞、亞伯尼歌', 'Shadrach, Meshach and Abednego'),
    situation: tt('王命令所有人拜金像，不拜的人要丟進烈火的窯中。', 'The king orders everyone to bow to a golden statue or be thrown into a blazing furnace.'),
    options: [tt('不拜金像，說神能救我們；「即或不然」也不拜', 'Refuse to bow: God can save us, and even if he does not, we will not bow'), tt('拜一次就好，心裡不算數', 'Bow just once; it doesn’t count in your heart'), tt('連夜逃出城', 'Flee the city at night')],
    ref: tt('但以理書 3:16–18', 'Daniel 3:16–18'),
    ask: tt('「即或不然」的信心，對你來說是什麼意思？', 'What does “even if he does not” faith mean to you?'),
  },
  {
    who: tt('哈拿', 'Hannah'),
    situation: tt('哈拿多年沒有孩子，常被人刺激，傷心得吃不下飯。', 'Hannah has had no children for years, is often provoked, and is too upset to eat.'),
    options: [tt('到聖殿裡痛哭禱告，許願若得兒子就獻給耶和華', 'Pour out her heart in prayer at the temple and vow to give her son to the LORD'), tt('放棄，不再提這件事', 'Give up and never mention it again'), tt('跟欺負她的人大吵一架', 'Have it out with the one who provokes her')],
    ref: tt('撒母耳記上 1:6–11', '1 Samuel 1:6–11'),
    ask: tt('你可以把哪一件心事，像哈拿一樣誠實地向神說？', 'What burden could you pour out to God honestly, like Hannah?'),
  },
  {
    who: tt('尼希米', 'Nehemiah'),
    situation: tt('在波斯王宮當酒政的尼希米，聽說耶路撒冷城牆被拆毀、城門被火焚燒。', 'Nehemiah, the Persian king’s cupbearer, hears Jerusalem’s walls are broken down and its gates burned.'),
    options: [tt('哭泣、禁食、禱告，再向王請求回去重建', 'Weep, fast and pray, then ask the king to let him go rebuild'), tt('太遠了，不關他的事', 'It’s far away and not his problem'), tt('寫信批評負責的人', 'Write letters criticizing those in charge')],
    ref: tt('尼希米記 1:3–4；2:4–5', 'Nehemiah 1:3–4; 2:4–5'),
    ask: tt('有什麼需要讓你心痛，你可以先為它禱告？', 'What need breaks your heart that you could start praying about?'),
  },
  {
    who: tt('以利亞', 'Elijah'),
    situation: tt('以利亞在迦密山上和巴力的先知比試，看哪一位神會降火燒祭物。', 'On Mount Carmel, Elijah challenges the prophets of Baal: which god will send fire on the offering?'),
    options: [tt('叫人在祭物上澆水三次，然後禱告求神降火', 'Have water poured on the offering three times, then pray for fire'), tt('偷偷先點火比較保險', 'Secretly light it first to be safe'), tt('臨時取消比試', 'Call the contest off')],
    ref: tt('列王紀上 18:33–38', '1 Kings 18:33–38'),
    ask: tt('你在什麼事上，需要放膽相信神？', 'Where do you need bold faith right now?'),
  },
  {
    who: tt('迦勒', 'Caleb'),
    situation: tt('探子回報：那地的人很高大，城很堅固。百姓聽了都很害怕。', 'The spies report giants and fortified cities, and the people are terrified.'),
    options: [tt('安撫百姓說：「我們立刻上去得那地，我們足能得勝。」', 'Calm the people: “We should go up and take the land, for we can certainly do it.”'), tt('跟著說打不過', 'Agree that they can’t win'), tt('建議大家回埃及', 'Suggest going back to Egypt')],
    ref: tt('民數記 13:30', 'Numbers 13:30'),
    ask: tt('當大家都說不可能時，你會怎麼說？', 'What do you say when everyone says it’s impossible?'),
  },
  {
    who: tt('喇合', 'Rahab'),
    situation: tt('兩個以色列探子躲在喇合家裡，耶利哥王派人來要她交出人。', 'Two Israelite spies are hiding in Rahab’s house, and the king of Jericho sends men to take them.'),
    options: [tt('把探子藏在屋頂的麻稭裡，幫助他們平安離開', 'Hide the spies under flax on the roof and help them escape safely'), tt('交出探子保護自己', 'Hand them over to protect herself'), tt('把他們趕出門', 'Throw them out')],
    ref: tt('約書亞記 2:1–6', 'Joshua 2:1–6'),
    ask: tt('你曾經冒著風險幫助別人嗎？', 'Have you ever taken a risk to help someone?'),
  },
  {
    who: tt('保羅和西拉', 'Paul and Silas'),
    situation: tt('保羅和西拉被打了許多棍，雙腳上了木狗，關在監獄最裡面。', 'Paul and Silas are beaten, their feet locked in stocks, in the inner prison.'),
    options: [tt('半夜禱告、唱詩讚美神', 'Pray and sing hymns to God at midnight'), tt('整晚抱怨不公平', 'Complain all night about the injustice'), tt('想辦法越獄', 'Plan an escape')],
    ref: tt('使徒行傳 16:22–25', 'Acts 16:22–25'),
    ask: tt('在困境裡讚美神，對你來說容易嗎？', 'Is it easy for you to praise God in hard times?'),
  },
  {
    who: tt('保羅', 'Paul'),
    situation: tt('大地震讓監門全開，獄卒以為犯人都跑了，拔刀要自盡。', 'An earthquake throws the prison doors open. The jailer thinks everyone escaped and draws his sword on himself.'),
    options: [tt('大聲喊：「不要傷害自己！我們都在這裡。」', 'Shout, “Don’t harm yourself! We are all here!”'), tt('趁機逃走', 'Seize the chance to escape'), tt('什麼都不說', 'Say nothing')],
    ref: tt('使徒行傳 16:26–28', 'Acts 16:26–28'),
    ask: tt('你可以怎樣在別人絕望時，成為他的幫助？', 'How can you help someone who is in despair?'),
  },
  {
    who: tt('伯大尼的馬利亞', 'Mary of Bethany'),
    situation: tt('耶穌來到馬大和馬利亞家，馬大忙著預備飯菜。', 'Jesus visits Martha and Mary. Martha is busy preparing the meal.'),
    options: [tt('坐在耶穌腳前聽祂的道', 'Sit at Jesus’ feet and listen to him'), tt('進廚房幫忙', 'Help in the kitchen'), tt('出門再買些菜', 'Go out to buy more food')],
    ref: tt('路加福音 10:38–42', 'Luke 10:38–42'),
    ask: tt('忙碌中，你怎麼留時間給最重要的事？', 'How do you make room for what matters most when you’re busy?'),
  },
  {
    who: tt('窮寡婦', 'The poor widow'),
    situation: tt('聖殿的奉獻箱前，有錢人投了很多錢。一位窮寡婦手上只有兩個小錢。', 'At the temple treasury, the rich give large amounts. A poor widow has only two small coins.'),
    options: [tt('把兩個小錢都投進去，那是她全部養生的', 'Put in both coins, all she had to live on'), tt('太少了，不好意思投', 'It’s too little; she’s embarrassed to give'), tt('只投一個，留一個', 'Give one and keep one')],
    ref: tt('馬可福音 12:41–44', 'Mark 12:41–44'),
    ask: tt('神看的不是多少，而是什麼？', 'If God doesn’t look at the amount, what does he look at?'),
  },
  {
    who: tt('安得烈', 'Andrew'),
    situation: tt('五千多人在野地裡，天快黑了，沒有東西吃。', 'Over five thousand people are in a remote place at dusk with nothing to eat.'),
    options: [tt('把有五個餅、兩條魚的孩童帶到耶穌面前', 'Bring the boy with five loaves and two fish to Jesus'), tt('建議大家各自回家', 'Suggest everyone go home'), tt('說：錢不夠，買不起', 'Say there isn’t enough money to buy food')],
    ref: tt('約翰福音 6:8–11', 'John 6:8–11'),
    ask: tt('你手上有什麼「五餅二魚」，可以交給神使用？', 'What “loaves and fish” do you have that you could give to God?'),
  },
  {
    who: tt('腓利', 'Philip'),
    situation: tt('天使對腓利說：起來，往那從耶路撒冷下迦薩的曠野路上去。', 'An angel tells Philip: go south to the desert road from Jerusalem to Gaza.'),
    options: [tt('起身就去，還跑上前問那位讀經的太監：「你所念的明白嗎？」', 'Go at once, and run up to ask the official reading Scripture, “Do you understand it?”'), tt('問清楚去做什麼再說', 'Ask for details first'), tt('曠野太遠，改天再去', 'The desert is too far; maybe later')],
    ref: tt('使徒行傳 8:26–31', 'Acts 8:26–31'),
    ask: tt('最近有沒有一個人，是你可以主動關心的？', 'Is there someone you could reach out to lately?'),
  },
  {
    who: tt('巴拿巴', 'Barnabas'),
    situation: tt('曾經逼迫教會的掃羅信了主，來到耶路撒冷，門徒都怕他。', 'Saul, who once persecuted the church, now believes and comes to Jerusalem, but the disciples are afraid of him.'),
    options: [tt('接待掃羅，帶他去見使徒，為他作見證', 'Take Saul in, bring him to the apostles and vouch for him'), tt('也跟大家一起躲開他', 'Avoid him like everyone else'), tt('先觀察他一年再說', 'Watch him for a year first')],
    ref: tt('使徒行傳 9:26–27', 'Acts 9:26–27'),
    ask: tt('誰需要你成為他的「巴拿巴」，給他第二次機會？', 'Who needs you to be their Barnabas and give them a second chance?'),
  },
  {
    who: tt('大衛', 'David'),
    situation: tt('掃羅王追殺大衛，卻單獨走進大衛藏身的山洞。大衛的人說：機會來了。', 'King Saul is hunting David, then walks alone into the cave where David is hiding. David’s men say: this is your chance.'),
    options: [tt('只悄悄割下掃羅的衣襟，不傷害耶和華的受膏者', 'Quietly cut off a corner of Saul’s robe but not harm the LORD’s anointed'), tt('趁機殺了掃羅', 'Take Saul’s life while he can'), tt('趕快從洞裡逃走', 'Slip out of the cave and run')],
    ref: tt('撒母耳記上 24:3–7', '1 Samuel 24:3–7'),
    ask: tt('有機會報復時，你會怎麼選？', 'When you have a chance to get even, what do you choose?'),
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
