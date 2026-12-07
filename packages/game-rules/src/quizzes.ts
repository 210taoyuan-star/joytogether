// 知識問答系列（第三波）：共用 quizGame 模板 + 題庫；數學快手的題目由伺服器亂數產生。
import type { GameId, Text } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { addScore, isIndex, scoreBlock, staged, type Block, type Label, type StagedState, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });
const WAIT = tt('等其他人作答…', 'Waiting for others…');

export interface QuizQ {
  q: Text;
  options: Text[];
  answer: number;
  explain?: Text;
}

function rounds(options: Record<string, unknown>, def: number, min: number, max: number): number {
  const v = options.rounds;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), min), max) : Math.min(def, max);
}
const qSteps = (n: number): Step[] => Array.from({ length: n }, (_, i) => ({ kind: 'q', reveal: true, i }));

function bars(s: StagedState, options: Label[], pid: string | null, answer: number): Block {
  const got = s.inputs[s.step];
  return {
    t: 'bars',
    rows: options.map((label, i) => {
      const pids = Object.keys(got).filter((id) => got[id] === i);
      return { label, count: pids.length, pids, good: i === answer, mine: pid !== null && got[pid] === i };
    }),
  };
}

interface QuizSpec {
  id: GameId;
  name: Text;
  desc: Text;
  /** 固定題庫；或用 make 每場產生題目。 */
  bank?: QuizQ[];
  make?: (rng: () => number, n: number) => QuizQ[];
  defRounds: number;
}

export function quizGame(spec: QuizSpec) {
  return staged<{ qs: QuizQ[] }>({
    id: spec.id,
    name: spec.name,
    desc: spec.desc,
    minPlayers: 1,
    maxPlayers: 200,
    bots: true,
    setup(_p, ctx, o) {
      const max = spec.bank ? spec.bank.length : 20;
      const n = rounds(o, spec.defRounds, 3, max);
      // 選項順序也打亂，背答案位置沒用
      const qs = (spec.bank ? shuffle(spec.bank, ctx.rng).slice(0, n) : spec.make!(ctx.rng, n)).map((q) => {
        const order = shuffle(q.options.map((_, i) => i), ctx.rng);
        return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
      });
      return { steps: qSteps(qs.length), data: { qs } };
    },
    accept: (s, st, _p, v) => (isIndex(v, s.data.qs[st.i].options.length) ? v : undefined),
    onClose(s, st) {
      const a = s.data.qs[st.i].answer;
      let scores = s.scores;
      for (const [pid, g] of Object.entries(s.inputs[s.step])) if (g === a) scores = addScore(scores, pid, 1);
      return { ...s, scores };
    },
    viewInput: (s, st, pid) => ({ prompt: s.data.qs[st.i].q, wait: WAIT, input: { kind: 'choice', options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null } }),
    viewReveal(s, st, pid) {
      const q = s.data.qs[st.i];
      const out: Block[] = [{ t: 'answer', label: tt('答案', 'Answer'), value: q.options[q.answer] }, bars(s, q.options, pid, q.answer)];
      if (q.explain) out.push({ t: 'note', text: q.explain });
      return out;
    },
    viewSummary: (s, pid) => [scoreBlock(s, pid)],
    progress: (s, st) => ({ i: (st.i as number) + 1, n: s.steps.length }),
    bot(s, st, _b, ctx) {
      const q = s.data.qs[st.i];
      if (ctx.rng() < 0.6) return q.answer;
      return randInt(ctx.rng, 0, q.options.length - 1);
    },
  });
}

export const Q = (q: Text, options: Text[], answer: number, explain?: Text): QuizQ => ({ q, options, answer, explain });

/* ================= 題庫 ================= */

