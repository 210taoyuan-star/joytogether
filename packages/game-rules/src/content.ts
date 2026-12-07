// 雙語題庫。全部為原創內容。
import type { Text } from './types.ts';

const t = (zh: string, en: string): Text => ({ zh, en });

/* ---------- 幸運大轉盤 ---------- */
export type WheelPreset = 'questions' | 'challenges' | 'players';

export const WHEEL_PRESETS: Record<Exclude<WheelPreset, 'players'>, Text[]> = {
  questions: [
    t('最近讓你開心的一件事', 'Something that made you happy lately'),
    t('你的拿手菜', 'Your signature dish'),
    t('小時候的綽號', 'A childhood nickname'),
    t('最想去的地方', 'A place you want to visit'),
    t('最近在追的劇', 'A show you are watching'),
    t('你的一個小怪癖', 'One of your little quirks'),
    t('最難忘的一餐', 'Your most memorable meal'),
    t('如果有一整天自由時間', 'A whole free day: what would you do?'),
  ],
  challenges: [
    t('唱兩句歌', 'Sing two lines of a song'),
    t('模仿一種動物', 'Imitate an animal'),
    t('說一個冷笑話', 'Tell a bad joke'),
    t('誇獎左邊的人', 'Compliment the person on your left'),
    t('做一個鬼臉', 'Make a funny face'),
    t('用三個詞形容自己', 'Describe yourself in three words'),
  ],
};

/* ---------- 共同點破冰 ---------- */
export interface PollQuestion {
  id: string;
  q: Text;
  options: Text[];
}

export const COMMON_GROUND_QUESTIONS: PollQuestion[] = [
  { id: 'cg1', q: t('早上起床第一件事？', 'First thing after waking up?'), options: [t('看手機', 'Check my phone'), t('喝水', 'Drink water'), t('再睡五分鐘', 'Five more minutes'), t('刷牙洗臉', 'Wash up')] },
  { id: 'cg2', q: t('理想的假日？', 'Your ideal day off?'), options: [t('在家放空', 'Relax at home'), t('出門走走', 'Go outside'), t('和朋友聚餐', 'Meal with friends'), t('學新東西', 'Learn something new')] },
  { id: 'cg3', q: t('比較喜歡山還是海？', 'Mountains or the sea?'), options: [t('山', 'Mountains'), t('海', 'Sea')] },
  { id: 'cg4', q: t('飲料首選？', 'Go-to drink?'), options: [t('咖啡', 'Coffee'), t('茶', 'Tea'), t('手搖飲', 'Bubble tea'), t('白開水', 'Water')] },
  { id: 'cg5', q: t('旅行時你是？', 'When traveling, you are…'), options: [t('行程規劃王', 'The planner'), t('隨興派', 'Go with the flow'), t('跟著走就好', 'Happy to follow')] },
  { id: 'cg6', q: t('小時候最想當？', 'As a kid you wanted to be…'), options: [t('老師', 'A teacher'), t('醫生', 'A doctor'), t('明星', 'A star'), t('科學家', 'A scientist'), t('其他', 'Something else')] },
  { id: 'cg7', q: t('最常用的交通工具？', 'How do you usually get around?'), options: [t('機車', 'Scooter'), t('捷運公車', 'Metro or bus'), t('開車', 'Car'), t('走路或腳踏車', 'Walk or bike')] },
  { id: 'cg8', q: t('最喜歡的食物先吃還是留到最後？', 'Eat your favorite food first or last?'), options: [t('先吃', 'First'), t('留到最後', 'Save it for last')] },
  { id: 'cg9', q: t('看電影喜歡哪一種？', 'Favorite kind of movie?'), options: [t('喜劇', 'Comedy'), t('動作', 'Action'), t('愛情', 'Romance'), t('恐怖', 'Horror'), t('動畫', 'Animation')] },
  { id: 'cg10', q: t('你是早鳥還是夜貓？', 'Early bird or night owl?'), options: [t('早鳥', 'Early bird'), t('夜貓', 'Night owl'), t('看心情', 'Depends on the day')] },
  { id: 'cg11', q: t('多一天假，你會？', 'An extra day off: you would…'), options: [t('睡飽', 'Sleep in'), t('追劇', 'Binge a show'), t('運動', 'Exercise'), t('陪家人', 'Spend time with family')] },
  { id: 'cg12', q: t('狗派還是貓派？', 'Dogs or cats?'), options: [t('狗', 'Dogs'), t('貓', 'Cats'), t('都喜歡', 'Both'), t('都不養', 'Neither')] },
  { id: 'cg13', q: t('聚會中你通常是？', 'At a party you are usually…'), options: [t('炒熱氣氛的人', 'The energizer'), t('認真聽的人', 'The listener'), t('負責拍照的人', 'The photographer'), t('負責吃的人', 'The one eating')] },
  { id: 'cg14', q: t('最喜歡的季節？', 'Favorite season?'), options: [t('春', 'Spring'), t('夏', 'Summer'), t('秋', 'Autumn'), t('冬', 'Winter')] },
  { id: 'cg15', q: t('早餐派？', 'Breakfast style?'), options: [t('中式：蛋餅、飯糰', 'Taiwanese: egg crepe, rice ball'), t('西式：吐司、漢堡', 'Western: toast, burger'), t('不吃早餐', 'I skip breakfast')] },
  { id: 'cg16', q: t('最想擁有的超能力？', 'Superpower you would pick?'), options: [t('瞬間移動', 'Teleporting'), t('隱形', 'Invisibility'), t('讀心術', 'Mind reading'), t('時間暫停', 'Pausing time')] },
  { id: 'cg17', q: t('心情不好時你會？', 'When you feel down, you…'), options: [t('吃點好吃的', 'Eat something good'), t('找人聊聊', 'Talk to someone'), t('去運動', 'Exercise'), t('睡一覺', 'Sleep it off')] },
  { id: 'cg18', q: t('最常聽的音樂？', 'Music you play most?'), options: [t('流行', 'Pop'), t('搖滾', 'Rock'), t('古典', 'Classical'), t('詩歌', 'Worship'), t('什麼都聽', 'A bit of everything')] },
  { id: 'cg19', q: t('手機桌布是？', 'Your phone wallpaper is…'), options: [t('家人朋友', 'Family or friends'), t('寵物', 'A pet'), t('風景', 'Scenery'), t('原本預設的', 'The default')] },
  { id: 'cg20', q: t('最想去的地方？', 'Where would you most like to go?'), options: [t('日本', 'Japan'), t('歐洲', 'Europe'), t('海島', 'An island'), t('台灣環島', 'Round Taiwan')] },
];

