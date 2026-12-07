// 第一波遊戲的雙語題庫。全部為原創題目；估算題與問答題的答案都是公開、可查證的常識。
import type { Text } from './types.ts';

const t = (zh: string, en: string): Text => ({ zh, en });

/* ---------- 多數派預言：二選一 ---------- */
export const MAJORITY_QUESTIONS: { q: Text; options: [Text, Text] }[] = [
  { q: t('早餐比較常吃？', 'Breakfast, usually?'), options: [t('飯糰、蛋餅', 'Rice ball or egg crepe'), t('吐司、麵包', 'Toast or bread')] },
  { q: t('比較喜歡哪個季節？', 'Which season?'), options: [t('夏天', 'Summer'), t('冬天', 'Winter')] },
  { q: t('出遊住哪裡？', 'Where to stay on a trip?'), options: [t('山上露營', 'Camping in the mountains'), t('海邊飯店', 'A beach hotel')] },
  { q: t('看電影？', 'Watching a movie?'), options: [t('去電影院', 'At the cinema'), t('在家看', 'At home')] },
  { q: t('旅行方式？', 'How do you travel?'), options: [t('自己規劃', 'Plan it myself'), t('跟團', 'Join a tour')] },
  { q: t('吃火鍋選？', 'Hot pot broth?'), options: [t('麻辣', 'Spicy'), t('清湯', 'Clear')] },
  { q: t('手機平常？', 'Your phone is usually…'), options: [t('開聲音', 'On ring'), t('靜音', 'On silent')] },
  { q: t('假日早上？', 'Weekend mornings?'), options: [t('早起出門', 'Up early'), t('睡到自然醒', 'Sleep in')] },
  { q: t('手搖飲甜度？', 'Bubble tea sweetness?'), options: [t('半糖以上', 'Half sugar or more'), t('微糖以下', 'Light or none')] },
  { q: t('看書習慣？', 'Reading?'), options: [t('紙本書', 'Paper books'), t('電子書', 'E-books')] },
  { q: t('拍照比較常拍？', 'You mostly take photos of…'), options: [t('人', 'People'), t('風景和食物', 'Scenery and food')] },
  { q: t('聚餐選？', 'Group dinner?'), options: [t('吃到飽', 'All-you-can-eat'), t('單點', 'À la carte')] },
  { q: t('下雨天出門？', 'Rainy day?'), options: [t('撐傘', 'Umbrella'), t('穿雨衣', 'Raincoat')] },
  { q: t('聽音樂？', 'Music?'), options: [t('戴耳機', 'Headphones'), t('放出來', 'Speakers')] },
  { q: t('吃飯時？', 'At meals?'), options: [t('喜歡的先吃', 'Favourite first'), t('喜歡的留到最後', 'Save the best for last')] },
  { q: t('洗澡時間？', 'Shower time?'), options: [t('早上', 'Morning'), t('晚上', 'Evening')] },
  { q: t('買東西？', 'Shopping?'), options: [t('先比價', 'Compare prices first'), t('喜歡就買', 'Buy if I like it')] },
  { q: t('出遊帶？', 'Travel bag?'), options: [t('行李箱', 'Suitcase'), t('後背包', 'Backpack')] },
  { q: t('粽子選？', 'Zongzi style?'), options: [t('南部粽（水煮）', 'Southern (boiled)'), t('北部粽（蒸）', 'Northern (steamed)')] },
  { q: t('回訊息？', 'Replying to messages?'), options: [t('看到馬上回', 'Right away'), t('有空再回', 'When I have time')] },
];

/* ---------- 誰最可能：只用正向或好笑的情境 ---------- */
export const WHO_MOST_PROMPTS: Text[] = [
  t('最可能半夜煮泡麵的人', 'Most likely to cook instant noodles at midnight'),
  t('最可能記得每個人生日的人', 'Most likely to remember everyone’s birthday'),
  t('最可能旅行迷路，卻玩得最開心的人', 'Most likely to get lost on a trip and still have the best time'),
  t('最可能成為網紅的人', 'Most likely to become an influencer'),
  t('最可能把植物養得很好的人', 'Most likely to keep plants thriving'),
  t('最可能在聚會第一個跳舞的人', 'Most likely to dance first at a party'),
  t('最可能突然學會一項新技能的人', 'Most likely to suddenly master a new skill'),
  t('最可能主動幫大家訂餐的人', 'Most likely to order food for everyone'),
  t('最可能看電影感動落淚的人', 'Most likely to cry at a movie'),
  t('最可能帶大家找到隱藏美食的人', 'Most likely to find a hidden food gem'),
  t('最可能收到最多長輩圖的人', 'Most likely to receive the most good-morning stickers'),
  t('最可能在需要時第一個伸出援手的人', 'Most likely to be first to help when needed'),
  t('最可能講笑話講到自己先笑出來的人', 'Most likely to laugh before finishing their own joke'),
  t('最可能出門後回去檢查門有沒有鎖的人', 'Most likely to go back and check the door is locked'),
  t('最可能把旅行行程排得滿滿的人', 'Most likely to pack a trip schedule full'),
  t('最可能大熱天還點熱飲的人', 'Most likely to order a hot drink on a scorching day'),
  t('最可能跟路上的貓狗打招呼的人', 'Most likely to greet every cat and dog on the street'),
  t('最可能把剩菜變成一道新菜的人', 'Most likely to turn leftovers into a new dish'),
  t('最可能記得每個人飲料怎麼點的人', 'Most likely to remember everyone’s drink order'),
  t('最可能一看到樂器就想試試看的人', 'Most likely to try any instrument they see'),
];