export const GEO_QS: QuizQ[] = [
  Q(tt('世界上面積最大的國家是？', 'The largest country by area?'), [tt('俄羅斯', 'Russia'), tt('加拿大', 'Canada'), tt('中國', 'China'), tt('美國', 'USA')], 0),
  Q(tt('日本的首都是？', 'The capital of Japan?'), [tt('大阪', 'Osaka'), tt('京都', 'Kyoto'), tt('東京', 'Tokyo'), tt('橫濱', 'Yokohama')], 2),
  Q(tt('世界上最長的河流之一、流經埃及的是？', 'Which long river flows through Egypt?'), [tt('尼羅河', 'The Nile'), tt('亞馬遜河', 'The Amazon'), tt('長江', 'The Yangtze'), tt('密西西比河', 'The Mississippi')], 0),
  Q(tt('澳洲的首都是？', 'The capital of Australia?'), [tt('雪梨', 'Sydney'), tt('墨爾本', 'Melbourne'), tt('坎培拉', 'Canberra'), tt('伯斯', 'Perth')], 2, tt('很多人以為是雪梨，其實是坎培拉。', 'Many guess Sydney, but it’s Canberra.')),
  Q(tt('世界最高峰是？', 'The world’s highest mountain?'), [tt('聖母峰', 'Mount Everest'), tt('K2', 'K2'), tt('富士山', 'Mount Fuji'), tt('玉山', 'Yushan')], 0, tt('約 8,849 公尺。', 'About 8,849 m.')),
  Q(tt('台灣最高的山是？', 'Taiwan’s highest mountain?'), [tt('雪山', 'Xueshan'), tt('玉山', 'Yushan'), tt('合歡山', 'Hehuan'), tt('阿里山', 'Alishan')], 1, tt('約 3,952 公尺。', 'About 3,952 m.')),
  Q(tt('哪一個洲的國家數量最多？', 'Which continent has the most countries?'), [tt('亞洲', 'Asia'), tt('歐洲', 'Europe'), tt('非洲', 'Africa'), tt('南美洲', 'South America')], 2),
  Q(tt('艾菲爾鐵塔在哪個城市？', 'Where is the Eiffel Tower?'), [tt('倫敦', 'London'), tt('巴黎', 'Paris'), tt('羅馬', 'Rome'), tt('柏林', 'Berlin')], 1),
  Q(tt('世界上最大的海洋是？', 'The largest ocean?'), [tt('大西洋', 'Atlantic'), tt('印度洋', 'Indian'), tt('北極海', 'Arctic'), tt('太平洋', 'Pacific')], 3),
  Q(tt('巴西人主要說哪一種語言？', 'The main language of Brazil?'), [tt('西班牙語', 'Spanish'), tt('葡萄牙語', 'Portuguese'), tt('英語', 'English'), tt('法語', 'French')], 1),
  Q(tt('世界上最大的沙漠（不含極地）是？', 'The largest non-polar desert?'), [tt('撒哈拉沙漠', 'The Sahara'), tt('戈壁沙漠', 'The Gobi'), tt('阿塔卡馬沙漠', 'The Atacama'), tt('澳洲內陸沙漠', 'The Great Victoria')], 0),
  Q(tt('加拿大國旗上的圖案是？', 'What is on Canada’s flag?'), [tt('楓葉', 'A maple leaf'), tt('星星', 'A star'), tt('老鷹', 'An eagle'), tt('太陽', 'The sun')], 0),
  Q(tt('法國的首都是？', 'The capital of France?'), [tt('巴黎', 'Paris'), tt('里昂', 'Lyon'), tt('馬賽', 'Marseille'), tt('尼斯', 'Nice')], 0),
  Q(tt('2023 年起，世界人口最多的國家是？', 'Since 2023, the most populous country is?'), [tt('印度', 'India'), tt('中國', 'China'), tt('美國', 'USA'), tt('印尼', 'Indonesia')], 0),
  Q(tt('哪個國家的形狀像一隻靴子？', 'Which country is shaped like a boot?'), [tt('義大利', 'Italy'), tt('西班牙', 'Spain'), tt('希臘', 'Greece'), tt('葡萄牙', 'Portugal')], 0),
  Q(tt('吉薩金字塔在哪個國家？', 'Which country are the Giza pyramids in?'), [tt('埃及', 'Egypt'), tt('墨西哥', 'Mexico'), tt('秘魯', 'Peru'), tt('印度', 'India')], 0),
  Q(tt('台灣最長的河流是？', 'Taiwan’s longest river?'), [tt('濁水溪', 'Zhuoshui River'), tt('淡水河', 'Tamsui River'), tt('高屏溪', 'Gaoping River'), tt('大甲溪', 'Dajia River')], 0),
  Q(tt('縱貫南美洲西岸的山脈是？', 'Which mountain range runs down western South America?'), [tt('安地斯山脈', 'The Andes'), tt('洛磯山脈', 'The Rockies'), tt('阿爾卑斯山脈', 'The Alps'), tt('喜馬拉雅山脈', 'The Himalayas')], 0),
  Q(tt('韓國的首都是？', 'The capital of South Korea?'), [tt('首爾', 'Seoul'), tt('釜山', 'Busan'), tt('仁川', 'Incheon'), tt('大邱', 'Daegu')], 0),
  Q(tt('世界上最大的島（不算大陸）是？', 'The largest island (not a continent)?'), [tt('格陵蘭', 'Greenland'), tt('馬達加斯加', 'Madagascar'), tt('婆羅洲', 'Borneo'), tt('新幾內亞', 'New Guinea')], 0),
];