/* ---------- AI 入門小學堂（教學遊戲 61–64 的入門版） ---------- */

import { type AiCategory } from './names.ts';
export { AI_CATEGORY_NAMES, type AiCategory } from './names.ts';

export interface QuizQuestion extends PollQuestion {
  cat: AiCategory;
  answer: number;
  explain: Text;
}

const TF = [t('對', 'True'), t('不對', 'False')];
const LIGHT = [t('綠燈：可以', 'Green: fine'), t('黃燈：看情況', 'Yellow: it depends'), t('紅燈：不要', 'Red: don’t')];

export const AI_QUIZ_QUESTIONS: QuizQuestion[] = [
  { id: 'm1', cat: 'myth', q: t('AI 說的話都是對的。', 'Everything AI says is correct.'), options: TF, answer: 1,
    explain: t('AI 有時會很有自信地說錯，重要的事一定要查證。', 'AI can be confidently wrong. Always double-check important things.') },
  { id: 'm2', cat: 'myth', q: t('用 AI 一定要會寫程式或英文。', 'You need coding or English to use AI.'), options: TF, answer: 1,
    explain: t('用中文打字或直接用說的就可以問 AI。', 'You can type in your own language, or just speak.') },
  { id: 'm3', cat: 'myth', q: t('AI 做的照片和影片，有時很難一眼看出來。', 'AI-made photos and videos can be hard to spot.'), options: TF, answer: 0,
    explain: t('看到很驚人的照片或影片，先看來源再相信。', 'When something looks shocking, check the source before believing it.') },
  { id: 'm4', cat: 'myth', q: t('AI 一定會記住我說過的所有私事。', 'AI always remembers everything private I tell it.'),
    options: [t('一定會', 'Always'), t('不一定，要看服務和設定', 'Depends on the service and settings'), t('完全不會', 'Never')], answer: 1,
    explain: t('有些服務會保存對話。使用前看隱私設定，敏感資料不要輸入。', 'Some services keep conversations. Check privacy settings and leave out sensitive details.') },

  { id: 'c1', cat: 'can', q: t('看不懂藥袋上的說明，AI 可以怎麼幫你？', 'You can’t understand your medicine label. How can AI help?'),
    options: [t('用白話解釋說明', 'Explain it in plain words'), t('直接幫你開藥', 'Prescribe medicine'), t('決定要不要停藥', 'Decide whether to stop taking it')], answer: 0,
    explain: t('AI 可以幫忙解釋，但用藥一定要問醫師或藥師。', 'AI can explain, but always ask a doctor or pharmacist about medicine.') },
  { id: 'c2', cat: 'can', q: t('想寫生日卡給家人，AI 可以？', 'Writing a birthday card for family. AI can…'),
    options: [t('幫你想幾種開頭', 'Suggest a few openings'), t('幫你寄出去', 'Mail it for you'), t('知道家人喜歡什麼', 'Know what your family likes')], answer: 0,
    explain: t('AI 能給點子，再加上你自己的一句話最有心意。', 'AI gives ideas. Adding your own words makes it special.') },
  { id: 'c3', cat: 'can', q: t('哪件事最不適合交給 AI？', 'Which is the worst job to hand to AI?'),
    options: [t('翻譯一段外文', 'Translate a paragraph'), t('摘要一篇長文章', 'Summarize a long article'), t('替你做重要的財務決定', 'Make big money decisions for you')], answer: 2,
    explain: t('AI 可以整理資訊，但重要決定要自己做，必要時問專業人士。', 'AI can organize information, but big decisions are yours. Ask a professional when needed.') },
  { id: 'c4', cat: 'can', q: t('想規劃一日遊，哪一種問法最好？', 'Planning a day trip. Which question works best?'),
    options: [t('「行程」', '“Trip”'), t('「幫我規劃行程」', '“Plan a trip for me”'), t('「規劃台中一日遊，兩大一小，不想走太多路」', '“Plan a day in Taichung for two adults and a child, not too much walking”')], answer: 2,
    explain: t('說清楚地點、人數和需求，AI 的回答會更好用。', 'Say where, who and what you need, and the answer gets much better.') },

  { id: 'p1', cat: 'privacy', q: t('把身分證字號貼給 AI？', 'Paste your national ID number into AI?'), options: LIGHT, answer: 2,
    explain: t('身分證字號、地址、病歷等個人資料都不要輸入。', 'Keep ID numbers, addresses and medical records out of AI.') },
  { id: 'p2', cat: 'privacy', q: t('請 AI 修改一封沒有名字和電話的請假信？', 'Ask AI to polish a leave request with no names or phone numbers?'), options: LIGHT, answer: 0,
    explain: t('不含個資的文字，請 AI 幫忙修改沒問題。', 'Text without personal details is fine to share.') },
  { id: 'p3', cat: 'privacy', q: t('上傳家人的照片給 AI 修圖？', 'Upload a family photo for AI editing?'), options: LIGHT, answer: 1,
    explain: t('先問過家人，並確認服務會不會保存照片。', 'Ask your family first, and check whether the service keeps photos.') },
  { id: 'p4', cat: 'privacy', q: t('把網路銀行密碼或簡訊驗證碼告訴 AI？', 'Tell AI your banking password or SMS code?'), options: LIGHT, answer: 2,
    explain: t('密碼和驗證碼不給 AI，也不給任何人。', 'Never share passwords or codes, with AI or anyone.') },

  { id: 's1', cat: 'scam', q: t('「兒子」打電話來，聲音很像，說急需匯款。你應該？', 'Your “son” calls, sounds just like him, and urgently needs money. You should…'),
    options: [t('馬上匯款', 'Send money right away'), t('掛掉，用原本存的號碼打回去確認', 'Hang up and call back on the number you already have'), t('打對方給的新號碼', 'Call the new number they give')], answer: 1,
    explain: t('AI 可以模仿聲音。用你原本就有的聯絡方式確認。', 'AI can copy voices. Confirm using contact details you already had.') },
  { id: 's2', cat: 'scam', q: t('LINE 群組說「AI 投資，保證每月賺 30%」？', 'A LINE group promises “AI investing, 30% a month guaranteed”?'),
    options: [t('加入試試', 'Give it a try'), t('常見詐騙，不理會並檢舉', 'A common scam: ignore and report'), t('先投一點點', 'Invest a little first')], answer: 1,
    explain: t('保證獲利就是警訊。可撥 165 反詐騙專線諮詢。', 'Guaranteed returns are a red flag. In Taiwan, call the 165 anti-fraud hotline.') },
  { id: 's3', cat: 'scam', q: t('自稱客服說帳戶有問題，要你給簡訊驗證碼？', 'Someone claiming to be support asks for your SMS code?'),
    options: [t('給他', 'Give it'), t('拒絕，自己打官方電話查證', 'Refuse and call the official number yourself'), t('先給一半', 'Give half')], answer: 1,
    explain: t('真正的客服不會跟你要驗證碼。', 'Real support never asks for your verification code.') },
  { id: 's4', cat: 'scam', q: t('看到名人影片推薦一個賺錢 App？', 'A celebrity video recommends a money-making app?'),
    options: [t('名人推薦一定可信', 'Celebrities are trustworthy'), t('可能是 AI 假造，先查官方來源', 'Could be AI-faked: check official sources'), t('先下載看看', 'Download it to see')], answer: 1,
    explain: t('名人影片可以用 AI 假造。到官方網站或新聞查證。', 'Celebrity videos can be faked with AI. Check official sites or the news.') },
];

export const AI_TAKEAWAYS: Text[] = [
  t('AI 會說錯，重要的事要查證。', 'AI can be wrong. Check what matters.'),
  t('身分證、密碼、驗證碼不給 AI，也不給任何人。', 'Never share ID numbers, passwords or codes, with AI or anyone.'),
  t('說清楚你要什麼，AI 答得更好。', 'Say clearly what you want and AI answers better.'),
  t('聲音、照片、影片都可能是 AI 做的，先查來源。', 'Voices, photos and videos can be AI-made. Check the source.'),
  t('有疑問先問家人朋友，或撥 165 反詐騙專線。', 'When unsure, ask family or friends, or call 165 (Taiwan anti-fraud).'),
];