/* ---------- 估估看：答案皆為公開常識 ---------- */
export interface EstimateQuestion {
  q: Text;
  answer: number;
  unit: Text;
  fact: Text;
}
export const ESTIMATE_QUESTIONS: EstimateQuestion[] = [
  { q: t('台灣海拔 3000 公尺以上的山，大約有幾座？', 'About how many mountains in Taiwan are over 3,000 m?'), answer: 268, unit: t('座', 'peaks'), fact: t('常聽到的「百岳」只是其中挑選出的 100 座。', 'The famous “100 Peaks” are just a selection of them.') },
  { q: t('台北 101 到塔尖有多高？', 'How tall is Taipei 101, to the tip?'), answer: 508, unit: t('公尺', 'm'), fact: t('2004 年完工時是世界最高的大樓。', 'It was the world’s tallest building when completed in 2004.') },
  { q: t('一年（非閏年）有幾個小時？', 'How many hours in a (non-leap) year?'), answer: 8760, unit: t('小時', 'hours'), fact: t('365 × 24 = 8760。', '365 × 24 = 8,760.') },
  { q: t('成年人身上大約有幾塊骨頭？', 'About how many bones does an adult have?'), answer: 206, unit: t('塊', 'bones'), fact: t('嬰兒的骨頭更多，長大後有些會癒合在一起。', 'Babies have more; some fuse together as we grow.') },
  { q: t('地球到月球的平均距離大約是幾公里？', 'Average distance from Earth to the Moon, in km?'), answer: 384400, unit: t('公里', 'km'), fact: t('光走這段路大約只要 1.3 秒。', 'Light covers it in about 1.3 seconds.') },
  { q: t('玉山主峰海拔幾公尺？', 'How high is Yushan (Jade Mountain)?'), answer: 3952, unit: t('公尺', 'm'), fact: t('玉山是台灣最高峰。', 'It is Taiwan’s highest peak.') },
  { q: t('聖母峰海拔大約幾公尺？', 'About how high is Mount Everest?'), answer: 8849, unit: t('公尺', 'm'), fact: t('2020 年中國與尼泊爾共同公布 8848.86 公尺。', 'China and Nepal jointly announced 8,848.86 m in 2020.') },
  { q: t('一副撲克牌（不含鬼牌），A 算 1、J Q K 算 11 12 13，全部加起來是多少？', 'In a deck without jokers (A=1, J/Q/K=11/12/13), what do all cards add up to?'), answer: 364, unit: t('', ''), fact: t('每種花色 1 加到 13 是 91，四種花色就是 364，差一點就是一年的天數。', 'Each suit sums to 91; four suits make 364, almost a year.') },
  { q: t('標準鋼琴有幾個琴鍵？', 'How many keys on a standard piano?'), answer: 88, unit: t('鍵', 'keys'), fact: t('52 個白鍵加 36 個黑鍵。', '52 white keys and 36 black keys.') },
  { q: t('如果每分鐘心跳 70 下，一天會跳幾下？', 'At 70 beats per minute, how many heartbeats in a day?'), answer: 100800, unit: t('下', 'beats'), fact: t('70 × 60 × 24 = 100,800。', '70 × 60 × 24 = 100,800.') },
  { q: t('富士山海拔幾公尺？', 'How high is Mount Fuji?'), answer: 3776, unit: t('公尺', 'm'), fact: t('比玉山矮了 176 公尺。', 'It is 176 m lower than Yushan.') },
  { q: t('一週有幾分鐘？', 'How many minutes in a week?'), answer: 10080, unit: t('分鐘', 'minutes'), fact: t('7 × 24 × 60 = 10,080。', '7 × 24 × 60 = 10,080.') },
  { q: t('西洋棋棋盤有幾格？', 'How many squares on a chessboard?'), answer: 64, unit: t('格', 'squares'), fact: t('8 × 8 = 64。', '8 × 8 = 64.') },
  { q: t('一年大約有幾週？', 'About how many weeks in a year?'), answer: 52, unit: t('週', 'weeks'), fact: t('365 ÷ 7 ≈ 52.1。', '365 ÷ 7 ≈ 52.1.') },
  { q: t('台灣本島南北長大約幾公里？', 'About how long is Taiwan’s main island, north to south?'), answer: 394, unit: t('公里', 'km'), fact: t('從富貴角到鵝鑾鼻大約 394 公里。', 'From Fuguijiao to Eluanbi is about 394 km.') },
  { q: t('成年人含智齒大約有幾顆恆牙？', 'How many adult teeth, counting wisdom teeth?'), answer: 32, unit: t('顆', 'teeth'), fact: t('有些人智齒沒長出來，所以會少於 32 顆。', 'Some people never grow wisdom teeth, so they have fewer.') },
  { q: t('一場足球比賽（不含延長賽）踢幾分鐘？', 'How long is a football (soccer) match, without extra time?'), answer: 90, unit: t('分鐘', 'minutes'), fact: t('上下半場各 45 分鐘。', 'Two halves of 45 minutes.') },
  { q: t('全程馬拉松大約幾公里？', 'About how long is a full marathon?'), answer: 42, unit: t('公里', 'km'), fact: t('正確是 42.195 公里。', 'Exactly 42.195 km.') },
  { q: t('光每秒大約跑幾公里？', 'About how far does light travel in one second?'), answer: 300000, unit: t('公里', 'km'), fact: t('精確約 299,792 公里，一秒可繞地球七圈半。', 'About 299,792 km: seven and a half times round the Earth.') },
  { q: t('一年裡有 31 天的月份有幾個？', 'How many months have 31 days?'), answer: 7, unit: t('個', 'months'), fact: t('1、3、5、7、8、10、12 月。', 'Jan, Mar, May, Jul, Aug, Oct, Dec.') },
];