export const WORD_QS: QuizQ[] = [
  Q(tt('“grateful” 是什麼意思？', 'Which word means “thankful”?'), [tt('感恩的', 'grateful'), tt('生氣的', 'angry'), tt('害怕的', 'afraid'), tt('無聊的', 'bored')], 0),
  Q(tt('“library” 是什麼地方？', 'Where do you borrow books?'), [tt('圖書館', 'library'), tt('醫院', 'hospital'), tt('車站', 'station'), tt('市場', 'market')], 0),
  Q(tt('“brave” 的意思是？', 'Which word means “not afraid”?'), [tt('勇敢的', 'brave'), tt('安靜的', 'quiet'), tt('懶惰的', 'lazy'), tt('聰明的', 'clever')], 0),
  Q(tt('“breakfast” 是哪一餐？', 'The first meal of the day?'), [tt('午餐', 'lunch'), tt('早餐', 'breakfast'), tt('晚餐', 'dinner'), tt('宵夜', 'supper')], 1),
  Q(tt('“umbrella” 是什麼？', 'What keeps you dry in the rain?'), [tt('雨傘', 'umbrella'), tt('雨鞋', 'boots'), tt('毛巾', 'towel'), tt('帽子', 'hat')], 0),
  Q(tt('“neighbor” 指的是？', 'The person who lives next door?'), [tt('同事', 'colleague'), tt('鄰居', 'neighbor'), tt('親戚', 'relative'), tt('老師', 'teacher')], 1),
  Q(tt('“honest” 的意思是？', 'Which word means “telling the truth”?'), [tt('誠實的', 'honest'), tt('有錢的', 'rich'), tt('快樂的', 'happy'), tt('忙碌的', 'busy')], 0),
  Q(tt('“journey” 的意思是？', 'Which word means a long trip?'), [tt('旅程', 'journey'), tt('工作', 'job'), tt('故事', 'story'), tt('遊戲', 'game')], 0),
  Q(tt('“delicious” 用來形容？', 'Which word describes tasty food?'), [tt('美味的', 'delicious'), tt('昂貴的', 'expensive'), tt('乾淨的', 'clean'), tt('危險的', 'dangerous')], 0),
  Q(tt('“patient” 當形容詞的意思是？', 'Which word means “able to wait calmly”?'), [tt('有耐心的', 'patient'), tt('急躁的', 'impatient'), tt('害羞的', 'shy'), tt('好奇的', 'curious')], 0),
  Q(tt('“celebrate” 的意思是？', 'Which word means “to mark a happy occasion”?'), [tt('慶祝', 'celebrate'), tt('抱怨', 'complain'), tt('道歉', 'apologize'), tt('等待', 'wait')], 0),
  Q(tt('“kitchen” 是家裡的哪裡？', 'Where do you cook at home?'), [tt('臥室', 'bedroom'), tt('浴室', 'bathroom'), tt('廚房', 'kitchen'), tt('客廳', 'living room')], 2),
  Q(tt('“thirsty” 是什麼意思？', 'Which word means “wanting a drink”?'), [tt('口渴的', 'thirsty'), tt('肚子餓的', 'hungry'), tt('累的', 'tired'), tt('冷的', 'cold')], 0),
  Q(tt('“hospital” 是什麼地方？', 'Where do doctors care for sick people?'), [tt('醫院', 'hospital'), tt('學校', 'school'), tt('公園', 'park'), tt('銀行', 'bank')], 0),
  Q(tt('“weekend” 指的是？', 'Which word means “Saturday and Sunday”?'), [tt('週末', 'weekend'), tt('平日', 'weekday'), tt('半夜', 'midnight'), tt('季節', 'season')], 0),
  Q(tt('“kind” 當形容詞的意思是？', 'Which word means “friendly and caring”?'), [tt('親切的', 'kind'), tt('吵鬧的', 'noisy'), tt('懶惰的', 'lazy'), tt('害羞的', 'shy')], 0),
  Q(tt('“borrow” 的意思是？', 'Which word means “take something you will give back”?'), [tt('借（進來）', 'borrow'), tt('歸還', 'return'), tt('買', 'buy'), tt('賣', 'sell')], 0),
  Q(tt('“invite” 的意思是？', 'Which word means “ask someone to come”?'), [tt('邀請', 'invite'), tt('拒絕', 'refuse'), tt('等待', 'wait'), tt('忘記', 'forget')], 0),
  Q(tt('“healthy” 的意思是？', 'Which word means “well and strong”?'), [tt('健康的', 'healthy'), tt('生病的', 'sick'), tt('危險的', 'dangerous'), tt('昂貴的', 'expensive')], 0),
  Q(tt('“cousin” 指的是？', 'Your aunt’s child is your…?'), [tt('堂（表）兄弟姊妹', 'cousin'), tt('叔叔', 'uncle'), tt('姪子', 'nephew'), tt('爺爺', 'grandpa')], 0),
];

