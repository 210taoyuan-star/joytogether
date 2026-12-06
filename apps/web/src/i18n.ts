import { createContext, useContext } from 'react';
import type { Lang, Text } from '../../../packages/game-rules/src/index.ts';

type Entry = Text | { zh: (...a: any[]) => string; en: (...a: any[]) => string };

const S = {
  appName: { zh: 'JoyTogether 歡聚時光', en: 'JoyTogether' },
  tagline: { zh: '打開就能一起玩的破冰與派對遊戲', en: 'Icebreakers and party games, ready in seconds' },
  yourName: { zh: '你的名字', en: 'Your name' },
  namePh: { zh: '例如：小明', en: 'e.g. Alex' },
  createRoom: { zh: '開一場，我來主持', en: 'Host a game' },
  createHint: { zh: '免費，最多 8 人，不用下載', en: 'Free, up to 8 people, no download' },
  joinTitle: { zh: '加入朋友的房間', en: 'Join a friend' },
  codePh: { zh: '輸入房號', en: 'Room code' },
  join: { zh: '加入', en: 'Join' },
  or: { zh: '或', en: 'or' },
  connecting: { zh: '連線中…', en: 'Connecting…' },
  reconnecting: { zh: '連線中斷，正在重新連線…', en: 'Connection lost. Reconnecting…' },
  room: { zh: '房號', en: 'Room' },
  leave: { zh: '離開', en: 'Leave' },
  invite: { zh: '邀請大家加入', en: 'Invite people' },
  inviteHint: { zh: '大家用手機點連結就能加入，不用下載 App。', en: 'Everyone joins from their phone by tapping the link. No app needed.' },
  shareLine: { zh: '分享到 LINE', en: 'Share on LINE' },
  copyLink: { zh: '複製連結', en: 'Copy link' },
  copied: { zh: '已複製', en: 'Copied' },
  shareMore: { zh: '其他分享', en: 'More' },
  inviteText: {
    zh: (code: string, url: string) => `來 JoyTogether 一起玩！房號 ${code}，點連結直接加入：${url}`,
    en: (code: string, url: string) => `Join me on JoyTogether! Room ${code}: ${url}`,
  },
  players: { zh: '玩家', en: 'Players' },
  seats: { zh: (n: number, c: number) => `${n}/${c} 人`, en: (n: number, c: number) => `${n}/${c}` },
  host: { zh: '主持人', en: 'Host' },
  you: { zh: '你', en: 'You' },
  offlineTag: { zh: '離線', en: 'Offline' },
  watching: { zh: '下一場加入', en: 'Joins next game' },
  addBot: { zh: '加入 AI 玩家', en: 'Add AI player' },
  botNote: { zh: 'AI 玩家會清楚標示「AI」，也會占一個座位。', en: 'AI players are labeled “AI” and take a seat.' },
  kick: { zh: '請離開', en: 'Remove' },
  pickGame: { zh: '選一個遊戲', en: 'Pick a game' },
  nowPlaying: { zh: '這一場要玩', en: 'Up next' },
  start: { zh: '開始！', en: 'Start!' },
  waitHost: { zh: '等主持人開始…', en: 'Waiting for the host…' },
  needPlayers: {
    zh: (n: number) => `這個遊戲至少要 ${n} 人，可以先加入 AI 玩家`,
    en: (n: number) => `Needs at least ${n} players. Add an AI player to start.`,
  },
  playAgain: { zh: '再玩一次', en: 'Play again' },
  changeGame: { zh: '換遊戲', en: 'Change game' },
  endGame: { zh: '結束這場', en: 'End game' },
  confirmEnd: { zh: '確定要結束這場遊戲？會直接看目前的結果。', en: 'End this game now and see the results so far?' },
  confirmLeave: { zh: '確定要離開房間？', en: 'Leave this room?' },
  restartGame: { zh: '重新開始', en: 'Restart' },
  confirmRestart: { zh: '確定要從頭重新開始這個遊戲？這一場的進度會清掉。', en: 'Restart this game from the beginning? Progress in this game will be cleared.' },
  sitOut: { zh: '我先退出這場', en: 'Sit out this game' },
  confirmSitOut: { zh: '確定要退出這一場？你會留在房間觀戰，下一場可以再一起玩。', en: 'Sit out this game? You stay in the room to watch and can join the next game.' },
  timerTitle: { zh: '每場時間', en: 'Time limit' },
  timerOff: { zh: '不限時', en: 'No limit' },
  timerMin: { zh: (n: number) => `${n} 分鐘`, en: (n: number) => `${n} min` },
  timerNote: { zh: '最長 25 分鐘。時間到會自動結束，直接看結果。', en: 'Up to 25 minutes. When time is up, the game ends and shows the results.' },
  timeLeft: { zh: '剩下', en: 'Time left' },
  bad_timer: { zh: '時間要在 0 到 25 分鐘之間', en: 'Pick a time from 0 to 25 minutes.' },
  not_running: { zh: '遊戲還沒開始', en: 'No game is running.' },
  yes: { zh: '確定', en: 'Yes' },
  no: { zh: '取消', en: 'Cancel' },
  kicked: { zh: '主持人請你離開了房間。', en: 'The host removed you from the room.' },
  langSwitch: { zh: 'English', en: '中文' },
  optRounds: { zh: '題數', en: 'Rounds' },
  optCategory: { zh: '主題', en: 'Topic' },
  optAll: { zh: '全部（8 題）', en: 'All (8)' },
  optPreset: { zh: '轉盤內容', en: 'Wheel' },

  gnRange: { zh: '密碼在這個範圍', en: 'The secret is between' },
  gnYourTurn: { zh: '輪到你了！', en: 'Your turn!' },
  gnTurnOf: { zh: (n: string) => `輪到 ${n}`, en: (n: string) => `${n}'s turn` },
  gnPh: { zh: '輸入數字', en: 'Number' },
  gnGuess: { zh: '猜！', en: 'Guess' },
  gnBoom: { zh: (n: string, x: number) => `${n} 踩到密碼 ${x}！`, en: (n: string, x: number) => `${n} hit the secret: ${x}!` },
  gnAborted: { zh: '人數不夠，這場先結束', en: 'Not enough players. Game ended.' },
  gnHistory: { zh: '猜過的數字', en: 'Guesses so far' },
  gnTooHigh: { zh: '太大', en: 'too high' },
  gnTooLow: { zh: '太小', en: 'too low' },

  whSpin: { zh: '轉！', en: 'Spin!' },
  whWait: { zh: '等主持人轉盤', en: 'Waiting for the host to spin' },
  whResult: { zh: '轉到了', en: 'It landed on' },
  whPresetQuestions: { zh: '破冰問題', en: 'Questions' },
  whPresetChallenges: { zh: '小挑戰', en: 'Challenges' },
  whPresetPlayers: { zh: '抽人', en: 'Pick a person' },
  whCustom: { zh: '自訂', en: 'Custom' },
  whEdit: { zh: '編輯轉盤', en: 'Edit slices' },
  whEditHint: { zh: '一行一個，2 到 12 個', en: 'One per line, 2 to 12' },
  whSave: { zh: '儲存', en: 'Save' },
  whHistory: { zh: '剛剛轉到', en: 'Recent spins' },

  rdProgress: { zh: (i: number, n: number) => `第 ${i}/${n} 題`, en: (i: number, n: number) => `Round ${i} of ${n}` },
  rdSkip: { zh: '跳過這題', en: 'Skip' },
  rdAnswered: { zh: (a: number, b: number) => `${a}/${b} 人已作答`, en: (a: number, b: number) => `${a}/${b} answered` },
  rdReveal: { zh: '公布答案', en: 'Reveal' },
  rdNext: { zh: '下一題', en: 'Next' },
  rdResults: { zh: '看結果', en: 'See results' },
  rdWaitHost: { zh: '等主持人按下一題', en: 'Waiting for the host' },
  rdSkipped: { zh: '你跳過了這題', en: 'You skipped this one' },
  rdNobody: { zh: '沒有人選', en: 'Nobody' },

  cgTitle: { zh: '你們的共同點', en: 'What you have in common' },
  cgMatch: { zh: (n: string, c: number) => `你和 ${n} 有 ${c} 個共同點`, en: (n: string, c: number) => `You and ${n}: ${c} in common` },
  cgNoMatch: { zh: '這次沒有相同答案，正好聊聊彼此的不同！', en: 'No matches this time. A great chance to talk about your differences!' },
  cgBest: { zh: (a: string, b: string, c: number) => `全場最有默契：${a} 和 ${b}（${c} 個共同點）`, en: (a: string, b: string, c: number) => `Most in sync: ${a} and ${b} (${c})` },
  cgTip: { zh: '遊戲結束後，去找他們聊聊這些話題吧！', en: 'After the game, go chat about these!' },

  qzCorrect: { zh: '正確答案', en: 'Answer' },
  qzYours: { zh: '你選的', en: 'Your pick' },
  qzTip: { zh: '小提醒', en: 'Good to know' },
  qzRate: { zh: (p: number) => `全場答對 ${p}%`, en: (p: number) => `${p}% got it right` },
  qzNoPenalty: { zh: '答錯沒關係，看說明就學會了', en: 'Wrong answers are fine. The explanation is the point.' },
  qzMine: { zh: (a: number, b: number) => `你答對 ${a}/${b} 題`, en: (a: number, b: number) => `You got ${a} of ${b}` },
  qzPrivate: { zh: '只有你看得到', en: 'Only you can see this' },
  qzGroup: { zh: (p: number) => `全場答對率 ${p}%`, en: (p: number) => `Group accuracy ${p}%` },
  qzTakeaways: { zh: 'AI 安全使用 5 件事', en: '5 tips for using AI safely' },
  qzShare: { zh: '分享給家人', en: 'Share with family' },
  ptResults: { zh: '結果', en: 'Results' },
  ptClose: { zh: '不等了，直接下一步', en: 'Move on without waiting' },
  ptSubmit: { zh: '送出', en: 'Submit' },
  ptSent: { zh: '已送出，要改的話可以再送一次', en: 'Sent. You can change it and send again.' },
  ptNumberPh: { zh: '輸入數字', en: 'Enter a number' },
  ptRankHint: { zh: (n: number) => `依序點選 ${n} 張，再點一次可以取消`, en: (n: number) => `Tap ${n} in order; tap again to undo` },
  ptStatement: { zh: (i: number) => `第 ${i} 句`, en: (i: number) => `Statement ${i}` },
  ptThisIsLie: { zh: '這句是假的', en: 'This is the lie' },
  ptPickWord: { zh: '選一個詞', en: 'Pick a word' },
  ptNoEntries: { zh: '沒有其他人的標題可以投', en: 'No other captions to vote for' },
  rkTitle: { zh: '本場排名', en: 'This game' },
  rkMine: { zh: (r: number, n: number, s: number) => `你是第 ${r} 名（共 ${n} 人），${s} 分`, en: (r: number, n: number, s: number) => `You placed ${r} of ${n} with ${s} points` },
  rkRank: { zh: (r: number) => `第 ${r} 名`, en: (r: number) => `Rank ${r}` },
  rkPoints: { zh: (n: number) => `${n} 分`, en: (n: number) => `${n} pts` },
  rkWins: { zh: (w: number, g: number) => `冠軍 ${w}・${g} 場`, en: (w: number, g: number) => `${w} wins · ${g} games` },
  boardTitle: { zh: '房間排行榜', en: 'Room leaderboard' },
  boardNote: { zh: '每場計分遊戲的分數會累加；AI 玩家另外標示。離開房間後排行榜不保留。', en: 'Points add up across scored games. AI players are labeled. The board is not kept after the room closes.' },
  humansOnly: { zh: '只限真人', en: 'Humans only' },
  tooManyPlayers: { zh: (n: number) => `這個遊戲最多 ${n} 人`, en: (n: number) => `This game allows up to ${n} players` },
  optLaps: { zh: '每人接幾句', en: 'Lines per person' },
  optPack: { zh: '題庫', en: 'Question pack' },
  optDeck: { zh: '卡組', en: 'Deck' },
  optSpotlights: { zh: '主角人數', en: 'Spotlights' },
  optEveryone: { zh: '每個人', en: 'Everyone' },
  optPick: { zh: '選幾張', en: 'How many' },
  deckGeneral: { zh: '一般', en: 'General' },
  deckChurch: { zh: '教會小組', en: 'Church group' },
  optLevel: { zh: '題目深度', en: 'Depth' },
  levelLight: { zh: '輕鬆', en: 'Light' },
  levelDeep: { zh: '深入', en: 'Deeper' },
  ddRoll: { zh: '擲骰子', en: 'Roll' },
  ddReroll: { zh: '重擲這顆', en: 'Reroll' },
  ddRerollUsed: { zh: '你這次已經重擲過了', en: 'You used your reroll' },
  ddSave: { zh: '存進約會清單', en: 'Save plan' },
  ddSaved: { zh: '約會清單', en: 'Date plans' },
  ddEmpty: { zh: '按下「擲骰子」開始', en: 'Tap Roll to start' },
  guestLabel: { zh: '訪客', en: 'Guest' },
  freeLeft: {
    zh: (n: number) => (n > 0 ? `剩餘免費 ${n} 次` : '免費場次已用完，之後每場先看 5 秒測試廣告'),
    en: (n: number) => (n > 0 ? `${n} free game${n === 1 ? '' : 's'} left` : 'Free games used. Each game now starts with a 5-second test ad.'),
  },
  login: { zh: '登入', en: 'Log in' },
  register: { zh: '註冊', en: 'Sign up' },
  logout: { zh: '登出', en: 'Log out' },
  email: { zh: '電子郵件', en: 'Email' },
  password: { zh: '密碼（至少 8 個字）', en: 'Password (8+ characters)' },
  accountHint: { zh: '註冊後換手機也能保留紀錄，免費場次會沿用。', en: 'Sign up to keep your record across devices. Your free games carry over.' },
  cancel: { zh: '取消', en: 'Cancel' },
  adTitle: { zh: '測試廣告', en: 'Test ad' },
  adBody: { zh: '免費場次已用完。這是測試用的廣告版位，看完就能開始這一場。', en: 'Your free games are used. This is a test ad slot; watch it to start this game.' },
  adWait: { zh: (s: number) => `${s} 秒後可以繼續`, en: (s: number) => `Continue in ${s}s` },
  adContinue: { zh: '繼續遊戲', en: 'Continue' },
} satisfies Record<string, Entry>;

