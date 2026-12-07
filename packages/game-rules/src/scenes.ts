// 情境入口頁：針對「急著找」的搜尋詞（尾牙破冰、團建、不用下載的聚會遊戲…）各做一頁，推薦合適的遊戲。
// 建置時由 scripts/landing.ts 產生靜態 HTML（搜尋引擎讀得到），伺服器的 sitemap.xml 也用這份清單。
import type { GameId } from './types.ts';

export interface Scene {
  slug: string;
  lang: 'zh' | 'en';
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
    slug: 'weiya-icebreaker', lang: 'zh',
    title: '尾牙破冰遊戲推薦｜免下載、手機掃碼就能玩 - JoyTogether',
    description: '尾牙、春酒冷場怎麼辦？主持人開一場、同事手機掃 QR 碼就能加入。找人賓果、誰是臥底、價值拍賣會等破冰遊戲，5 分鐘炒熱全場。',
    h1: '尾牙破冰遊戲：手機掃一下，全場馬上熱起來',
    intro: '尾牙最怕開場冷、各部門各坐各的。這些遊戲都不用下載 App，主持人把 QR 碼投影到大螢幕，大家拿手機一掃就加入，跨部門的同事也能自然聊起來。',
    games: ['bingo', 'commonGround', 'whoMost', 'auction', 'hotPotato', 'undercover', 'mathRush', 'wheel'],
    tips: ['開場先玩「找人賓果」，逼大家離開座位認識別桌同事。', '主菜上桌前玩 5 分鐘的「數學快手」或「燙手山芋」，節奏快、不用想太多。', '抽獎前用「價值拍賣會」暖場，大家會很投入。', '主持人可以按「投影」把邀請 QR 碼放上大螢幕。'],
    faq: [...COMMON_FAQ_ZH, { q: '可以多少人一起玩？', a: '依遊戲不同，2 人到 200 人都有；找人賓果、共同點破冰最多 200 人。' }],
  },
  {
    slug: 'team-building-10-plus', lang: 'zh',
    title: '10 人以上團建遊戲｜分隊合作、手機就能玩 - JoyTogether',
    description: '10 人以上的團隊建立活動推薦：能量塔爭奪戰分隊策略、線索尋寶、多數決、誰是臥底。手機掃碼加入，主持人一台手機就能控場。',
    h1: '10 人以上團建遊戲：分隊、合作、討論一次到位',
    intro: '人多的團建最需要「每個人都有事做」。這些遊戲會自動分隊、每人有角色，隊友要開口商量才贏得了，適合新團隊磨合或跨部門工作坊。',
    games: ['energyTower', 'clueHunt', 'undercover', 'majority', 'commonGround', 'lifeTown', 'tycoon', 'charades'],
    tips: ['先用「共同點破冰」找彼此的共同點，再進分隊遊戲。', '「能量塔爭奪戰」隊友看得到彼此的安排、對手看不到，最能練溝通分工。', '結束後讓每隊花 2 分鐘分享「我們怎麼分工的」，團建效果加倍。'],
    faq: [...COMMON_FAQ_ZH, { q: '適合線上會議嗎？', a: '可以。把房號或連結貼到會議聊天室，大家用手機或電腦加入即可。' }],
  },
  {
    slug: 'no-download-party-games', lang: 'zh',
    title: '不用下載的聚會網頁遊戲｜打開手機就能玩 - JoyTogether',
    description: '朋友聚會、家庭聚餐、同學會不知道玩什麼？JoyTogether 免下載、手機掃碼就能一起玩：商業大亨、人生小鎮、禁忌詞挑戰、比手畫腳、轉盤真心話。',
    h1: '不用下載的聚會網頁遊戲：打開手機就能一起玩',
    intro: '不想每個人都去裝 App？JoyTogether 是網頁版派對遊戲，一個人開房、其他人掃 QR 碼或點 LINE 連結就進來了，40 多款遊戲從 5 分鐘小遊戲到 30 分鐘的棋盤遊戲都有。',
    games: ['tycoon', 'lifeTown', 'taboo', 'charades', 'wheel', 'guessNumber', 'twoTruths', 'emojiQuiz'],
    tips: ['用 LINE 分享房間連結，大家點一下就加入。', '人少的時候可以加入 AI 玩家補位。', '玩完可以做「成績分享卡」，存圖發限動。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'family-gathering-games', lang: 'zh',
    title: '家庭聚會遊戲｜過年、長輩小孩都能玩 - JoyTogether',
    description: '過年圍爐、家庭聚餐的親子遊戲：家人懂我嗎、新年挑戰王、節慶問答、聖誕線索尋寶。手機掃碼就能玩，長輩也上手。',
    h1: '家庭聚會遊戲：長輩、小孩一起玩',
    intro: '家人聚在一起，除了滑手機也可以一起玩手機。這些遊戲規則簡單、內容溫馨，讓三代同堂也有共同話題。',
    games: ['knowMe', 'newYear', 'festQuiz', 'clueHunt', 'gratitude', 'animalQuiz', 'wheel', 'lifeTown'],
    tips: ['「線索尋寶」可以選家庭詞庫或聖誕詞庫。', '「家人懂我嗎」最適合讓孩子更了解爸媽、爸媽更了解孩子。', '字可以切換成英文，海外的家人也能一起玩。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'couple-date-games', lang: 'zh',
    title: '情侶約會遊戲｜增進感情的雙人問答 - JoyTogether',
    description: '情侶、夫妻的雙人遊戲：愛的 36 個問題、默契大考驗、我們的未來、約會骰子。打開手機就能玩，聊出平常沒聊過的話題。',
    h1: '情侶約會遊戲：兩個人也能玩得很深',
    intro: '約會不知道聊什麼？這些雙人遊戲用問題和小挑戰帶出平常不會聊的話題，輕鬆的、走心的都有。',
    games: ['love36', 'couple', 'loveConnect', 'ourFuture', 'dateDice', 'timeMachine', 'dailyLove', 'heartCards'],
    tips: ['「愛的 36 個問題」分三階段，建議找安靜的地方慢慢聊。', '「約會骰子」適合不知道去哪玩的時候。'],
    faq: COMMON_FAQ_ZH,
  },
  {
    slug: 'party-games-no-download', lang: 'en',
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