export const IDIOM_QS: QuizQ[] = [
  Q(tt('「一石二___」', 'Complete the idiom “一石二___” (kill two birds with one stone)'), [tt('鳥', '鳥 (bird)'), tt('魚', '魚 (fish)'), tt('馬', '馬 (horse)'), tt('牛', '牛 (ox)')], 0, tt('一個行動得到兩個好處。', 'One action, two benefits.')),
  Q(tt('「畫蛇添___」', 'Complete “畫蛇添___” (overdoing it)'), [tt('腳', '腳 (feet)'), tt('翅', '翅 (wings)'), tt('角', '角 (horns)'), tt('尾', '尾 (tail)')], 0, tt('多此一舉，反而壞事。', 'Adding something unnecessary that spoils it.')),
  Q(tt('「對牛彈___」', 'Complete “對牛彈___” (wasted effort on the wrong audience)'), [tt('琴', '琴 (zither)'), tt('笛', '笛 (flute)'), tt('鼓', '鼓 (drum)'), tt('歌', '歌 (song)')], 0),
  Q(tt('「守株待___」', 'Complete “守株待___” (waiting for luck)'), [tt('兔', '兔 (rabbit)'), tt('鹿', '鹿 (deer)'), tt('狗', '狗 (dog)'), tt('雞', '雞 (chicken)')], 0, tt('比喻不努力、只想等好運。', 'Waiting for luck instead of working.')),
  Q(tt('「亡羊補___」', 'Complete “亡羊補___” (better late than never)'), [tt('牢', '牢 (pen)'), tt('網', '網 (net)'), tt('門', '門 (gate)'), tt('牆', '牆 (wall)')], 0, tt('出問題後趕快補救，還來得及。', 'Fix it after a loss; it’s not too late.')),
  Q(tt('「井底之___」', 'Complete “井底之___” (narrow view)'), [tt('蛙', '蛙 (frog)'), tt('魚', '魚 (fish)'), tt('龜', '龜 (turtle)'), tt('蛇', '蛇 (snake)')], 0),
  Q(tt('「半途而___」', 'Complete “半途而___” (giving up halfway)'), [tt('廢', '廢 (abandon)'), tt('返', '返 (return)'), tt('止', '止 (stop)'), tt('行', '行 (go)')], 0),
  Q(tt('「狐假虎___」', 'Complete “狐假虎___” (borrowing another’s power)'), [tt('威', '威 (might)'), tt('力', '力 (strength)'), tt('勢', '勢 (power)'), tt('名', '名 (name)')], 0),
  Q(tt('「三___兩意」', 'Complete “三___兩意” (indecisive)'), [tt('心', '心 (heart)'), tt('思', '思 (thought)'), tt('言', '言 (word)'), tt('人', '人 (person)')], 0),
  Q(tt('「雪中送___」', 'Complete “雪中送___” (help in time of need)'), [tt('炭', '炭 (charcoal)'), tt('衣', '衣 (clothes)'), tt('飯', '飯 (rice)'), tt('傘', '傘 (umbrella)')], 0, tt('在別人最需要的時候幫忙。', 'Helping someone when they need it most.')),
  Q(tt('「塞翁失___」', 'Complete “塞翁失___” (a blessing in disguise)'), [tt('馬', '馬 (horse)'), tt('羊', '羊 (sheep)'), tt('牛', '牛 (ox)'), tt('雞', '雞 (chicken)')], 0, tt('壞事也可能變成好事。', 'A loss may turn out to be a gain.')),
  Q(tt('「九牛一___」', 'Complete “九牛一___” (a drop in the ocean)'), [tt('毛', '毛 (hair)'), tt('角', '角 (horn)'), tt('尾', '尾 (tail)'), tt('蹄', '蹄 (hoof)')], 0),
  Q(tt('「對答如___」', 'Complete “對答如___” (answering fluently)'), [tt('流', '流 (flow)'), tt('水', '水 (water)'), tt('風', '風 (wind)'), tt('雲', '雲 (cloud)')], 0, tt('回答問題又快又流利。', 'Answering quickly and smoothly.')),
  Q(tt('「一舉兩___」', 'Complete “一舉兩___” (two gains at once)'), [tt('得', '得 (gain)'), tt('成', '成 (finish)'), tt('全', '全 (whole)'), tt('勝', '勝 (win)')], 0, tt('做一件事，同時得到兩種好處。', 'One act brings two benefits.')),
  Q(tt('「自相矛___」', 'Complete “自相矛___” (contradicting yourself)'), [tt('盾', '盾 (shield)'), tt('刀', '刀 (knife)'), tt('劍', '劍 (sword)'), tt('槍', '槍 (gun)')], 0, tt('自己說的話前後衝突。', 'Your own words clash with each other.')),
  Q(tt('「杯弓蛇___」', 'Complete “杯弓蛇___” (scared by your own imagination)'), [tt('影', '影 (shadow)'), tt('頭', '頭 (head)'), tt('尾', '尾 (tail)'), tt('毒', '毒 (venom)')], 0, tt('把杯中的弓影看成蛇，比喻疑神疑鬼、自己嚇自己。', 'Mistaking a bow’s reflection for a snake: needless fear.')),
  Q(tt('「熟能生___」', 'Complete “熟能生___” (practice makes perfect)'), [tt('巧', '巧 (skill)'), tt('手', '手 (hand)'), tt('花', '花 (flower)'), tt('財', '財 (wealth)')], 0, tt('練習多了，自然就熟練。', 'Practice makes perfect.')),
  Q(tt('「人山人___」', 'Complete “人山人___” (huge crowds)'), [tt('海', '海 (sea)'), tt('河', '河 (river)'), tt('林', '林 (forest)'), tt('口', '口 (mouth)')], 0, tt('形容人非常多。', 'A sea of people.')),
  Q(tt('「七上八___」', 'Complete “七上八___” (feeling uneasy)'), [tt('下', '下 (down)'), tt('落', '落 (fall)'), tt('去', '去 (go)'), tt('亂', '亂 (mess)')], 0, tt('心裡忐忑不安。', 'Nervous and unsettled inside.')),
  Q(tt('「百聞不如一___」', 'Complete “百聞不如一___” (seeing is believing)'), [tt('見', '見 (see)'), tt('看', '看 (look)'), tt('試', '試 (try)'), tt('聽', '聽 (hear)')], 0, tt('聽別人說一百次，不如親眼看一次。', 'Seeing once beats hearing a hundred times.')),
];

