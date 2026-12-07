// 每款遊戲的「為什麼玩」：目的、收穫（幫助人的結果）、玩法（競賽／分隊／合作／不比輸贏）、感受，以及結束時的一句鼓勵。
// 遊戲清單、大廳和結果畫面都會顯示，讓人知道玩了有什麼好處、願意互動。新增遊戲時一起填（型別會強制）。
import type { GameId, Text } from './types.ts';

export type PlayMode = 'compete' | 'team' | 'coop' | 'share';

export const MODE_NAMES: Record<PlayMode, Text> = {
  compete: { zh: '個人挑戰', en: 'Solo challenge' },
  team: { zh: '分隊合作', en: 'Team vs team' },
  coop: { zh: '一起合作', en: 'Play together' },
  share: { zh: '不比輸贏', en: 'No scores' },
};
export const MODE_ICONS: Record<PlayMode, string> = { compete: '🏆', team: '🚩', coop: '🤝', share: '💬' };

export interface Purpose {
  mode: PlayMode;
  /** 遊戲的目的：要做到什麼。 */
  goal: Text;
  /** 幫助人的結果：玩完會得到什麼。 */
  helps: Text;
  /** 玩的感受。 */
  feel: Text;
  /** 結果畫面的一句鼓勵。 */
  cheer: Text;
}

const p = (mode: PlayMode, goal: [string, string], helps: [string, string], feel: [string, string], cheer: [string, string]): Purpose => ({
  mode,
  goal: { zh: goal[0], en: goal[1] },
  helps: { zh: helps[0], en: helps[1] },
  feel: { zh: feel[0], en: feel[1] },
  cheer: { zh: cheer[0], en: cheer[1] },
});

