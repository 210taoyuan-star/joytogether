// 情境入口頁：針對「急著找」的搜尋詞（尾牙破冰、團建、不用下載的聚會遊戲…）各做一頁，推薦合適的遊戲。
// 建置時由 scripts/landing.ts 產生靜態 HTML（搜尋引擎讀得到），伺服器的 sitemap.xml 也用這份清單。
import type { GameId } from './types.ts';

/** 依人數分組，首頁和 /scenes/ 總覽都照這個順序排。 */
export type SceneGroup = 'duo' | 'small' | 'mid' | 'large';
export const SCENE_GROUPS: { id: SceneGroup; icon: string; name: { zh: string; en: string } }[] = [
  { id: 'duo', icon: '👫', name: { zh: '2–4 人', en: '2–4 people' } },
  { id: 'small', icon: '🙌', name: { zh: '5–15 人・小團體', en: '5–15 · small group' } },
  { id: 'mid', icon: '🚌', name: { zh: '15–50 人・中型團體', en: '15–50 · mid-size group' } },
  { id: 'large', icon: '🎤', name: { zh: '50 人以上・大型活動', en: '50+ · big event' } },
];

/** 跟誰玩：一個情境可以有好幾種對象。 */
export type SceneAudience = 'coworkers' | 'family' | 'friends' | 'couple' | 'kids' | 'elders' | 'community';
export const SCENE_AUDIENCES: { id: SceneAudience; icon: string; name: { zh: string; en: string } }[] = [
  { id: 'coworkers', icon: '💼', name: { zh: '同事', en: 'Coworkers' } },
  { id: 'family', icon: '🏠', name: { zh: '家人', en: 'Family' } },
  { id: 'friends', icon: '🥂', name: { zh: '朋友同學', en: 'Friends' } },
  { id: 'couple', icon: '💑', name: { zh: '情侶', en: 'Couples' } },
  { id: 'kids', icon: '🧒', name: { zh: '小朋友', en: 'Kids' } },
  { id: 'elders', icon: '👵', name: { zh: '長輩', en: 'Seniors' } },
  { id: 'community', icon: '⛪', name: { zh: '教會・社區・學校', en: 'Church, community, school' } },
];

/** 預計效果：想讓這場活動達到什麼。 */
export type SceneGoal = 'icebreak' | 'hype' | 'teamwork' | 'closer' | 'learn';
export const SCENE_GOALS: { id: SceneGoal; icon: string; name: { zh: string; en: string } }[] = [
  { id: 'icebreak', icon: '🧊', name: { zh: '破冰認識', en: 'Break the ice' } },
  { id: 'hype', icon: '🔥', name: { zh: '炒熱氣氛', en: 'Liven it up' } },
  { id: 'teamwork', icon: '🤝', name: { zh: '團隊合作', en: 'Teamwork' } },
  { id: 'closer', icon: '💬', name: { zh: '拉近感情', en: 'Get closer' } },
  { id: 'learn', icon: '🧠', name: { zh: '動腦學習', en: 'Learn & think' } },
];

/** 有多少時間：空檔幾分鐘、半小時、還是一整段活動。 */
export type SceneTime = 'short' | 'mid' | 'long';
export const SCENE_TIMES: { id: SceneTime; icon: string; name: { zh: string; en: string } }[] = [
  { id: 'short', icon: '⏱️', name: { zh: '10 分鐘內', en: 'Under 10 min' } },
  { id: 'mid', icon: '⏳', name: { zh: '半小時左右', en: 'About 30 min' } },
  { id: 'long', icon: '🕐', name: { zh: '1 小時以上', en: '1 hour+' } },
];

export interface Scene {
  slug: string;
  lang: 'zh' | 'en';
  group: SceneGroup;
  who: SceneAudience[];
  goals: SceneGoal[];
  time: SceneTime[];
  /** 按鈕上的短名稱。 */
  label: string;
  title: string;
  /** 搜尋結果下方那段描述，150 字內。 */
  description: string;
  h1: string;
  intro: string;
  games: GameId[];
  tips: string[];
  faq: { q: string; a: string }[];
}