export const ANIMAL_QS: QuizQ[] = [
  Q(tt('世界上最大的動物是？', 'The largest animal on Earth?'), [tt('藍鯨', 'Blue whale'), tt('大象', 'Elephant'), tt('長頸鹿', 'Giraffe'), tt('鯊魚', 'Shark')], 0),
  Q(tt('哪一種動物會「倒掛」睡覺？', 'Which animal sleeps upside down?'), [tt('蝙蝠', 'Bat'), tt('貓頭鷹', 'Owl'), tt('松鼠', 'Squirrel'), tt('猴子', 'Monkey')], 0),
  Q(tt('企鵝主要住在地球的哪一邊？', 'Penguins mostly live in…'), [tt('南半球', 'The Southern Hemisphere'), tt('北極', 'The Arctic'), tt('赤道沙漠', 'Equatorial deserts'), tt('熱帶雨林', 'Rainforests')], 0),
  Q(tt('「咩～」是哪一種動物的叫聲？', 'Which animal says “baa”?'), [tt('羊', 'Sheep'), tt('牛', 'Cow'), tt('豬', 'Pig'), tt('馬', 'Horse')], 0),
  Q(tt('跑最快的陸地動物是？', 'The fastest land animal?'), [tt('獵豹', 'Cheetah'), tt('獅子', 'Lion'), tt('馬', 'Horse'), tt('鴕鳥', 'Ostrich')], 0),
  Q(tt('無尾熊最愛吃的是？', 'What do koalas mostly eat?'), [tt('尤加利葉', 'Eucalyptus leaves'), tt('竹子', 'Bamboo'), tt('香蕉', 'Bananas'), tt('昆蟲', 'Insects')], 0),
  Q(tt('哪一種動物有三顆心臟？', 'Which animal has three hearts?'), [tt('章魚', 'Octopus'), tt('海豚', 'Dolphin'), tt('烏龜', 'Turtle'), tt('青蛙', 'Frog')], 0),
  Q(tt('台灣黑熊胸前有什麼形狀的白毛？', 'What shape is the white mark on a Formosan black bear’s chest?'), [tt('V 字形', 'A V shape'), tt('圓形', 'A circle'), tt('星形', 'A star'), tt('沒有', 'None')], 0),
  Q(tt('蜜蜂用什麼方式告訴同伴花在哪裡？', 'How do bees tell others where flowers are?'), [tt('跳舞', 'Dancing'), tt('唱歌', 'Singing'), tt('留下腳印', 'Footprints'), tt('發光', 'Glowing')], 0),
  Q(tt('哪一種鳥不會飛？', 'Which bird cannot fly?'), [tt('鴕鳥', 'Ostrich'), tt('老鷹', 'Eagle'), tt('麻雀', 'Sparrow'), tt('鸚鵡', 'Parrot')], 0),
  Q(tt('長頸鹿的舌頭大約是什麼顏色？', 'What colour is a giraffe’s tongue?'), [tt('深紫黑色', 'Dark purple-black'), tt('粉紅色', 'Pink'), tt('黃色', 'Yellow'), tt('白色', 'White')], 0),
  Q(tt('蝴蝶小時候是什麼？', 'What is a butterfly when young?'), [tt('毛毛蟲', 'A caterpillar'), tt('蝌蚪', 'A tadpole'), tt('蛹', 'A pupa only'), tt('螞蟻', 'An ant')], 0),
  Q(tt('哪一種動物會用長鼻子吸水來喝、洗澡？', 'Which animal drinks and bathes using its trunk?'), [tt('大象', 'Elephant'), tt('河馬', 'Hippo'), tt('犀牛', 'Rhino'), tt('駱駝', 'Camel')], 0),
  Q(tt('章魚有幾隻腕足？', 'How many arms does an octopus have?'), [tt('8 隻', '8'), tt('6 隻', '6'), tt('10 隻', '10'), tt('12 隻', '12')], 0),
  Q(tt('駱駝的駝峰裡主要儲存什麼？', 'What does a camel’s hump mainly store?'), [tt('脂肪', 'Fat'), tt('水', 'Water'), tt('空氣', 'Air'), tt('骨頭', 'Bone')], 0),
  Q(tt('青蛙小時候叫什麼？', 'What is a young frog called?'), [tt('蝌蚪', 'A tadpole'), tt('毛毛蟲', 'A caterpillar'), tt('孑孓', 'A mosquito larva'), tt('魚苗', 'A fry')], 0),
  Q(tt('下面哪一種是哺乳類？', 'Which one is a mammal?'), [tt('海豚', 'Dolphin'), tt('鯊魚', 'Shark'), tt('鮭魚', 'Salmon'), tt('海龜', 'Sea turtle')], 0),
  Q(tt('貓頭鷹大多在什麼時候出來找食物？', 'When do most owls hunt?'), [tt('晚上', 'At night'), tt('中午', 'At noon'), tt('只在下雨天', 'Only when it rains'), tt('只在冬天', 'Only in winter')], 0),
  Q(tt('大貓熊最主要的食物是？', 'A giant panda mainly eats…'), [tt('竹子', 'Bamboo'), tt('香蕉', 'Bananas'), tt('魚', 'Fish'), tt('蜂蜜', 'Honey')], 0),
  Q(tt('變色龍改變顏色，主要是為了？', 'Chameleons change colour mainly to…'), [tt('表達情緒、調節體溫', 'Signal mood and control body heat'), tt('因為肚子餓', 'Show they are hungry'), tt('因為在睡覺', 'Fall asleep'), tt('因為下雨', 'React to rain')], 0),
];