export type Key = keyof typeof S;

const ERRORS: Record<string, Text> = {
  room_not_found: { zh: '找不到這個房號，請再確認一次', en: 'Room not found. Check the code.' },
  room_full: { zh: '房間人數已滿', en: 'This room is full' },
  host_only: { zh: '只有主持人可以操作', en: 'Only the host can do that' },
  not_your_turn: { zh: '還沒輪到你', en: 'Not your turn yet' },
  out_of_range: { zh: '請輸入範圍內的整數', en: 'Enter a whole number in the range' },
  need_players: { zh: '人數不夠，可以加入 AI 玩家', en: 'Not enough players. Add an AI player.' },
  too_many_bots: { zh: '最多 4 位 AI 玩家', en: 'Up to 4 AI players' },
  session_expired: { zh: '上一場已經結束，請重新加入', en: 'That session ended. Please join again.' },
  rate_limited: { zh: '按太快了，請稍等一下', en: 'Too fast. Please wait a moment.' },
  spectator: { zh: '這場結束後就能一起玩', en: 'You can play from the next game' },
  blocked_content: {
    zh: '這段話可能會讓人受傷，換個方式說說看：說一句鼓勵、安慰或稱讚對方的話吧！',
    en: 'That might hurt someone. Try saying it another way: a word of encouragement, comfort or praise.',
  },
  bad_choice: { zh: '這個答案無效，請再試一次', en: 'That answer is not valid' },
  not_answering: { zh: '這一題已經結束了', en: 'This round is already over' },
  already_rerolled: { zh: '你這次已經重擲過了', en: 'You already used your reroll' },
  too_many_players: { zh: '人數超過這個遊戲的上限', en: 'Too many players for this game' },
  bad_email: { zh: '電子郵件格式不正確', en: 'That email address is not valid' },
  weak_password: { zh: '密碼至少要 8 個字', en: 'Password must be at least 8 characters' },
  email_taken: { zh: '這個電子郵件已經註冊過，請直接登入', en: 'That email is already registered. Log in instead.' },
  bad_login: { zh: '電子郵件或密碼不正確', en: 'Wrong email or password' },
  ad_not_finished: { zh: '廣告還沒看完', en: 'The ad has not finished yet' },
  ad_required: { zh: '先看完測試廣告才能開始', en: 'Watch the test ad first' },
  need_options: { zh: '轉盤至少要 2 個選項', en: 'The wheel needs at least 2 slices' },
};

export const LangCtx = createContext<Lang>('zh');

export function useT() {
  const lang = useContext(LangCtx);
  const t = <K extends Key>(k: K, ...args: unknown[]): string => {
    const v = S[k][lang] as string | ((...a: unknown[]) => string);
    return typeof v === 'function' ? v(...args) : v;
  };
  const tx = (x: Text) => x[lang];
  const terr = (code: string) => (ERRORS[code] ?? { zh: '發生錯誤，請再試一次', en: 'Something went wrong. Try again.' })[lang];
  return { t, tx, terr, lang };
}

export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('joy.lang');
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function saveLang(l: Lang) {
  try {
    localStorage.setItem('joy.lang', l);
  } catch {
    /* ignore */
  }
}