export const GAME_PURPOSE: Record<GameId, Purpose> = {
  commonGround: p('share', ['找到彼此的共同點', 'Find what you have in common'], ['快速打開話題、記住新朋友', 'Start conversations and remember new friends'], ['輕鬆、有共鳴', 'Relaxed and relatable'], ['你今天找到好幾個「我也是！」，下次見面就有話聊了。', 'You found several "me too!" moments. Next time you meet, you already have something to talk about.']),
  guessNumber: p('compete', ['猜密碼，但別踩到它', 'Narrow in without hitting the number'], ['練推理、炒熱氣氛', 'Practice logic and warm up the room'], ['緊張又好笑', 'Tense and funny'], ['範圍越猜越小，氣氛越來越熱，你們一起辦到了！', 'The range got smaller and the room got livelier. You did that together!']),
  wheel: p('share', ['讓轉盤決定下一個驚喜', 'Let the wheel pick the next surprise'], ['讓每個人都有機會開口', 'Everyone gets a turn to speak'], ['期待、驚喜', 'Anticipation and surprise'], ['轉盤轉到誰，誰就被大家看見了。', 'Whoever the wheel landed on got seen and heard.']),
  aiQuiz: p('compete', ['認識 AI、學會分辨詐騙', 'Get to know AI and spot scams'], ['安全又放心地使用 AI', 'Use AI safely and confidently'], ['安心、有收穫', 'Reassuring and useful'], ['你又多學會一招保護自己和家人的方法！', 'You just learned one more way to protect yourself and your family!']),
  majority: p('compete', ['猜中多數人的想法', 'Guess what most people pick'], ['練習站在別人的角度想', 'Practice seeing things from others’ side'], ['意外、好笑', 'Surprising and funny'], ['你越來越懂大家在想什麼了！', 'You are getting better at reading the room!']),
  whoMost: p('share', ['匿名票選大家的印象', 'Vote anonymously on who fits best'], ['發現別人眼中的自己', 'See yourself through others’ eyes'], ['好奇、被看見', 'Curious and seen'], ['原來在大家眼裡，你是這樣的人！', 'So that is how everyone sees you!']),
  twoTruths: p('compete', ['騙過大家，也識破別人', 'Fool others and catch their fibs'], ['聽見彼此不為人知的故事', 'Hear each other’s untold stories'], ['驚訝、爆笑', 'Surprising and hilarious'], ['今天大家多認識了你三件事！', 'Everyone learned three new things about you today!']),
  estimate: p('compete', ['估得越準分數越高', 'The closer your guess, the more points'], ['練數感、長知識', 'Build number sense and general knowledge'], ['好奇、「原來是這樣」', 'Curious, with "aha!" moments'], ['差一點也沒關係，你的數感越來越好了！', 'Close counts. Your number sense keeps improving!']),
  caption: p('compete', ['寫出最好笑的一句', 'Write the funniest line'], ['練創意與幽默感', 'Build creativity and humor'], ['歡樂、爆笑', 'Joyful and laugh-out-loud'], ['能讓大家笑出來，就是一種超能力！', 'Making people laugh is a superpower!']),
  story: p('compete', ['接故事，還要藏好秘密詞', 'Add to the story and hide your secret word'], ['練創意、傾聽與即興', 'Practice creativity, listening and improv'], ['天馬行空、好玩', 'Imaginative and fun'], ['你們一起寫出了一個獨一無二的故事！', 'Together you wrote a one-of-a-kind story!']),
  knowMe: p('compete', ['猜中主角會怎麼選', 'Guess how the star will answer'], ['更了解身邊的家人朋友', 'Understand family and friends better'], ['溫暖、被理解', 'Warm and understood'], ['被人猜中的感覺，就是被在乎的感覺。', 'Being guessed right feels like being cared for.']),
  values: p('share', ['排出心中最重要的價值', 'Rank what matters most to you'], ['認識自己、尊重不同', 'Know yourself and respect differences'], ['沉澱、真誠', 'Reflective and honest'], ['知道自己在乎什麼，做決定就更有方向。', 'Knowing what you value makes decisions clearer.']),
  pairs: p('coop', ['和搭檔答出一樣的答案', 'Match your partner’s answer'], ['培養默契、打開對話', 'Build rapport and spark conversation'], ['心有靈犀的驚喜', 'The joy of being in sync'], ['默契是練出來的，你們越來越有默契了！', 'Rapport grows with practice, and yours is growing!']),
  festQuiz: p('compete', ['答對節慶或聖經知識題', 'Answer festival or Bible questions'], ['增廣見聞、學到小知識', 'Learn something new'], ['有收穫、小小成就感', 'Rewarding'], ['每答一題就多懂一點，知識越分享越多。', 'Every question teaches a little more. Knowledge grows when shared.']),
  couple: p('coop', ['兩人互相猜對方的選擇', 'Guess each other’s answers'], ['更懂另一半', 'Understand your partner better'], ['甜蜜、被理解', 'Sweet and understood'], ['每一次猜錯，都是多認識對方一點的機會。', 'Every wrong guess is a chance to know each other better.']),
  dateDice: p('coop', ['一起擲出今天的約會', 'Roll today’s date together'], ['不再為約會去哪裡傷腦筋', 'No more "where should we go?"'], ['期待、新鮮', 'Exciting and fresh'], ['計畫好了，剩下的就是好好享受在一起的時光！', 'Plan made. Now enjoy your time together!']),
  praise: p('share', ['具體讚美每一位主角', 'Give each star specific praise'], ['學會欣賞人，也學會收下讚美', 'Learn to appreciate others and accept praise'], ['溫暖、被肯定', 'Warm and affirmed'], ['你說出的那句讚美，可能會被記很久。', 'The praise you gave may be remembered for a long time.']),
  gratitude: p('share', ['數算值得感恩的事', 'Count your blessings'], ['培養感恩的心、彼此鼓勵', 'Grow gratitude and encourage each other'], ['平安、溫暖', 'Peaceful and warm'], ['一起數算恩典，心就更寬了。', 'Counting blessings together makes hearts bigger.']),
  faith: p('compete', ['猜聖經人物怎麼做選擇', 'Guess how Bible figures chose'], ['從經文學習面對抉擇', 'Learn from Scripture how to face choices'], ['反思、受激勵', 'Reflective and inspired'], ['願你在人生的關口，也有勇氣做對的選擇。', 'May you have courage to choose well at your own crossroads.']),
  spectrum: p('coop', ['讀懂出題人的一句提示', 'Read the clue-giver’s mind'], ['練表達與換位思考', 'Practice expression and empathy'], ['心有靈犀', 'In sync'], ['一句提示就能心意相通，這就是默契！', 'One clue and you were on the same page. That is rapport!']),
  heartCards: p('share', ['說出一句真心話', 'Share one honest answer'], ['拉近彼此的距離', 'Grow closer'], ['真誠、被接納', 'Honest and accepted'], ['謝謝你願意說真心話，大家因此更靠近了。', 'Thank you for being honest. Everyone feels closer now.']),
  timeMachine: p('share', ['一起回味共同的回憶', 'Revisit shared memories'], ['重溫感情、增加連結', 'Rekindle your bond'], ['懷念、甜蜜', 'Nostalgic and sweet'], ['回憶越分享越閃亮，繼續創造新的回憶吧！', 'Memories shine brighter when shared. Go make new ones!']),
  love36: p('share', ['由淺入深地對話', 'Talk from light to deep'], ['建立更深的連結', 'Build a deeper connection'], ['親密、安心', 'Close and safe'], ['願意敞開心，就是最勇敢的一步。', 'Opening up is the bravest step.']),
  newYear: p('share', ['回顧一年、許下新願', 'Look back and make wishes'], ['為新的一年找到方向與支持', 'Find direction and support for the year ahead'], ['盼望、有力量', 'Hopeful and strong'], ['大家都為你加油，新的一年一起努力！', 'Everyone is cheering for you. Let’s do this year together!']),
  lifeChoices: p('share', ['在人生情境中做選擇', 'Make choices in life scenarios'], ['看見不同的想法、學會尊重', 'See other views and learn respect'], ['思考、開眼界', 'Thoughtful and eye-opening'], ['沒有標準答案，聽見不同的聲音就是收穫。', 'There is no single right answer. Hearing other voices is the reward.']),
  dailyLove: p('coop', ['完成兩人互動小任務', 'Do small tasks for each other'], ['把愛化成日常行動', 'Turn love into daily actions'], ['甜蜜、貼心', 'Sweet and thoughtful'], ['小小的行動，累積成大大的幸福。', 'Small acts add up to big happiness.']),
  loveConnect: p('coop', ['猜對方怎麼感受被愛', 'Guess how your partner feels loved'], ['學會用對方懂的方式表達愛', 'Learn to love in a way they understand'], ['被理解、溫暖', 'Understood and warm'], ['懂得對方需要什麼，愛就更準確地被收到。', 'When you know what they need, your love lands better.']),
  ourFuture: p('coop', ['一起畫出未來藍圖', 'Sketch your future together'], ['對齊彼此的期待', 'Align your hopes'], ['踏實、有盼望', 'Grounded and hopeful'], ['一起想像未來，是一起走下去的開始。', 'Imagining the future together is how you walk into it together.']),
  happiness: p('share', ['找出最重要的幸福來源', 'Find your top sources of happiness'], ['認識自己、珍惜擁有', 'Know yourself and treasure what you have'], ['知足、溫暖', 'Content and warm'], ['幸福常常就在身邊，今天你又找到了一塊。', 'Happiness is often close by. You found another piece today.']),
  geoQuiz: p('compete', ['答對世界地理題', 'Answer world geography questions'], ['開闊視野', 'Broaden your horizons'], ['好奇、像去旅行', 'Curious, like traveling'], ['世界很大，你今天又多認識了幾個地方！', 'The world is big, and you just got to know more of it!']),
  wordQuiz: p('compete', ['答對英文單字', 'Get the English words right'], ['輕鬆複習英文', 'Review English the easy way'], ['有進步的成就感', 'The feeling of progress'], ['每天多記一個字，一年就多三百多個！', 'One word a day is 365 words a year!']),
  idiomQuiz: p('compete', ['填對成語', 'Complete the idioms'], ['增進語文能力', 'Sharpen your language skills'], ['有收穫、懷舊', 'Rewarding and nostalgic'], ['成語用得好，說話更有味道！', 'Idioms used well make every sentence richer!']),
  animalQuiz: p('compete', ['答對動物冷知識', 'Answer animal fun facts'], ['激發好奇心、親子共學', 'Spark curiosity; learn with kids'], ['驚奇、好玩', 'Amazing and fun'], ['大自然真神奇，保持好奇心！', 'Nature is amazing. Stay curious!']),
  emojiQuiz: p('compete', ['看表情符號猜答案', 'Decode the emoji'], ['練聯想力', 'Train your imagination'], ['好笑、靈光一閃', 'Funny, with lightbulb moments'], ['你的聯想力真厲害！', 'Your imagination is impressive!']),
  bibleWho: p('compete', ['看線索猜聖經人物', 'Guess the Bible figure from clues'], ['認識聖經人物與故事', 'Get to know Bible people and stories'], ['有收穫、受激勵', 'Rewarding and inspiring'], ['每個聖經人物的故事，都可能成為你的鼓勵。', 'Every Bible figure’s story can encourage you.']),
  mathRush: p('compete', ['又快又準地心算', 'Do mental math fast and right'], ['練專注與反應', 'Train focus and speed'], ['刺激、過癮', 'Thrilling and satisfying'], ['腦袋暖身完成，今天的你更靈活了！', 'Brain warmed up. You are sharper today!']),
  undercover: p('compete', ['用描述找出臥底', 'Find the undercover from descriptions'], ['練表達、觀察與推理', 'Practice expression, observation and reasoning'], ['懸疑、刺激', 'Suspenseful and exciting'], ['找臥底要細心，也要信任彼此。', 'Finding the undercover takes care and trust.']),
  taboo: p('compete', ['不說禁忌詞也讓人猜中', 'Get them to guess without the taboo words'], ['練表達力與反應', 'Build expression and quick thinking'], ['爆笑、緊張', 'Hilarious and tense'], ['換個說法也能說清楚，這就是溝通力！', 'Saying it another way and still being clear: that is communication!']),
  charades: p('compete', ['用動作讓大家猜中', 'Act it out without words'], ['放下拘謹、練肢體表達', 'Loosen up and express with your body'], ['爆笑、放鬆', 'Hilarious and relaxed'], ['敢上場表演的你，已經贏得大家的笑聲！', 'You got up and performed. You already won everyone’s laughter!']),
  hotPotato: p('compete', ['快答一個再傳出去', 'Answer fast and pass it on'], ['練反應、炒熱氣氛', 'Quick thinking that warms up the room'], ['緊張、刺激', 'Tense and exciting'], ['心跳加速的感覺，就是派對的味道！', 'That racing heart is what a party feels like!']),
  auction: p('compete', ['用有限金幣買下最重要的價值', 'Spend limited coins on what matters most'], ['思考取捨、認識自己', 'Weigh trade-offs and know yourself'], ['掙扎、深思', 'Torn and thoughtful'], ['你願意花最多的地方，就是你心裡最珍貴的東西。', 'Where you spent the most shows what you treasure most.']),
  bingo: p('compete', ['找到符合每一格的人', 'Find someone for every square'], ['主動認識全場的人', 'Meet everyone in the room'], ['熱鬧、有成就感', 'Lively and rewarding'], ['每填一格，就多認識一個人！', 'Every square is one more person you got to know!']),
  clueHunt: p('team', ['隊長給提示，隊友一起找寶藏詞', 'Captains give clues; teams find the treasure words'], ['練溝通與團隊默契', 'Build communication and teamwork'], ['合作、燒腦', 'Cooperative and brainy'], ['一起討論、一起猜中，團隊默契就是這樣練出來的！', 'Talking it through and guessing together is how teams click!']),
  tycoon: p('compete', ['經營小店，成為大亨', 'Run shops and become the tycoon'], ['練習理財與做決定', 'Practice money sense and decisions'], ['刺激、有成就感', 'Exciting and rewarding'], ['有賺有賠都是學習，好的決定是練出來的！', 'Wins and losses both teach. Good decisions take practice!']),
  lifeTown: p('compete', ['走過人生五階段，活得均衡', 'Live five life stages in balance'], ['思考時間分配與人生取捨', 'Think about time and life trade-offs'], ['反思、溫暖', 'Reflective and warm'], ['人生不只一種分數，均衡才是真幸福。', 'Life has more than one score. Balance is real happiness.']),
  bibleVerse: p('compete', ['補上熟悉經文缺的那個詞', 'Fill in the missing word of a familiar verse'], ['破冰暖場、一起記住好經文', 'Warm up the group and remember good verses together'], ['熟悉、溫暖', 'Familiar and warm'], ['把今天這節經文帶回家，讓它陪你一週！', 'Take one verse home with you this week!']),
  classicalQuiz: p('compete', ['猜作曲家、名曲和樂器', 'Guess composers, pieces and instruments'], ['破冰聊天、認識古典音樂', 'Break the ice and discover classical music'], ['優雅、長知識', 'Elegant and eye-opening'], ['下次聽到這些名曲，你會會心一笑！', 'Next time you hear these pieces, you’ll smile!']),
  treasureQuiz: p('compete', ['認識故宮國寶的小故事', 'Learn the stories behind museum treasures'], ['破冰聊天、引發好奇', 'Break the ice and spark curiosity'], ['驚奇、有收穫', 'Amazed and enriched'], ['找一天去故宮，親眼看看這些寶物吧！', 'Go see these treasures in person one day!']),
  logicQuiz: p('compete', ['解推理小謎題、找數列規律', 'Solve brain-teasers and number patterns'], ['破冰暖腦、一起討論解法', 'Warm up brains and talk through answers'], ['燒腦、恍然大悟', 'Puzzling, then aha!'], ['想不到的時候，換個角度就通了！', 'When stuck, try another angle!']),
  speakPics: p('coop', ['和家人一起，用自己的步調開口說', 'Speak at your own pace with family beside you'], ['練習說出名稱、接句子、聽懂指令', 'Practice naming, finishing sentences and understanding'], ['被陪伴、有信心', 'Supported and confident'], ['每一次開口都是進步，今天辛苦了！', 'Every word is progress. Great work today!']),
  kidsPics: p('compete', ['看圖選出答案，收集星星', 'Pick the right picture and collect stars'], ['認識動物、顏色、數字和生活好習慣，練習聽指令和開口說', 'Learn animals, colors, numbers and habits; practice listening and speaking'], ['開心、有成就感', 'Happy and proud'], ['每一顆星星都是你努力的證明，好棒！', 'Every star shows how hard you tried. Great job!']),
  jokes: p('compete', ['寫出以假亂真的笑點，也猜中原本的笑點', 'Write a believable punchline and spot the real one'], ['練幽默感、創意與觀察力', 'Build humor, creativity and observation'], ['歡樂、笑到停不下來', 'Joyful, can\u2019t stop laughing'], ['笑聲是最好的破冰，今天大家一起笑過了！', 'Laughter is the best icebreaker, and you all laughed together today!']),
  listen: p('coop', ['用故事表達感受，也用心聽出別人的感受', 'Show a feeling through a story and hear others\u2019 feelings'], ['練表達、傾聽與同理心', 'Practice expressing, listening and empathy'], ['被理解、溫暖', 'Understood and warm'], ['被好好聽見，是一份很棒的禮物。你今天送出了好幾份！', 'Being truly heard is a gift, and you gave several today!']),
  energyTower: p('team', ['分工合作點亮能量塔', 'Split roles and light up the towers'], ['練團隊分工與溝通', 'Practice teamwork and communication'], ['熱血、團結', 'Fired up and united'], ['每個角色都重要，一起贏才最開心！', 'Every role matters. Winning together feels best!']),
};