export const EMOJI_QS: QuizQ[] = [
  Q(tt('🔥🚒👨‍🚒 猜一個職業', '🔥🚒👨‍🚒 guess the job'), [tt('消防員', 'Firefighter'), tt('廚師', 'Chef'), tt('司機', 'Driver'), tt('警察', 'Police officer')], 0),
  Q(tt('🌧️🐱🐶 猜一句英文俗語', '🌧️🐱🐶 guess the English saying'), [tt('下傾盆大雨', 'Raining cats and dogs'), tt('寵物店', 'A pet shop'), tt('動物園', 'A zoo'), tt('天氣預報', 'A forecast')], 0),
  Q(tt('🎂🕯️🎉 猜一個場合', '🎂🕯️🎉 guess the occasion'), [tt('生日派對', 'A birthday party'), tt('婚禮', 'A wedding'), tt('畢業典禮', 'A graduation'), tt('聖誕節', 'Christmas')], 0),
  Q(tt('🐉🚣 猜一個節日', '🐉🚣 guess the festival'), [tt('端午節', 'Dragon Boat Festival'), tt('中秋節', 'Mid-Autumn'), tt('元宵節', 'Lantern Festival'), tt('春節', 'Lunar New Year')], 0),
  Q(tt('🌕🥮🐇 猜一個節日', '🌕🥮🐇 guess the festival'), [tt('中秋節', 'Mid-Autumn Festival'), tt('復活節', 'Easter'), tt('清明節', 'Qingming'), tt('感恩節', 'Thanksgiving')], 0),
  Q(tt('⏰😴💤 猜一個成語', '⏰😴💤 guess the phrase'), [tt('睡過頭', 'Oversleeping'), tt('早起的鳥兒', 'The early bird'), tt('分秒必爭', 'Every second counts'), tt('夜貓子', 'Night owl')], 0),
  Q(tt('🦁👑 猜一部動物主題的故事', '🦁👑 guess the story theme'), [tt('森林之王', 'King of the jungle'), tt('海底冒險', 'Under the sea'), tt('太空旅行', 'Space travel'), tt('魔法學校', 'Wizard school')], 0),
  Q(tt('🧊❄️👸 猜一個主題', '🧊❄️👸 guess the theme'), [tt('冰雪公主', 'Ice princess'), tt('沙漠探險', 'Desert trek'), tt('海盜船', 'Pirate ship'), tt('恐龍時代', 'Dinosaur age')], 0),
  Q(tt('🍳🥓☕ 猜一餐', '🍳🥓☕ guess the meal'), [tt('早餐', 'Breakfast'), tt('午餐', 'Lunch'), tt('晚餐', 'Dinner'), tt('下午茶', 'Afternoon tea')], 0),
  Q(tt('🎄🎅🎁 猜一個節日', '🎄🎅🎁 guess the holiday'), [tt('聖誕節', 'Christmas'), tt('新年', 'New Year'), tt('情人節', 'Valentine’s Day'), tt('萬聖節', 'Halloween')], 0),
  Q(tt('📚✏️🏫 猜一個地方', '📚✏️🏫 guess the place'), [tt('學校', 'School'), tt('書店', 'Bookshop'), tt('辦公室', 'Office'), tt('圖書館', 'Library')], 0),
  Q(tt('🏃‍♂️💨🐢🏁 猜一個寓言', '🏃‍♂️💨🐢🏁 guess the fable'), [tt('龜兔賽跑', 'The Tortoise and the Hare'), tt('狼來了', 'The Boy Who Cried Wolf'), tt('螞蟻與蚱蜢', 'The Ant and the Grasshopper'), tt('北風與太陽', 'The North Wind and the Sun')], 0),
  Q(tt('🌙⭐🛏️ 猜一句話', '🌙⭐🛏️ guess the phrase'), [tt('晚安', 'Good night'), tt('早安', 'Good morning'), tt('吃午餐', 'Lunch time'), tt('生日快樂', 'Happy birthday')], 0),
  Q(tt('🐣🥚🐰 猜一個節日', '🐣🥚🐰 guess the holiday'), [tt('復活節', 'Easter'), tt('中秋節', 'Mid-Autumn'), tt('萬聖節', 'Halloween'), tt('感恩節', 'Thanksgiving')], 0),
  Q(tt('🎃👻🍬 猜一個節日', '🎃👻🍬 guess the holiday'), [tt('萬聖節', 'Halloween'), tt('聖誕節', 'Christmas'), tt('春節', 'Lunar New Year'), tt('復活節', 'Easter')], 0),
  Q(tt('🧧🐲🧨 猜一個節日', '🧧🐲🧨 guess the holiday'), [tt('春節', 'Lunar New Year'), tt('端午節', 'Dragon Boat'), tt('中秋節', 'Mid-Autumn'), tt('清明節', 'Qingming')], 0),
  Q(tt('🏮🍡❓ 猜一個節日', '🏮🍡❓ guess the holiday'), [tt('元宵節', 'Lantern Festival'), tt('清明節', 'Qingming'), tt('中秋節', 'Mid-Autumn'), tt('端午節', 'Dragon Boat')], 0),
  Q(tt('🐺👦📢 猜一個寓言', '🐺👦📢 guess the fable'), [tt('狼來了', 'The Boy Who Cried Wolf'), tt('三隻小豬', 'The Three Little Pigs'), tt('小紅帽', 'Little Red Riding Hood'), tt('龜兔賽跑', 'The Tortoise and the Hare')], 0),
  Q(tt('🏥👩‍⚕️💉 猜一個職業', '🏥👩‍⚕️💉 guess the job'), [tt('護理師', 'Nurse'), tt('老師', 'Teacher'), tt('廚師', 'Chef'), tt('農夫', 'Farmer')], 0),
  Q(tt('✈️🧳🗺️ 猜一件事', '🧳✈️🗺️ guess the activity'), [tt('出國旅行', 'Travelling abroad'), tt('搬家', 'Moving house'), tt('上班', 'Going to work'), tt('考試', 'Taking an exam')], 0),
];