/* ---------- 神標題：情境題 ---------- */
export const CAPTION_SCENES: Text[] = [
  t('貓坐在筆電鍵盤上，螢幕出現一整頁的「jjjjjjjj」', 'A cat sits on the laptop; the screen fills with “jjjjjjjj”'),
  t('爸爸第一次用視訊，鏡頭只拍到他的額頭', 'Dad’s first video call: the camera only shows his forehead'),
  t('線上會議中，有人忘了關麥克風，傳來炒菜的聲音', 'Mid-meeting, someone’s mic is on and you hear frying'),
  t('小狗穿上新雨衣，結果坐在門口一動也不動', 'The dog wears its new raincoat and refuses to move'),
  t('全家福拍好了，只有阿嬤看著另一個方向', 'The family photo is perfect, except Grandma is looking elsewhere'),
  t('外送到了，你才發現地址填成公司', 'The delivery arrives… at your office address'),
  t('健身房第一天，你在跑步機前找不到開始鍵', 'First day at the gym: you can’t find the treadmill’s start button'),
  t('鬧鐘響了五次，第六次是媽媽本人', 'The alarm rang five times; the sixth was Mom in person'),
  t('朋友傳「我五分鐘到」，那是一小時前的訊息', '“Five minutes away,” your friend texted an hour ago'),
  t('畢業合照按下快門的瞬間，有人打了噴嚏', 'Someone sneezes the instant the class photo is taken'),
];

/* ---------- 故事接龍 ---------- */
export const STORY_OPENINGS: Text[] = [
  t('那天早上，公園的鴿子突然排成一個箭頭。', 'That morning, the pigeons in the park lined up into an arrow.'),
  t('我打開冰箱，發現裡面有一張寫給我的紙條。', 'I opened the fridge and found a note addressed to me.'),
  t('颱風假的第一天，整棟大樓都停電了。', 'On the first typhoon day off, the whole building lost power.'),
  t('旅行團在山上遇到一隻自稱導遊的貓。', 'Our tour group met a cat on the mountain who claimed to be a guide.'),
  t('外婆的舊皮箱裡，躺著一張手畫的地圖。', 'In Grandma’s old suitcase lay a hand-drawn map.'),
  t('同學會的邀請函，寄到了二十年後的我手上。', 'The class reunion invitation reached me twenty years later.'),
];
export const STORY_WORDS: Text[] = [
  t('雨傘', 'umbrella'), t('珍珠奶茶', 'bubble tea'), t('燈塔', 'lighthouse'), t('恐龍', 'dinosaur'), t('滷肉飯', 'braised pork rice'),
  t('望遠鏡', 'telescope'), t('腳踏車', 'bicycle'), t('生日蛋糕', 'birthday cake'), t('機器人', 'robot'), t('魔術師', 'magician'),
  t('外星人', 'alien'), t('鋼琴', 'piano'), t('火車便當', 'train lunchbox'), t('夜市', 'night market'), t('圖書館', 'library'),
  t('氣球', 'balloon'), t('魚丸', 'fish ball'), t('紅綠燈', 'traffic light'), t('拖鞋', 'slippers'), t('鬧鐘', 'alarm clock'),
];