const COMMON_FAQ_ZH = [
  { q: '需要下載 App 嗎？', a: '不用。主持人開一場後，大家用手機相機掃 QR 碼或點連結就能加入，iPhone、Android 都可以。' },
  { q: '要付費嗎？', a: '基本遊戲免費。企業客製題目、放 Logo、超大型活動控場等進階功能之後會提供付費方案。' },
  { q: '人數不夠怎麼辦？', a: '大部分遊戲可以加入清楚標示的 AI 玩家補位；需要真人互動的遊戲會註明「只限真人」。' },
];

export const SCENES: Scene[] = [
  {
    slug: 'weiya-icebreaker', lang: 'zh', group: 'large', who: ['coworkers'], goals: ['icebreak', 'hype'], time: ['short', 'mid'], label: '尾牙春酒',
    title: '尾牙破冰遊戲推薦｜免下載、手機掃碼就能玩 - JoyTogether',
    description: '尾牙、春酒冷場怎麼辦？主持人開一場、同事手機掃 QR 碼就能加入。找人賓果、誰是臥底、價值拍賣會等破冰遊戲，5 分鐘炒熱全場。',
    h1: '尾牙破冰遊戲：手機掃一下，全場馬上熱起來',
    intro: '尾牙最怕開場冷、各部門各坐各的。這些遊戲都不用下載 App，主持人把 QR 碼投影到大螢幕，大家拿手機一掃就加入，跨部門的同事也能自然聊起來。',
    games: ['bingo', 'commonGround', 'whoMost', 'auction', 'hotPotato', 'undercover', 'mathRush', 'wheel'],
    tips: ['開場先玩「找人賓果」，逼大家離開座位認識別桌同事。', '主菜上桌前玩 5 分鐘的「數學快手」或「燙手山芋」，節奏快、不用想太多。', '抽獎前用「價值拍賣會」暖場，大家會很投入。', '主持人可以按「投影」把邀請 QR 碼放上大螢幕。'],
    faq: [...COMMON_FAQ_ZH, { q: '可以多少人一起玩？', a: '依遊戲不同，2 人到 200 人都有；找人賓果、共同點破冰最多 200 人。' }],
  },
  {
    slug: 'team-building-10-plus', lang: 'zh', group: 'mid', who: ['coworkers'], goals: ['teamwork', 'icebreak'], time: ['mid', 'long'], label: '團隊建立',
    title: '10 人以上團建遊戲｜分隊合作、手機就能玩 - JoyTogether',
    description: '10 人以上的團隊建立活動推薦：能量塔爭奪戰分隊策略、線索尋寶、多數決、誰是臥底。手機掃碼加入，主持人一台手機就能控場。',
    h1: '10 人以上團建遊戲：分隊、合作、討論一次到位',
    intro: '人多的團建最需要「每個人都有事做」。這些遊戲會自動分隊、每人有角色，隊友要開口商量才贏得了，適合新團隊磨合或跨部門工作坊。',
    games: ['energyTower', 'clueHunt', 'undercover', 'majority', 'commonGround', 'lifeTown', 'tycoon', 'charades'],
    tips: ['先用「共同點破冰」找彼此的共同點，再進分隊遊戲。', '「能量塔爭奪戰」隊友看得到彼此的安排、對手看不到，最能練溝通分工。', '結束後讓每隊花 2 分鐘分享「我們怎麼分工的」，團建效果加倍。'],
    faq: [...COMMON_FAQ_ZH, { q: '適合線上會議嗎？', a: '可以。把房號或連結貼到會議聊天室，大家用手機或電腦加入即可。' }],
  },
  {
    slug: 'no-download-party-games', lang: 'zh', group: 'small', who: ['friends'], goals: ['hype', 'closer'], time: ['mid', 'long'], label: '朋友聚會',
    title: '不用下載的聚會網頁遊戲｜打開手機就能玩 - JoyTogether',
    description: '朋友聚會、家庭聚餐、同學會不知道玩什麼？JoyTogether 免下載、手機掃碼就能一起玩：商業大亨、人生小鎮、禁忌詞挑戰、比手畫腳、轉盤真心話。',
    h1: '不用下載的聚會網頁遊戲：打開手機就能一起玩',
    intro: '不想每個人都去裝 App？JoyTogether 是網頁版派對遊戲，一個人開房、其他人掃 QR 碼或點 LINE 連結就進來了，40 多款遊戲從 5 分鐘小遊戲到 30 分鐘的棋盤遊戲都有。',
    games: ['tycoon', 'lifeTown', 'taboo', 'charades', 'wheel', 'guessNumber', 'twoTruths', 'emojiQuiz'],
    tips: ['用 LINE 分享房間連結，大家點一下就加入。', '人少的時候可以加入 AI 玩家補位。', '玩完可以做「成績分享卡」，存圖發限動。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'family-gathering-games', lang: 'zh', group: 'small', who: ['family', 'elders', 'kids'], goals: ['closer', 'hype'], time: ['mid', 'long'], label: '家族聚會・過年',
    title: '家庭聚會遊戲｜過年、長輩小孩都能玩 - JoyTogether',
    description: '過年圍爐、家庭聚餐的親子遊戲：家人懂我嗎、新年挑戰王、節慶問答、聖誕線索尋寶。手機掃碼就能玩，長輩也上手。',
    h1: '家庭聚會遊戲：長輩、小孩一起玩',
    intro: '家人聚在一起，除了滑手機也可以一起玩手機。這些遊戲規則簡單、內容溫馨，讓三代同堂也有共同話題。',
    games: ['knowMe', 'newYear', 'festQuiz', 'clueHunt', 'gratitude', 'animalQuiz', 'wheel', 'lifeTown'],
    tips: ['「線索尋寶」可以選家庭詞庫或聖誕詞庫。', '「家人懂我嗎」最適合讓孩子更了解爸媽、爸媽更了解孩子。', '字可以切換成英文，海外的家人也能一起玩。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'couple-date-games', lang: 'zh', group: 'duo', who: ['couple'], goals: ['closer'], time: ['mid', 'long'], label: '情侶約會',
    title: '情侶約會遊戲｜增進感情的雙人問答 - JoyTogether',
    description: '情侶、夫妻的雙人遊戲：愛的 36 個問題、默契大考驗、我們的未來、約會骰子。打開手機就能玩，聊出平常沒聊過的話題。',
    h1: '情侶約會遊戲：兩個人也能玩得很深',
    intro: '約會不知道聊什麼？這些雙人遊戲用問題和小挑戰帶出平常不會聊的話題，輕鬆的、走心的都有。',
    games: ['love36', 'couple', 'loveConnect', 'ourFuture', 'dateDice', 'timeMachine', 'dailyLove', 'heartCards'],
    tips: ['「愛的 36 個問題」分三階段，建議找安靜的地方慢慢聊。', '「約會骰子」適合不知道去哪玩的時候。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'church-icebreaker-games', lang: 'zh', group: 'small', who: ['community'], goals: ['icebreak', 'closer'], time: ['short', 'mid'], label: '教會小組破冰',
    title: '教會破冰遊戲｜小組、團契、主日學都適合 - JoyTogether',
    description: '教會小組、團契、青年聚會的破冰遊戲：讚美時光、數算恩典、信心大考驗、聖經人物猜猜看。手機掃碼加入，帶出彼此鼓勵與分享。',
    h1: '教會破冰遊戲：玩得開心，也彼此造就',
    intro: '小組有新朋友、團契氣氛還沒熱起來？這些遊戲從輕鬆的破冰開始，慢慢帶到讚美、感恩和經文分享，讓每個人都被看見、被鼓勵。',
    games: ['commonGround', 'praise', 'gratitude', 'faith', 'bibleWho', 'festQuiz', 'clueHunt', 'heartCards', 'bibleVerse'],
    tips: ['新朋友多時先玩「共同點破冰」，不用分享太深也能認識彼此。', '「讚美時光」和「數算恩典」選「教會小組」題庫，最後一起禱告收尾。', '「知識問答王」選「聖經入門」，每題都附一句小解說，適合慕道友。', '聖誕聚會可以玩「線索尋寶」的聖誕詞庫。'],
    faq: [...COMMON_FAQ_ZH, { q: '慕道友或第一次來的人也能玩嗎？', a: '可以。題目從生活話題開始，聖經題都附出處和解說，答錯不會被點名。' }],
  },
  {
    slug: 'group-games', lang: 'zh', group: 'mid', who: ['kids', 'community', 'friends'], goals: ['hype', 'teamwork'], time: ['mid', 'long'], label: '團康活動',
    title: '團康遊戲推薦｜營隊、班級、社團手機就能玩 - JoyTogether',
    description: '團康活動不用準備道具：比手畫腳、禁忌詞挑戰、燙手山芋、誰是臥底、找人賓果。主持人一支手機控場，大家掃碼加入，分隊、計分自動完成。',
    h1: '團康遊戲：不用道具，一支手機帶全場',
    intro: '營隊、班級、社團的團康最怕準備麻煩、計分混亂。這些遊戲題目卡、分隊、計時、計分都由系統處理，帶領人只要負責把氣氛炒熱。',
    games: ['charades', 'taboo', 'hotPotato', 'undercover', 'bingo', 'clueHunt', 'energyTower', 'mathRush', 'logicQuiz'],
    tips: ['先玩「找人賓果」讓大家動起來，再進分隊遊戲。', '「比手畫腳」「禁忌詞挑戰」適合 6–30 人，節奏快、笑聲多。', '分隊遊戲結束後，讓各隊分享一句「我們贏在哪裡」。'],
    faq: [...COMMON_FAQ_ZH, { q: '小朋友可以玩嗎？', a: '可以。動物猜猜樂、表情符號猜謎、數學快手都適合國小以上，內容都經過篩選。' }],
  },
  {
    slug: 'dinner-table-games', lang: 'zh', group: 'small', who: ['family', 'friends'], goals: ['closer', 'hype'], time: ['short'], label: '餐桌小遊戲',
    title: '餐桌小遊戲｜吃飯聊天不冷場 - JoyTogether',
    description: '聚餐、家庭晚餐、等上菜時玩的餐桌小遊戲：幸運大轉盤、真心話卡片、多數派預言、估估看。坐著就能玩，3 到 10 分鐘一場。',
    h1: '餐桌小遊戲：等上菜的時間也能聊開',
    intro: '大家坐在一起卻各自滑手機？這些遊戲坐著就能玩、一場幾分鐘，問題輕鬆又好聊，適合聚餐、家庭晚餐或等上菜的空檔。',
    games: ['wheel', 'heartCards', 'majority', 'estimate', 'whoMost', 'guessNumber', 'emojiQuiz', 'commonGround'],
    tips: ['「幸運大轉盤」可以自己改內容，換成這桌才懂的話題。', '「真心話卡片」選輕鬆卡就好，吃飯時不用聊太深。', '「終極密碼」5 分鐘一場，最適合等上菜。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'class-reunion-games', lang: 'zh', group: 'mid', who: ['friends'], goals: ['closer', 'icebreak'], time: ['mid', 'long'], label: '同學會',
    title: '同學會遊戲｜多年不見也能馬上聊開 - JoyTogether',
    description: '同學會破冰遊戲：共同點破冰、二真一假、誰最可能、人生選擇模擬器。用手機掃碼加入，聊近況、回憶當年，不再只有寒暄。',
    h1: '同學會遊戲：從「你現在在做什麼」聊到「當年那件事」',
    intro: '多年不見的同學，常常寒暄完就不知道聊什麼。這些遊戲幫大家補上彼此的近況，也把當年的回憶找回來。',
    games: ['commonGround', 'twoTruths', 'whoMost', 'lifeChoices', 'happiness', 'caption', 'bingo', 'newYear', 'logicQuiz'],
    tips: ['「二真一假」寫三件這幾年發生的事，最快補上近況。', '「誰最可能」只公布票數，不公布誰投誰，可以放心玩。', '最後用「新年挑戰王」寫一句祝福給彼此。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'tour-group-games', lang: 'zh', group: 'mid', who: ['elders', 'friends', 'family'], goals: ['icebreak', 'hype'], time: ['mid', 'long'], label: '旅遊・遊覽車',
    title: '旅遊團遊戲｜遊覽車上、等候時手機就能玩 - JoyTogether',
    description: '旅遊團、遊覽車、員工旅遊的團康遊戲：地理達人、共同點破冰、找人賓果、估估看。領隊開一場，團員手機掃碼加入，坐著就能玩。',
    h1: '旅遊團遊戲：車程再長也不無聊',
    intro: '旅遊團的團員常常互不認識，遊覽車上一坐就是好幾個小時。這些遊戲坐著用手機就能玩，領隊一支手機帶全車，下車前大家已經變朋友。',
    games: ['commonGround', 'geoQuiz', 'bingo', 'estimate', 'majority', 'emojiQuiz', 'guessNumber', 'wheel', 'treasureQuiz'],
    tips: ['第一天先玩「共同點破冰」，團員很快找到同鄉、同好。', '前往景點的路上玩「地理達人」或「估估看」，順便介紹當地。', '「找人賓果」適合在休息站或飯店大廳玩，讓大家走動認識。', '山區訊號不穩時，選題目短、一場 5 分鐘的遊戲。'],
    faq: [...COMMON_FAQ_ZH, { q: '車上訊號不好可以玩嗎？', a: '需要網路。斷線後重新打開連結就能回到同一個房間。' }],
  },
  {
    slug: 'preschool-kids-games', lang: 'zh', group: 'duo', who: ['kids', 'family'], goals: ['learn', 'closer'], time: ['short'], label: '幼兒親子',
    title: '幼兒親子遊戲｜不識字也能玩的看圖遊戲 - JoyTogether',
    description: '給 3–6 歲還不識字的小朋友：小小看圖王用大圖和語音朗讀，認識動物、顏色、形狀、數數和生活好習慣。爸媽、阿公阿嬤一支手機陪孩子玩。',
    h1: '幼兒親子遊戲：看圖、聽聲音，不識字也能玩',
    intro: '小小孩還不會認字也沒關係。打開「朗讀」，題目和選項都會念出來；每個答案都是大大的圖片，聽到「第幾個」就點那一個。答對拿星星，答錯不扣分。',
    games: ['kidsPics', 'animalQuiz', 'emojiQuiz', 'wheel', 'commonGround'],
    tips: ['先按上方的「🔈 朗讀」打開語音，再開始遊戲。', '主持人可以選題目類型：動物、顏色形狀、數一數、找不一樣、生活好習慣。', '不識字的長輩也能用同樣的方式一起玩。', '答錯時一起大聲說一次答案，比得分更重要。'],
    faq: [...COMMON_FAQ_ZH, { q: '幾歲可以玩？', a: '「小小看圖王」適合約 3–6 歲；需要大人在旁邊陪著操作手機。' }],
  },
  {
    slug: 'community-event-icebreaker', lang: 'zh', group: 'large', who: ['community', 'elders', 'kids'], goals: ['icebreak', 'hype'], time: ['short', 'mid'], label: '社區活動熱場',
    title: '社區活動熱場遊戲｜里民、長輩、親子都能玩 - JoyTogether',
    description: '社區活動、里民大會、社區節慶的熱場遊戲：找人賓果、共同點破冰、估估看、幸運大轉盤。手機掃碼加入，長輩可開朗讀，小朋友有看圖題，全場一起熱起來。',
    h1: '社區活動熱場：老老少少一起玩',
    intro: '社區活動有長輩、有上班族、也有小朋友，最怕節目冷場。這些遊戲不用下載，主持人把 QR 碼投影出來，大家用手機一掃就加入；長輩可以打開「朗讀」，小朋友有看圖題。',
    games: ['bingo', 'commonGround', 'estimate', 'wheel', 'majority', 'festQuiz', 'kidsPics', 'caption', 'classicalQuiz'],
    tips: ['開場玩「找人賓果」，讓鄰居彼此認識，找到同一條街、同一年出生的人。', '「知識問答王」選節慶題庫，配合端午、中秋等節慶活動。', '長輩多的場次，提醒大家按上方「朗讀」，題目會念出來。', '親子區可以另外開一場「小小看圖王」。'],
    faq: [...COMMON_FAQ_ZH, { q: '長輩不太會用手機怎麼辦？', a: '可以兩三人共用一支手機，或打開「朗讀」讓題目念出來；選項都很大，點一下就好。' }],
  },
  {
    slug: 'sports-day-warmup-games', lang: 'zh', group: 'large', who: ['kids', 'community', 'coworkers'], goals: ['hype', 'teamwork'], time: ['short'], label: '運動會暖場',
    title: '運動會暖場遊戲｜開幕前、休息時間手機就能玩 - JoyTogether',
    description: '運動會、園遊會開幕前和中場休息的暖場遊戲：燙手山芋、數學快手、能量塔爭奪戰分隊對抗、比手畫腳。各隊用手機掃碼加入，司令台投影 QR 碼。',
    h1: '運動會暖場遊戲：比賽還沒開始，氣氛先熱起來',
    intro: '運動會開幕前要等人到齊、比賽中間有空檔，這些遊戲可以讓各班、各隊先熱身。司令台投影 QR 碼，大家用手機加入；分隊遊戲正好配合運動會的隊伍。',
    games: ['energyTower', 'hotPotato', 'mathRush', 'clueHunt', 'charades', 'majority', 'bingo', 'wheel'],
    tips: ['用「能量塔爭奪戰」讓紅隊、藍隊先來一場腦力對抗。', '中場休息玩 5 分鐘的「燙手山芋」或「數學快手」，節奏快、不會拖到下一個項目。', '主持人按「投影」把加入的 QR 碼和房號放上大螢幕。', '戶外陽光強，提醒大家把手機亮度調高。'],
    faq: [...COMMON_FAQ_ZH, { q: '戶外網路不好怎麼辦？', a: '需要網路才能玩；斷線後重新打開連結就能回到同一個房間。' }],
  },
  {
    slug: 'party-games-no-download', lang: 'en', group: 'small', who: ['friends', 'family'], goals: ['hype', 'closer'], time: ['mid', 'long'], label: 'Party games',
    title: 'Party Games With No Download – Scan a QR Code and Play | JoyTogether',
    description: 'Browser party games for groups: no app needed. The host opens a room, everyone scans a QR code. Icebreakers, team strategy, trivia and couple games in English and Chinese.',
    h1: 'Party games with no download: scan and play',
    intro: 'JoyTogether runs in the browser. One person opens a room and everyone else joins by scanning a QR code or tapping a link — 40+ bilingual games for teams, families, couples and events.',
    games: ['bingo', 'energyTower', 'tycoon', 'lifeTown', 'undercover', 'taboo', 'commonGround', 'love36'],
    tips: ['Project the invite QR code on a big screen for large events.', 'Fill empty seats with clearly labelled AI players.', 'Make a share card after each game for Stories or group chats.'],
    faq: [
      { q: 'Do players need to install an app?', a: 'No. Everyone joins in the browser on iPhone or Android by scanning a QR code or opening a link.' },
      { q: 'Is it free?', a: 'Core games are free. Paid options for custom questions, logos and very large events are planned.' },
      { q: 'How many people can play?', a: 'From 2 up to 200 depending on the game.' },
    ],
  },
];