export const BIBLE_WHO_QS: QuizQ[] = [
  Q(tt('線索：彩衣、被哥哥賣掉、後來在埃及當宰相。他是誰？', 'Clues: a coat of many colours, sold by his brothers, later ruled in Egypt. Who?'), [tt('約瑟', 'Joseph'), tt('摩西', 'Moses'), tt('但以理', 'Daniel'), tt('大衛', 'David')], 0, tt('創世記 37–50 章。', 'Genesis 37–50.')),
  Q(tt('線索：獅子坑、天天三次禱告。他是誰？', 'Clues: the lions’ den, prayed three times a day. Who?'), [tt('但以理', 'Daniel'), tt('以利亞', 'Elijah'), tt('約拿', 'Jonah'), tt('撒母耳', 'Samuel')], 0, tt('但以理書第 6 章。', 'Daniel 6.')),
  Q(tt('線索：長頭髮、力氣很大。他是誰？', 'Clues: long hair, great strength. Who?'), [tt('參孫', 'Samson'), tt('基甸', 'Gideon'), tt('掃羅', 'Saul'), tt('約書亞', 'Joshua')], 0, tt('士師記 13–16 章。', 'Judges 13–16.')),
  Q(tt('線索：對婆婆說「你往哪裡去，我也往那裡去」。她是誰？', 'Clues: told her mother-in-law “where you go, I will go”. Who?'), [tt('路得', 'Ruth'), tt('以斯帖', 'Esther'), tt('馬利亞', 'Mary'), tt('撒拉', 'Sarah')], 0, tt('路得記第 1 章。', 'Ruth 1.')),
  Q(tt('線索：稅吏、個子矮、爬上桑樹看耶穌。他是誰？', 'Clues: tax collector, short, climbed a tree to see Jesus. Who?'), [tt('撒該', 'Zacchaeus'), tt('馬太', 'Matthew'), tt('彼得', 'Peter'), tt('尼哥底母', 'Nicodemus')], 0, tt('路加福音第 19 章。', 'Luke 19.')),
  Q(tt('線索：漁夫、在水面上走了幾步、後來成為使徒的領袖。他是誰？', 'Clues: fisherman, walked a few steps on water, led the apostles. Who?'), [tt('彼得', 'Peter'), tt('約翰', 'John'), tt('安得烈', 'Andrew'), tt('雅各', 'James')], 0),
  Q(tt('線索：王后、勇敢為族人求情。她是誰？', 'Clues: a queen who bravely pleaded for her people. Who?'), [tt('以斯帖', 'Esther'), tt('拔示巴', 'Bathsheba'), tt('底波拉', 'Deborah'), tt('利百加', 'Rebekah')], 0, tt('以斯帖記。', 'The book of Esther.')),
  Q(tt('線索：在大馬士革路上看見大光、後來寫了很多書信。他是誰？', 'Clues: saw a great light on the road to Damascus, wrote many letters. Who?'), [tt('保羅', 'Paul'), tt('提摩太', 'Timothy'), tt('巴拿巴', 'Barnabas'), tt('路加', 'Luke')], 0, tt('使徒行傳第 9 章。', 'Acts 9.')),
  Q(tt('線索：最有智慧的王、建造聖殿。他是誰？', 'Clues: the wisest king, built the temple. Who?'), [tt('所羅門', 'Solomon'), tt('大衛', 'David'), tt('希西家', 'Hezekiah'), tt('約西亞', 'Josiah')], 0),
  Q(tt('線索：一百歲才生兒子以撒，被稱為信心之父。他是誰？', 'Clues: had Isaac at 100, called the father of faith. Who?'), [tt('亞伯拉罕', 'Abraham'), tt('以撒', 'Isaac'), tt('雅各', 'Jacob'), tt('挪亞', 'Noah')], 0),
  Q(tt('線索：造方舟、大洪水、彩虹之約。他是誰？', 'Clues: built an ark, the great flood, the rainbow promise. Who?'), [tt('挪亞', 'Noah'), tt('亞伯拉罕', 'Abraham'), tt('摩西', 'Moses'), tt('約書亞', 'Joshua')], 0, tt('創世記 6–9 章。', 'Genesis 6–9.')),
  Q(tt('線索：牧羊少年、用機弦甩石打倒巨人，後來作王。他是誰？', 'Clues: a shepherd boy, a sling and a giant, later king. Who?'), [tt('大衛', 'David'), tt('掃羅', 'Saul'), tt('所羅門', 'Solomon'), tt('約拿單', 'Jonathan')], 0, tt('撒母耳記上第 17 章。', '1 Samuel 17.')),
  Q(tt('線索：不想去尼尼微、坐船逃跑、被大魚吞下。他是誰？', 'Clues: ran from Nineveh by ship, swallowed by a great fish. Who?'), [tt('約拿', 'Jonah'), tt('約伯', 'Job'), tt('以利亞', 'Elijah'), tt('彼得', 'Peter')], 0, tt('約拿書 1–2 章。', 'Jonah 1–2.')),
  Q(tt('線索：燃燒的荊棘、帶百姓出埃及、領受十誡。他是誰？', 'Clues: the burning bush, led the people out of Egypt, received the Ten Commandments. Who?'), [tt('摩西', 'Moses'), tt('亞倫', 'Aaron'), tt('約書亞', 'Joshua'), tt('撒母耳', 'Samuel')], 0, tt('出埃及記 3–20 章。', 'Exodus 3–20.')),
  Q(tt('線索：坐在耶穌腳前聽道，姊姊在廚房忙著招待。她是誰？', 'Clues: sat at Jesus’ feet listening while her sister served. Who?'), [tt('馬利亞', 'Mary'), tt('馬大', 'Martha'), tt('撒拉', 'Sarah'), tt('哈拿', 'Hannah')], 0, tt('路加福音 10:38–42。', 'Luke 10:38–42.')),
  Q(tt('線索：一夕之間失去一切，仍說「賞賜的是耶和華，收取的也是耶和華」。他是誰？', 'Clues: lost everything, yet said “The Lord gave and the Lord has taken away.” Who?'), [tt('約伯', 'Job'), tt('約瑟', 'Joseph'), tt('挪亞', 'Noah'), tt('以撒', 'Isaac')], 0, tt('約伯記 1:21。', 'Job 1:21.')),
  Q(tt('線索：繞耶利哥城七天、吹角呼喊，城牆就倒塌。他是誰？', 'Clues: marched round Jericho for seven days, trumpets blew, the walls fell. Who?'), [tt('約書亞', 'Joshua'), tt('基甸', 'Gideon'), tt('參孫', 'Samson'), tt('大衛', 'David')], 0, tt('約書亞記第 6 章。', 'Joshua 6.')),
  Q(tt('線索：烏鴉叼食物餵他、在迦密山求火從天降下。他是誰？', 'Clues: fed by ravens, called down fire on Mount Carmel. Who?'), [tt('以利亞', 'Elijah'), tt('以利沙', 'Elisha'), tt('以賽亞', 'Isaiah'), tt('但以理', 'Daniel')], 0, tt('列王紀上 17–18 章。', '1 Kings 17–18.')),
  Q(tt('線索：說要摸到釘痕才相信耶穌復活。他是誰？', 'Clues: wanted to touch the nail marks before believing Jesus had risen. Who?'), [tt('多馬', 'Thomas'), tt('彼得', 'Peter'), tt('約翰', 'John'), tt('雅各', 'James')], 0, tt('約翰福音 20:24–29。', 'John 20:24–29.')),
  Q(tt('線索：在聖殿供職的祭司，年老得子，兒子是施洗約翰。他是誰？', 'Clues: a temple priest who had a son in old age: John the Baptist. Who?'), [tt('撒迦利亞', 'Zechariah'), tt('以利', 'Eli'), tt('亞倫', 'Aaron'), tt('西面', 'Simeon')], 0, tt('路加福音第 1 章。', 'Luke 1.')),
];

