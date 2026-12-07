// 每個遊戲的「動畫介紹」：三個步驟，大廳按「看動畫介紹」會依序播放。
import type { GameId, Text } from './types.ts';

export interface HowStep { icon: string; text: Text }

export const HOW_TO: Record<GameId, HowStep[]> = {
  commonGround: [
    { icon: '❓', text: { zh: '看同一題', en: 'Everyone sees one question' } },
    { icon: '👆', text: { zh: '選一個答案，也可以跳過', en: 'Pick an answer, or skip' } },
    { icon: '🤝', text: { zh: '看誰跟你一樣，聊起來！', en: 'See who matched you and chat' } },
  ],
  guessNumber: [
    { icon: '🔒', text: { zh: '系統藏好 1–100 的密碼', en: 'A secret number from 1–100' } },
    { icon: '🔢', text: { zh: '輪流猜，範圍越縮越小', en: 'Take turns; the range shrinks' } },
    { icon: '💥', text: { zh: '猜中的人就踩到了！', en: 'Hit it and you are out!' } },
  ],
  wheel: [
    { icon: '🎡', text: { zh: '主持人轉轉盤', en: 'The host spins the wheel' } },
    { icon: '🎯', text: { zh: '停在問題、挑戰或人名', en: 'It lands on a question, dare or name' } },
    { icon: '🗣️', text: { zh: '被抽到的人分享', en: 'That person shares' } },
  ],
  aiQuiz: [
    { icon: '🤖', text: { zh: '看一個 AI 小問題', en: 'Read a short AI question' } },
    { icon: '👆', text: { zh: '點選你的答案', en: 'Tap your answer' } },
    { icon: '💡', text: { zh: '看解說，答錯不扣分', en: 'Learn why; no penalty' } },
  ],
  majority: [
    { icon: '⚖️', text: { zh: '二選一的題目', en: 'A this-or-that question' } },
    { icon: '🤔', text: { zh: '猜多數人會選哪邊', en: 'Guess what most will pick' } },
    { icon: '🙋', text: { zh: '站在多數派就得分', en: 'Score if you are with the majority' } },
  ],
  whoMost: [
    { icon: '❓', text: { zh: '「誰最可能…？」', en: '“Who is most likely to…?”' } },
    { icon: '🗳️', text: { zh: '匿名投給一個人', en: 'Vote anonymously' } },
    { icon: '📊', text: { zh: '只公布票數，不公布誰投的', en: 'Only totals are shown' } },
  ],
  twoTruths: [
    { icon: '✍️', text: { zh: '寫三句關於自己的事', en: 'Write three facts about you' } },
    { icon: '🤥', text: { zh: '其中一句是假的', en: 'One of them is a lie' } },
    { icon: '🕵️', text: { zh: '大家猜，騙越多人分越高', en: 'Fool more people, score more' } },
  ],
  estimate: [
    { icon: '📏', text: { zh: '看一題數字估算', en: 'Read a number question' } },
    { icon: '🔢', text: { zh: '輸入你的估計', en: 'Enter your estimate' } },
    { icon: '🎯', text: { zh: '越接近分數越高', en: 'Closer means more points' } },
  ],
  caption: [
    { icon: '🖼️', text: { zh: '看一個好笑的情境', en: 'See a funny situation' } },
    { icon: '✍️', text: { zh: '每人寫一句神標題', en: 'Everyone writes a caption' } },
    { icon: '😂', text: { zh: '匿名票選最好笑的', en: 'Vote for the funniest' } },
  ],
  story: [
    { icon: '🤫', text: { zh: '拿到一個祕密詞', en: 'Get a secret word' } },
    { icon: '📖', text: { zh: '輪流接一句故事，偷偷放進去', en: 'Add a line and slip it in' } },
    { icon: '🔍', text: { zh: '最後互猜每人的祕密詞', en: 'Guess everyone’s secret word' } },
  ],
  knowMe: [
    { icon: '⭐', text: { zh: '輪到一位主角', en: 'One person is the star' } },
    { icon: '👆', text: { zh: '主角選自己的答案', en: 'The star answers for real' } },
    { icon: '🔍', text: { zh: '大家猜他會選什麼', en: 'Everyone guesses their answer' } },
  ],
  values: [
    { icon: '💎', text: { zh: '看 12 張價值卡', en: 'See 12 value cards' } },
    { icon: '↕️', text: { zh: '挑出最重要的並排序', en: 'Pick and rank your top ones' } },
    { icon: '👥', text: { zh: '看大家的共識和分歧', en: 'Compare what the group values' } },
  ],
  pairs: [
    { icon: '👯', text: { zh: '系統兩兩配對', en: 'You are paired up' } },
    { icon: '🙈', text: { zh: '同時作答，看不到對方', en: 'Answer without peeking' } },
    { icon: '💞', text: { zh: '答案一樣就得分', en: 'Match to score' } },
  ],
  festQuiz: [
    { icon: '🏮', text: { zh: '看一題節慶或聖經問答', en: 'Read a festival or Bible question' } },
    { icon: '👆', text: { zh: '選出答案', en: 'Pick an answer' } },
    { icon: '📚', text: { zh: '看小解說，前三名上榜', en: 'Learn a fact; top 3 shown' } },
  ],
  couple: [
    { icon: '💑', text: { zh: '兩人看同一題', en: 'You both see one question' } },
    { icon: '✍️', text: { zh: '寫「我會選」和「我猜你會選」', en: 'Answer for you and guess for them' } },
    { icon: '💬', text: { zh: '猜中得分，猜錯聊聊', en: 'Score on a match, chat if not' } },
  ],
  dateDice: [
    { icon: '🎲', text: { zh: '擲三顆骰子', en: 'Roll three dice' } },
    { icon: '📍', text: { zh: '組成地點、預算、主題', en: 'Get a place, budget and theme' } },
    { icon: '🔁', text: { zh: '不喜歡可以重擲一顆', en: 'Reroll one if you like' } },
  ],
  praise: [
    { icon: '⭐', text: { zh: '輪到一位主角', en: 'One person is the star' } },
    { icon: '👏', text: { zh: '大家選優點、寫一件具體的事', en: 'Pick strengths and write a moment' } },
    { icon: '💛', text: { zh: '主角挑最溫暖的一句', en: 'The star picks the warmest' } },
  ],
  gratitude: [
    { icon: '🙏', text: { zh: '寫下一件值得感恩的事', en: 'Write something you are thankful for' } },
    { icon: '📜', text: { zh: '一起數算今天的恩典', en: 'Count blessings together' } },
    { icon: '💌', text: { zh: '匿名送一句鼓勵', en: 'Send an anonymous encouragement' } },
  ],
  faith: [
    { icon: '🛤️', text: { zh: '聖經人物站在抉擇關口', en: 'A Bible figure faces a choice' } },
    { icon: '🤔', text: { zh: '先答「你會怎麼做」', en: 'Say what you would do' } },
    { icon: '📖', text: { zh: '再猜聖經裡怎麼做，一起讀經文', en: 'Guess what they did, then read it' } },
  ],
  spectrum: [
    { icon: '🌈', text: { zh: '出題人看到祕密刻度', en: 'The clue giver sees a secret mark' } },
    { icon: '💬', text: { zh: '只能給一句提示', en: 'They give one hint' } },
    { icon: '🎯', text: { zh: '大家猜 1–100，越近越高分', en: 'Guess 1–100; closer scores more' } },
  ],
  heartCards: [
    { icon: '💌', text: { zh: '抽一張問題卡', en: 'Draw a question card' } },
    { icon: '✍️', text: { zh: '每人寫一句真心話', en: 'Everyone writes an honest answer' } },
    { icon: '🫶', text: { zh: '一起看、一起聊', en: 'Read and talk together' } },
  ],
  timeMachine: [
    { icon: '⏳', text: { zh: '回到一段共同回憶', en: 'Go back to a shared memory' } },
    { icon: '✍️', text: { zh: '兩人各自寫下來', en: 'Each of you writes it down' } },
    { icon: '😄', text: { zh: '一起看，笑著聊', en: 'Read together and laugh' } },
  ],
  love36: [
    { icon: '💞', text: { zh: '三階段深度問題', en: 'Three stages of deeper questions' } },
    { icon: '✍️', text: { zh: '兩人各自寫回答', en: 'Each writes an answer' } },
    { icon: '👀', text: { zh: '一起看，由淺入深', en: 'Read together, going deeper' } },
  ],
  newYear: [
    { icon: '🧧', text: { zh: '回顧這一年', en: 'Look back on the year' } },
    { icon: '🌟', text: { zh: '寫下明年的願望', en: 'Write a wish for next year' } },
    { icon: '📣', text: { zh: '大家互相加油', en: 'Cheer each other on' } },
  ],
  lifeChoices: [
    { icon: '🛤️', text: { zh: '看一個人生情境', en: 'Read a life situation' } },
    { icon: '👆', text: { zh: '選你會怎麼做', en: 'Pick what you would do' } },
    { icon: '📊', text: { zh: '看選擇分布，聊原因', en: 'See the split and talk' } },
  ],
  dailyLove: [
    { icon: '💗', text: { zh: '抽一張互動小任務', en: 'Draw a little task for two' } },
    { icon: '🕐', text: { zh: '決定現在做或晚上做', en: 'Do it now or tonight' } },
    { icon: '🔁', text: { zh: '不適合就換一張', en: 'Swap if it does not fit' } },
  ],
  loveConnect: [
    { icon: '🔗', text: { zh: '猜對方怎麼感受被愛', en: 'Guess how your partner feels loved' } },
    { icon: '🙈', text: { zh: '兩人同時作答', en: 'Answer at the same time' } },
    { icon: '💞', text: { zh: '猜中得分，猜錯更認識彼此', en: 'Score on a match; learn either way' } },
  ],
  ourFuture: [
    { icon: '🏡', text: { zh: '看一個未來的選擇', en: 'See a choice about the future' } },
    { icon: '🙈', text: { zh: '兩人同時選', en: 'Both choose at once' } },
    { icon: '🗺️', text: { zh: '看藍圖有多一致', en: 'See how your plans line up' } },
  ],
  happiness: [
    { icon: '🧩', text: { zh: '看 12 塊幸福拼圖', en: 'See 12 happiness pieces' } },
    { icon: '👆', text: { zh: '選出最重要的 3 塊', en: 'Pick your top 3' } },
    { icon: '💬', text: { zh: '分享第一塊為什麼重要', en: 'Share why your first one matters' } },
  ],
  geoQuiz: [
    { icon: '🌏', text: { zh: '看一題地理問題', en: 'Read a geography question' } },
    { icon: '👆', text: { zh: '選出答案', en: 'Pick an answer' } },
    { icon: '🏆', text: { zh: '答對得分，看誰最強', en: 'Score and climb the board' } },
  ],
  wordQuiz: [
    { icon: '🔤', text: { zh: '看英文或中文意思', en: 'See a word or a meaning' } },
    { icon: '👆', text: { zh: '選出對的那一個', en: 'Pick the right match' } },
    { icon: '🏆', text: { zh: '答對得分', en: 'Score for each right answer' } },
  ],
  idiomQuiz: [
    { icon: '📜', text: { zh: '看缺一字的成語', en: 'See an idiom with a blank' } },
    { icon: '👆', text: { zh: '選出正確的字', en: 'Pick the missing word' } },
    { icon: '💡', text: { zh: '看一句白話解釋', en: 'Read a plain explanation' } },
  ],
  animalQuiz: [
    { icon: '🐼', text: { zh: '看一題動物冷知識', en: 'Read an animal fact question' } },
    { icon: '👆', text: { zh: '選出答案', en: 'Pick an answer' } },
    { icon: '😮', text: { zh: '看答案，長知識', en: 'See the answer and learn' } },
  ],
  emojiQuiz: [
    { icon: '😜', text: { zh: '看一串表情符號', en: 'See a row of emoji' } },
    { icon: '🤔', text: { zh: '猜是什麼節日、地方或故事', en: 'Guess the holiday, place or story' } },
    { icon: '🏆', text: { zh: '答對得分', en: 'Score for each right answer' } },
  ],
  bibleWho: [
    { icon: '🕊️', text: { zh: '看線索', en: 'Read the clues' } },
    { icon: '🤔', text: { zh: '猜是哪位聖經人物', en: 'Guess the Bible figure' } },
    { icon: '📖', text: { zh: '看經文出處', en: 'See the verse reference' } },
  ],
  mathRush: [
    { icon: '➗', text: { zh: '看一題心算', en: 'See a mental math question' } },
    { icon: '⚡', text: { zh: '越快選對越好', en: 'Pick fast and right' } },
    { icon: '🏆', text: { zh: '看誰是數學快手', en: 'See who is fastest' } },
  ],
  undercover: [
    { icon: '🃏', text: { zh: '拿到一個詞（臥底的不一樣）', en: 'Get a word; the spy’s differs' } },
    { icon: '🗣️', text: { zh: '每人用一句話描述', en: 'Describe it in one line' } },
    { icon: '🕵️', text: { zh: '投票找出臥底', en: 'Vote out the spy' } },
  ],
  taboo: [
    { icon: '🃏', text: { zh: '表演者看題目卡', en: 'The performer sees a card' } },
    { icon: '🤐', text: { zh: '描述它，但不能說禁忌詞', en: 'Describe it without the banned words' } },
    { icon: '🙋', text: { zh: '大家大聲猜，猜中得分', en: 'Shout guesses to score' } },
  ],
  charades: [
    { icon: '🃏', text: { zh: '表演者看題目卡', en: 'The performer sees a card' } },
    { icon: '🎭', text: { zh: '只能比動作，不能說話', en: 'Act it out, no talking' } },
    { icon: '🙋', text: { zh: '大家大聲猜，猜中得分', en: 'Shout guesses to score' } },
  ],
  hotPotato: [
    { icon: '🥔', text: { zh: '山芋在你手上', en: 'The potato lands on you' } },
    { icon: '🗣️', text: { zh: '說一個符合主題的答案', en: 'Say an answer that fits the topic' } },
    { icon: '🔥', text: { zh: '快傳出去，別被燙到！', en: 'Pass it before it burns!' } },
  ],
  auction: [
    { icon: '🪙', text: { zh: '每人有 100 金幣', en: 'Everyone has 100 coins' } },
    { icon: '🔨', text: { zh: '暗標競標人生的價值', en: 'Secretly bid on life values' } },
    { icon: '💬', text: { zh: '聊聊為什麼願意花最多', en: 'Talk about why you bid big' } },
  ],
  bingo: [
    { icon: '🎯', text: { zh: '拿到一張找人賓果卡', en: 'Get a find-someone bingo card' } },
    { icon: '🚶', text: { zh: '到處去問，填上名字', en: 'Go ask around and fill in names' } },
    { icon: '🎉', text: { zh: '先連成一線就賓果！', en: 'Get a line to win!' } },
  ],
  clueHunt: [
    { icon: '🔴', text: { zh: '分成紅藍兩隊', en: 'Split into red and blue' } },
    { icon: '🗝️', text: { zh: '隊長給一個提示詞和數字', en: 'The captain gives a clue and number' } },
    { icon: '🗳️', text: { zh: '隊友投票翻詞，先找齊就贏', en: 'Vote to flip words; first to finish wins' } },
  ],
  tycoon: [
    { icon: '🎲', text: { zh: '擲骰子逛小鎮', en: 'Roll and move around town' } },
    { icon: '🏪', text: { zh: '買店、收租、開分店', en: 'Buy shops, collect rent, expand' } },
    { icon: '💰', text: { zh: '總資產最高的當大亨', en: 'Richest player wins' } },
  ],
  lifeTown: [
    { icon: '🎒', text: { zh: '從學生走到退休', en: 'Go from school to retirement' } },
    { icon: '⏰', text: { zh: '分配時間、面對選擇', en: 'Spend your time and choose' } },
    { icon: '🌈', text: { zh: '看誰的人生最均衡幸福', en: 'Most balanced life wins' } },
  ],
  energyTower: [
    { icon: '🔵', text: { zh: '藍紅兩隊各有角色', en: 'Blue and red teams with roles' } },
    { icon: '⚡', text: { zh: '在三條路線輸送能量', en: 'Push energy down three lanes' } },
    { icon: '🗼', text: { zh: '先突破兩條路線就贏', en: 'Break through two lanes to win' } },
  ],
  jokes: [
    { icon: '😂', text: { zh: '看笑話的前半句', en: 'Read the joke setup' } },
    { icon: '✍️', text: { zh: '每人寫一個笑點', en: 'Everyone writes a punchline' } },
    { icon: '🎯', text: { zh: '猜原本的，被選中也加分', en: 'Guess the real one; get votes for yours' } },
  ],
  listen: [
    { icon: '🎴', text: { zh: '說話的人抽話題和祕密感受', en: 'The speaker draws a topic and feeling' } },
    { icon: '👂', text: { zh: '用故事表達，大家用心聽', en: 'Tell a story while others listen' } },
    { icon: '💛', text: { zh: '猜猜他的感受', en: 'Guess the feeling' } },
  ],
  bibleVerse: [
    { icon: '🕯️', text: { zh: '看一節少了一個詞的經文', en: 'Read a verse with a missing word' } },
    { icon: '👆', text: { zh: '選出正確的詞', en: 'Pick the right word' } },
    { icon: '📖', text: { zh: '看章節出處，一起念一次', en: 'See the reference and read it together' } },
  ],
  classicalQuiz: [
    { icon: '🎻', text: { zh: '看一題古典音樂小知識', en: 'Read a classical music question' } },
    { icon: '👆', text: { zh: '選出答案', en: 'Pick an answer' } },
    { icon: '🎼', text: { zh: '看解說，邊聊邊認識', en: 'Learn a fact and chat about it' } },
  ],
  treasureQuiz: [
    { icon: '🏺', text: { zh: '看一件故宮國寶的題目', en: 'Read about a museum treasure' } },
    { icon: '👆', text: { zh: '選出答案', en: 'Pick an answer' } },
    { icon: '✨', text: { zh: '看背後的小故事', en: 'Hear the story behind it' } },
  ],
  logicQuiz: [
    { icon: '🧩', text: { zh: '看一題推理或數列', en: 'See a puzzle or number pattern' } },
    { icon: '🧠', text: { zh: '動腦想一想再作答', en: 'Think it through and answer' } },
    { icon: '💡', text: { zh: '看解法，恍然大悟', en: 'See the solution: aha!' } },
  ],
  kidsPics: [
    { icon: '🔊', text: { zh: '聽題目', en: 'Listen to the question' } },
    { icon: '🖼️', text: { zh: '點一張大圖', en: 'Tap a big picture' } },
    { icon: '⭐', text: { zh: '答對拿星星！', en: 'Get a star!' } },
  ],
  speakPics: [
    { icon: '🖼️', text: { zh: '看一張圖', en: 'Look at a picture' } },
    { icon: '🗣️', text: { zh: '試著說出來', en: 'Try to say it' } },
    { icon: '🤝', text: { zh: '需要時給提示或示範', en: 'Get a hint or model when needed' } },
  ],
};