/* ---------- 價值卡排序（一般版、教會版 C22 幸福排序） ---------- */
export const VALUE_DECKS: Record<'general' | 'church', Text[]> = {
  general: [
    t('家庭', 'Family'), t('健康', 'Health'), t('自由', 'Freedom'), t('穩定', 'Stability'), t('挑戰', 'Challenge'), t('公平', 'Fairness'),
    t('成長', 'Growth'), t('友誼', 'Friendship'), t('誠實', 'Honesty'), t('創意', 'Creativity'), t('安全感', 'Security'), t('貢獻', 'Contribution'),
  ],
  church: [
    t('家庭', 'Family'), t('健康', 'Health'), t('平安', 'Peace'), t('信仰', 'Faith'), t('愛', 'Love'), t('喜樂', 'Joy'),
    t('友誼', 'Friendship'), t('夢想', 'Dreams'), t('服事', 'Serving'), t('盼望', 'Hope'), t('自由', 'Freedom'), t('成長', 'Growth'),
  ],
};

/* ---------- 問答：節慶、聖經入門（C26） ---------- */
export interface TriviaQuestion {
  q: Text;
  options: Text[];
  answer: number;
  explain: Text;
}
import type { TriviaPack } from './names.ts';
export { TRIVIA_PACK_NAMES, type TriviaPack } from './names.ts';
export const TRIVIA: Record<TriviaPack, TriviaQuestion[]> = {
  festival: [
    { q: t('中秋節是農曆哪一天？', 'When is the Mid-Autumn Festival (lunar calendar)?'), options: [t('八月十五', '8th month, 15th day'), t('五月初五', '5th month, 5th day'), t('正月十五', '1st month, 15th day'), t('七月初七', '7th month, 7th day')], answer: 0, explain: t('這天月亮最圓；在台灣還流行烤肉、吃月餅和柚子。', 'The moon is fullest; in Taiwan people barbecue and eat mooncakes and pomelos.') },
    { q: t('端午節最常吃的是？', 'What do people eat at the Dragon Boat Festival?'), options: [t('月餅', 'Mooncakes'), t('粽子', 'Rice dumplings (zongzi)'), t('湯圓', 'Tangyuan'), t('潤餅', 'Spring rolls')], answer: 1, explain: t('相傳是紀念詩人屈原，也有划龍舟、掛香包的習俗。', 'Traditionally linked to the poet Qu Yuan; there are dragon boat races too.') },
    { q: t('元宵節有什麼習俗？', 'A Lantern Festival custom?'), options: [t('掃墓', 'Tomb sweeping'), t('吃月餅', 'Eating mooncakes'), t('提燈籠、猜燈謎', 'Lanterns and riddles'), t('登高', 'Climbing heights')], answer: 2, explain: t('農曆正月十五，是新年後第一個月圓的晚上。', 'The 15th day of the first lunar month: the first full moon of the year.') },
    { q: t('清明節主要會做什麼？', 'What do people mainly do at Qingming?'), options: [t('划龍舟', 'Dragon boat racing'), t('掃墓祭祖', 'Visit and tidy family graves'), t('交換禮物', 'Exchange gifts'), t('賞月', 'Moon viewing')], answer: 1, explain: t('在國曆 4 月 4 日到 6 日之間；台灣也有吃潤餅的習俗。', 'It falls between April 4 and 6; in Taiwan people also eat spring rolls.') },
    { q: t('除夕夜全家一起吃的那頓飯叫做？', 'The family dinner on Lunar New Year’s Eve is called?'), options: [t('圍爐', 'Weilu (gathering round the pot)'), t('尾牙', 'Weiya'), t('抓周', 'Zhuazhou'), t('做十六', 'Zuo shiliu')], answer: 0, explain: t('吃完常會發壓歲錢紅包。', 'Red envelopes are often given afterwards.') },
    { q: t('七夕的傳說主角是？', 'Who are the lovers in the Qixi legend?'), options: [t('嫦娥和后羿', 'Chang’e and Houyi'), t('梁山伯和祝英台', 'Liang and Zhu'), t('牛郎和織女', 'The Cowherd and the Weaver Girl'), t('白娘子和許仙', 'Lady White and Xu Xian')], answer: 2, explain: t('農曆七月七日，在台灣也被當成情人節。', 'On the 7th day of the 7th lunar month, also celebrated as a Valentine’s Day.') },
    { q: t('重陽節是農曆哪一天？', 'When is the Double Ninth Festival?'), options: [t('三月初三', '3rd month, 3rd day'), t('九月初九', '9th month, 9th day'), t('十月初十', '10th month, 10th day'), t('六月初六', '6th month, 6th day')], answer: 1, explain: t('「九」和「久」同音，台灣把這天訂為老人節。', '“Nine” sounds like “long-lasting”; Taiwan marks it as Senior Citizens’ Day.') },
    { q: t('聖誕節是國曆哪一天？', 'What date is Christmas Day?'), options: [t('12 月 24 日', 'Dec 24'), t('12 月 25 日', 'Dec 25'), t('1 月 1 日', 'Jan 1'), t('2 月 14 日', 'Feb 14')], answer: 1, explain: t('12 月 24 日晚上是平安夜。', 'The night of Dec 24 is Christmas Eve.') },
    { q: t('冬至在台灣常吃什麼？', 'What do people in Taiwan eat at the winter solstice?'), options: [t('粽子', 'Zongzi'), t('月餅', 'Mooncakes'), t('湯圓', 'Tangyuan'), t('年糕', 'New Year cake')], answer: 2, explain: t('冬至是北半球白天最短的一天。', 'It is the shortest day of the year in the Northern Hemisphere.') },
    { q: t('美國的感恩節在什麼時候？', 'When is American Thanksgiving?'), options: [t('11 月第四個星期四', '4th Thursday of November'), t('10 月最後一天', 'Last day of October'), t('11 月 1 日', 'November 1'), t('12 月第一個星期一', '1st Monday of December')], answer: 0, explain: t('傳統上會吃火雞，和家人一起表達感謝。', 'Families traditionally share turkey and give thanks.') },
    { q: t('尾牙是農曆哪一天？', 'When is Weiya (year-end banquet)?'), options: [t('正月初一', '1st month, 1st day'), t('八月十五', '8th month, 15th day'), t('十二月十六', '12th month, 16th day'), t('十二月三十', '12th month, 30th day')], answer: 2, explain: t('老闆請員工吃飯，感謝一年的辛苦。', 'Employers treat staff to a feast to thank them for the year.') },
    { q: t('春節時大人給小孩的紅包又叫？', 'Red envelopes given to children at New Year are also called?'), options: [t('零用錢', 'Pocket money'), t('壓歲錢', 'Yasui money'), t('年終獎金', 'Year-end bonus'), t('喜餅', 'Wedding cakes')], answer: 1, explain: t('有保佑孩子平安長大的祝福。', 'It carries a blessing for children to grow up safe.') },
    { q: t('端午節划龍舟，相傳是為了紀念誰？', 'The Dragon Boat Festival is said to remember whom?'), options: [t('屈原', 'Qu Yuan'), t('孔子', 'Confucius'), t('岳飛', 'Yue Fei'), t('李白', 'Li Bai')], answer: 0, explain: t('相傳戰國時代楚國詩人屈原投江，百姓划船去找他。', 'Legend says people rowed out to search for the poet Qu Yuan.') },
    { q: t('中秋節最有名的傳說裡，誰飛上了月亮？', 'In the best-known Mid-Autumn legend, who flew to the moon?'), options: [t('嫦娥', 'Chang’e'), t('織女', 'The Weaver Girl'), t('媽祖', 'Mazu'), t('王母娘娘', 'The Queen Mother')], answer: 0, explain: t('「嫦娥奔月」是中秋最常講的故事。', '“Chang’e flies to the moon” is the classic Mid-Autumn tale.') },
    { q: t('元宵節是農曆哪一天？', 'When is the Lantern Festival (lunar calendar)?'), options: [t('正月十五', '1st month, 15th day'), t('正月初一', '1st month, 1st day'), t('二月初二', '2nd month, 2nd day'), t('三月初三', '3rd month, 3rd day')], answer: 0, explain: t('新年後第一個月圓的晚上。', 'The first full moon of the new year.') },
    { q: t('清明節大約在國曆什麼時候？', 'Roughly when is Qingming on the solar calendar?'), options: [t('4 月 4 日或 5 日前後', 'Around April 4 or 5'), t('1 月 1 日', 'January 1'), t('6 月中', 'Mid-June'), t('10 月底', 'Late October')], answer: 0, explain: t('清明是二十四節氣之一，所以國曆日期幾乎固定。', 'Qingming is a solar term, so its date barely moves.') },
    { q: t('萬聖節小朋友挨家挨戶時常說？', 'What do children say door to door at Halloween?'), options: [t('不給糖就搗蛋', 'Trick or treat'), t('恭喜發財', 'Wishing you wealth'), t('聖誕快樂', 'Merry Christmas'), t('中秋快樂', 'Happy Mid-Autumn')], answer: 0, explain: t('英文是 “Trick or treat”。', 'In English: “Trick or treat!”') },
    { q: t('復活節常見的象徵是？', 'A common Easter symbol?'), options: [t('彩蛋和兔子', 'Painted eggs and rabbits'), t('月餅', 'Mooncakes'), t('龍舟', 'Dragon boats'), t('紅包', 'Red envelopes')], answer: 0, explain: t('彩蛋象徵新生命，紀念耶穌復活。', 'Eggs stand for new life, remembering the resurrection.') },
    { q: t('台灣的母親節是哪一天？', 'When is Mother’s Day in Taiwan?'), options: [t('5 月第二個星期日', 'Second Sunday of May'), t('3 月第一個星期日', 'First Sunday of March'), t('8 月 8 日', 'August 8'), t('12 月第一個星期日', 'First Sunday of December')], answer: 0, explain: t('8 月 8 日是台灣的父親節，因為「八八」念起來像「爸爸」。', 'August 8 is Father’s Day: “ba-ba” sounds like “dad”.') },
    { q: t('過年把「福」字倒過來貼，是什麼意思？', 'Why hang the character 福 upside down at New Year?'), options: [t('福到了', 'Blessing has arrived'), t('貼錯了', 'It is a mistake'), t('怕被偷', 'So no one steals it'), t('祝你生日快樂', 'Happy birthday')], answer: 0, explain: t('「倒」和「到」同音，「福倒了」就是「福到了」。', '“Upside down” (dao) sounds like “arrived” (dao).') },
  ],
  bible: [
    { q: t('建造方舟躲過大洪水的是誰？', 'Who built the ark before the great flood?'), options: [t('摩西', 'Moses'), t('挪亞', 'Noah'), t('亞伯拉罕', 'Abraham'), t('約瑟', 'Joseph')], answer: 1, explain: t('故事在創世記第 6 到 9 章。', 'The story is in Genesis 6–9.') },
    { q: t('用機弦和石子打敗巨人歌利亞的是誰？', 'Who defeated the giant Goliath with a sling and a stone?'), options: [t('掃羅', 'Saul'), t('參孫', 'Samson'), t('大衛', 'David'), t('所羅門', 'Solomon')], answer: 2, explain: t('記載在撒母耳記上第 17 章。', 'Recorded in 1 Samuel 17.') },
    { q: t('帶領以色列人出埃及的是誰？', 'Who led the Israelites out of Egypt?'), options: [t('摩西', 'Moses'), t('約書亞', 'Joshua'), t('以利亞', 'Elijah'), t('但以理', 'Daniel')], answer: 0, explain: t('記載在出埃及記。', 'Told in the book of Exodus.') },
    { q: t('耶穌出生在哪裡？', 'Where was Jesus born?'), options: [t('耶路撒冷', 'Jerusalem'), t('拿撒勒', 'Nazareth'), t('伯利恆', 'Bethlehem'), t('迦百農', 'Capernaum')], answer: 2, explain: t('路加福音第 2 章記載了這個故事。', 'Luke 2 tells the story.') },
    { q: t('被大魚吞進肚子三天三夜的先知是？', 'Which prophet spent three days and nights inside a great fish?'), options: [t('約拿', 'Jonah'), t('以賽亞', 'Isaiah'), t('耶利米', 'Jeremiah'), t('撒母耳', 'Samuel')], answer: 0, explain: t('記載在約拿書。', 'Told in the book of Jonah.') },
    { q: t('耶穌用五個餅、兩條魚餵飽了大約多少男人？', 'With five loaves and two fish, Jesus fed about how many men?'), options: [t('五百', '500'), t('一千', '1,000'), t('五千', '5,000'), t('一萬', '10,000')], answer: 2, explain: t('四本福音書都有記載，例如馬太福音第 14 章。', 'All four Gospels record it, e.g. Matthew 14.') },
    { q: t('耶穌在迦拿的婚宴上行了什麼神蹟？', 'What miracle did Jesus perform at the wedding in Cana?'), options: [t('平靜風浪', 'Calmed a storm'), t('把水變成酒', 'Turned water into wine'), t('在水面上走', 'Walked on water'), t('醫好瞎眼的人', 'Healed a blind man')], answer: 1, explain: t('約翰福音第 2 章說這是耶穌行的第一個神蹟。', 'John 2 calls it Jesus’ first sign.') },
    { q: t('創世記說，神在第幾天歇了一切的工？', 'In Genesis, on which day did God rest?'), options: [t('第五天', 'Fifth'), t('第六天', 'Sixth'), t('第七天', 'Seventh'), t('第八天', 'Eighth')], answer: 2, explain: t('創世記第 2 章第 2 節。', 'Genesis 2:2.') },
    { q: t('十誡刻在什麼上面？', 'What were the Ten Commandments written on?'), options: [t('兩塊石版', 'Two stone tablets'), t('羊皮卷', 'A scroll'), t('木板', 'Wooden boards'), t('銅板', 'Bronze plates')], answer: 0, explain: t('出埃及記 31:18。', 'Exodus 31:18.') },
    { q: t('聖經的第一卷書是？', 'The first book of the Bible?'), options: [t('創世記', 'Genesis'), t('出埃及記', 'Exodus'), t('馬太福音', 'Matthew'), t('詩篇', 'Psalms')], answer: 0, explain: t('第一句是「起初，神創造天地」。', 'It opens: “In the beginning God created the heavens and the earth.”') },
    { q: t('新約的第一卷書是？', 'The first book of the New Testament?'), options: [t('馬太福音', 'Matthew'), t('約翰福音', 'John'), t('使徒行傳', 'Acts'), t('羅馬書', 'Romans')], answer: 0, explain: t('新約從四卷福音書開始。', 'The New Testament begins with the four Gospels.') },
    { q: t('耶穌揀選了幾位使徒？', 'How many apostles did Jesus choose?'), options: [t('12 位', '12'), t('7 位', '7'), t('10 位', '10'), t('40 位', '40')], answer: 0, explain: t('路加福音 6:13–16。', 'Luke 6:13–16.') },
    { q: t('詩篇裡有很多詩是誰寫的？', 'Who wrote many of the Psalms?'), options: [t('大衛', 'David'), t('摩西', 'Moses'), t('保羅', 'Paul'), t('彼得', 'Peter')], answer: 0, explain: t('許多詩篇標明是「大衛的詩」。', 'Many psalms are titled “A psalm of David”.') },
    { q: t('「好撒馬利亞人」的比喻在教什麼？', 'What does the Good Samaritan parable teach?'), options: [t('愛鄰舍、幫助有需要的人', 'Love your neighbour and help those in need'), t('要努力賺錢', 'Work hard for money'), t('不要出遠門', 'Never travel far'), t('只幫認識的人', 'Only help people you know')], answer: 0, explain: t('路加福音 10:25–37。', 'Luke 10:25–37.') },
    { q: t('浪子回家時，父親做了什麼？', 'When the prodigal son came home, what did his father do?'), options: [t('跑去抱他、為他擺宴席', 'Ran to hug him and threw a feast'), t('罵他一頓', 'Scolded him'), t('叫他去當僕人', 'Made him a servant'), t('假裝沒看到', 'Ignored him')], answer: 0, explain: t('路加福音 15:11–32。', 'Luke 15:11–32.') },
    { q: t('耶穌在哪一條河受洗？', 'In which river was Jesus baptized?'), options: [t('約旦河', 'The Jordan'), t('尼羅河', 'The Nile'), t('幼發拉底河', 'The Euphrates'), t('底格里斯河', 'The Tigris')], answer: 0, explain: t('馬太福音 3:13–17。', 'Matthew 3:13–17.') },
    { q: t('「愛是恆久忍耐，又有恩慈」出自哪裡？', 'Where is “Love is patient, love is kind” from?'), options: [t('哥林多前書 13 章', '1 Corinthians 13'), t('創世記 1 章', 'Genesis 1'), t('詩篇 23 篇', 'Psalm 23'), t('約翰福音 3 章', 'John 3')], answer: 0, explain: t('常被稱為「愛的篇章」。', 'Often called “the love chapter”.') },
    { q: t('「耶和華是我的牧者，我必不致缺乏」是詩篇第幾篇？', '“The Lord is my shepherd, I shall not want” is which psalm?'), options: [t('第 23 篇', 'Psalm 23'), t('第 1 篇', 'Psalm 1'), t('第 91 篇', 'Psalm 91'), t('第 119 篇', 'Psalm 119')], answer: 0, explain: t('詩篇 23:1。', 'Psalm 23:1.') },
    { q: t('從方舟飛出去、叼回橄欖葉的是什麼鳥？', 'Which bird brought an olive leaf back to the ark?'), options: [t('鴿子', 'A dove'), t('烏鴉', 'A raven'), t('老鷹', 'An eagle'), t('麻雀', 'A sparrow')], answer: 0, explain: t('創世記 8:11。', 'Genesis 8:11.') },
    { q: t('約翰福音記載，耶穌復活後先向誰顯現？', 'In John’s Gospel, whom did the risen Jesus appear to first?'), options: [t('抹大拉的馬利亞', 'Mary Magdalene'), t('彼得', 'Peter'), t('多馬', 'Thomas'), t('猶大', 'Judas')], answer: 0, explain: t('約翰福音 20:11–18。', 'John 20:11–18.') },
  ],
};