/** 數學快手：每場由亂數產生題目，選項含相近的干擾答案。 */
export function makeMath(rng: () => number, n: number): QuizQ[] {
  const out: QuizQ[] = [];
  for (let k = 0; k < n; k++) {
    const kind = k % 4;
    let a: number, b: number, ans: number, sym: string;
    if (kind === 0) ((a = randInt(rng, 12, 89)), (b = randInt(rng, 12, 89)), (ans = a + b), (sym = '+'));
    else if (kind === 1) ((a = randInt(rng, 40, 99)), (b = randInt(rng, 11, a - 1)), (ans = a - b), (sym = '−'));
    else if (kind === 2) ((a = randInt(rng, 3, 12)), (b = randInt(rng, 3, 12)), (ans = a * b), (sym = '×'));
    else ((b = randInt(rng, 2, 9)), (ans = randInt(rng, 3, 12)), (a = ans * b), (sym = '÷'));
    const set = new Set<number>([ans]);
    for (const d of shuffle([1, -1, 2, -2, 10, -10, 3, -3], rng)) {
      if (set.size >= 4) break;
      if (ans + d > 0) set.add(ans + d);
    }
    const opts = [...set];
    const text = `${a} ${sym} ${b} = ?`;
    out.push({ q: tt(text, text), options: opts.map((x) => tt(String(x), String(x))), answer: 0 });
  }
  return out;
}

/* ================= 遊戲 ================= */

export const geoQuiz = quizGame({ id: 'geoQuiz', name: tt('地理達人', 'Geography Master'), desc: tt('世界各國、首都、山川和海洋。一起環遊世界，看誰是地理達人。', 'Countries, capitals, mountains and oceans. Tour the world and find your geography master.'), bank: GEO_QS, defRounds: 10 });
export const wordQuiz = quizGame({ id: 'wordQuiz', name: tt('英文單字王', 'Word Master'), desc: tt('看英文選中文、看意思選單字。輕鬆複習生活英文單字。', 'Match English words and meanings. A friendly everyday-vocabulary workout.'), bank: WORD_QS, defRounds: 10 });
export const idiomQuiz = quizGame({ id: 'idiomQuiz', name: tt('成語挑戰王', 'Idiom Challenge'), desc: tt('成語填空，猜對再看一句白話解釋。', 'Fill in the missing character of Chinese idioms, with a plain explanation after each.'), bank: IDIOM_QS, defRounds: 10 });
export const animalQuiz = quizGame({ id: 'animalQuiz', name: tt('動物猜猜樂', 'Guess the Animal'), desc: tt('有趣的動物冷知識，大人小孩一起玩。', 'Fun animal facts for kids and grown-ups alike.'), bank: ANIMAL_QS, defRounds: 10 });
export const emojiQuiz = quizGame({ id: 'emojiQuiz', name: tt('表情符號猜謎', 'Emoji Puzzle'), desc: tt('看一串表情符號，猜節日、地方或故事。', 'Read a string of emojis and guess the festival, place or story.'), bank: EMOJI_QS, defRounds: 10 });
export const bibleWho = quizGame({ id: 'bibleWho', name: tt('聖經人物猜猜看', 'Guess the Bible Character'), desc: tt('看線索猜聖經人物，公布時附經文出處。', 'Guess the Bible character from clues, with the reference shown after.'), bank: BIBLE_WHO_QS, defRounds: 10 });
export const mathRush = quizGame({ id: 'mathRush', name: tt('數學快手', 'Math Rush'), desc: tt('加減乘除心算題，每場題目都不一樣。可以搭配倒數計時更刺激。', 'Quick mental arithmetic, new questions every game. Add the countdown timer for extra fun.'), make: makeMath, defRounds: 10 });