/* ---------- 你懂我嗎・雙人版 ---------- */
export interface CoupleQuestion {
  q: Text;
  options: Text[];
}
export const COUPLE_QUESTIONS: Record<'light' | 'deep', CoupleQuestion[]> = {
  light: [
    { q: t('週末最想做什麼？', 'What do you most want to do on the weekend?'), options: [t('宅在家', 'Stay home'), t('出門走走', 'Go out'), t('找朋友', 'See friends'), t('補眠', 'Catch up on sleep')] },
    { q: t('最想一起去的旅行？', 'Dream trip together?'), options: [t('海島', 'An island'), t('山上小屋', 'A mountain cabin'), t('大城市', 'A big city'), t('在地小旅行', 'A local getaway')] },
    { q: t('今晚想吃？', 'Dinner tonight?'), options: [t('火鍋', 'Hot pot'), t('日式料理', 'Japanese'), t('夜市小吃', 'Night market snacks'), t('自己煮', 'Cook at home')] },
    { q: t('收到哪種禮物最開心？', 'Which gift makes you happiest?'), options: [t('實用的東西', 'Something useful'), t('手寫卡片', 'A handwritten card'), t('一起出去玩', 'An outing together'), t('驚喜', 'A surprise')] },
    { q: t('看電影選？', 'Movie pick?'), options: [t('喜劇', 'Comedy'), t('愛情', 'Romance'), t('動作', 'Action'), t('恐怖', 'Horror')] },
    { q: t('理想的約會時段？', 'Ideal time for a date?'), options: [t('早上', 'Morning'), t('下午', 'Afternoon'), t('晚上', 'Evening'), t('深夜', 'Late night')] },
    { q: t('旅行時誰負責規劃？', 'Who plans the trip?'), options: [t('我', 'Me'), t('對方', 'My partner'), t('一起', 'Together'), t('都不規劃', 'Nobody')] },
    { q: t('一起運動選？', 'Exercise together?'), options: [t('散步', 'A walk'), t('騎腳踏車', 'Cycling'), t('爬山', 'Hiking'), t('能不動就不動', 'Rather not')] },
  ],
  deep: [
    { q: t('意見不合後，通常會？', 'After a disagreement, you usually…'), options: [t('想馬上講清楚', 'Want to talk it out now'), t('先冷靜一下', 'Need to cool down first'), t('吃點東西就好', 'Feel better after food'), t('假裝沒事', 'Act like nothing happened')] },
    { q: t('心情不好時最需要？', 'When you feel down, you need…'), options: [t('抱抱', 'A hug'), t('安靜陪著', 'Quiet company'), t('幫我出主意', 'Advice'), t('帶我吃好吃的', 'Good food')] },
    { q: t('最能感受到被愛的方式？', 'You feel most loved through…'), options: [t('說出口的話', 'Words'), t('陪伴的時間', 'Time together'), t('貼心的行動', 'Thoughtful actions'), t('小禮物', 'Small gifts')] },
    { q: t('五年後最想一起完成？', 'In five years, you most want to…'), options: [t('去很多地方旅行', 'Travel to many places'), t('存到一筆錢', 'Save up'), t('一起學新技能', 'Learn a skill together'), t('有自己的家', 'Have our own home')] },
    { q: t('最欣賞對方哪一點？', 'What do you value most in a partner?'), options: [t('誠實', 'Honesty'), t('幽默', 'Humor'), t('體貼', 'Kindness'), t('上進', 'Drive')] },
    { q: t('理想的週日早晨？', 'Ideal Sunday morning?'), options: [t('睡到中午', 'Sleep till noon'), t('一起吃早午餐', 'Brunch together'), t('一起運動', 'Exercise together'), t('各自做自己的事', 'Each do our own thing')] },
  ],
};

/* ---------- 約會骰子 ---------- */
export const DATE_DICE: { label: Text; faces: Text[] }[] = [
  { label: t('地點', 'Place'), faces: [t('夜市', 'Night market'), t('河濱公園', 'Riverside park'), t('美術館或展覽', 'Museum or exhibition'), t('在家', 'At home'), t('老街', 'Old street'), t('咖啡廳', 'Café')] },
  { label: t('預算', 'Budget'), faces: [t('0 元', 'Free'), t('200 元以內', 'Under NT$200'), t('500 元以內', 'Under NT$500'), t('1000 元以內', 'Under NT$1,000'), t('一人出一半', 'Split it'), t('猜拳決定誰請', 'Rock-paper-scissors decides')] },
  { label: t('主題', 'Theme'), faces: [t('全程不滑手機', 'No phones'), t('穿同色系衣服', 'Match colors'), t('互相幫對方拍一張好看的照片', 'Take a great photo of each other'), t('吃一樣沒吃過的食物', 'Try a new food'), t('一人準備一個小驚喜', 'Each brings a small surprise'), t('聊聊第一次見面', 'Talk about when you first met')] },
];
