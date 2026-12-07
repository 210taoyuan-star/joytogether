// 小小看圖王：給還不識字的小朋友（約 3–6 歲）。每個答案都是大圖，搭配語音朗讀。
// 答對拿一顆星星，答錯不扣分。主持人可以選題目類型。題庫只在伺服器。
import type { Text } from './types.ts';
import { shuffle } from './rng.ts';
import { addScore, isIndex, scoreBlock, staged, type Label, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

import type { KidsCat } from './names.ts';
export { KIDS_CAT_NAMES, type KidsCat } from './names.ts';
export const KIDS_CATS: KidsCat[] = ['animals', 'colors', 'count', 'odd', 'life', 'vehicles', 'feelings', 'body', 'weather', 'pattern', 'pairs', 'jobs'];

export interface KidsQ {
  cat: KidsCat;
  q: Text;
  /** 題目附的大圖（例如要數的東西）。 */
  pic?: string;
  /** 選項：圖示加上一兩個字，方便大人一起念。 */
  options: Label[];
  answer: number;
}

type O = [string, string, string]; // 圖示、中文、英文
const opt = ([e, zh, en]: O): Label => (zh ? tt(`${e}\n${zh}`, `${e}\n${en}`) : e);
const k = (cat: KidsCat, qz: string, qe: string, options: O[], answer: number, pic?: string): KidsQ => {
  // 數數題：答案用同樣的圖排出來再加數字（例如 🐟🐟 2），小朋友可以對照圖片。
  const item = cat === 'count' && pic ? [...pic][0] : null;
  const asPic = (o: O): Label => (item && /^\d+$/.test(o[0]) && !o[1] ? `${item.repeat(Number(o[0]))}\n${o[0]}` : opt(o));
  return { cat, q: tt(qz, qe), options: options.map(asPic), answer, ...(pic ? { pic } : {}) };
};
const n = (x: number): O => [String(x), '', ''];
const e = (x: string): O => [x, '', ''];

const DOG: O = ['🐶', '小狗', 'Dog'];
const CAT: O = ['🐱', '小貓', 'Cat'];
const COW: O = ['🐮', '乳牛', 'Cow'];
const CHICK: O = ['🐔', '雞', 'Chicken'];
const PIG: O = ['🐷', '小豬', 'Pig'];
const SHEEP: O = ['🐑', '綿羊', 'Sheep'];
const DUCK: O = ['🦆', '鴨子', 'Duck'];
const FISH: O = ['🐟', '小魚', 'Fish'];
const ELEPHANT: O = ['🐘', '大象', 'Elephant'];
const LION: O = ['🦁', '獅子', 'Lion'];
const RABBIT: O = ['🐰', '兔子', 'Rabbit'];
const TURTLE: O = ['🐢', '烏龜', 'Turtle'];
const BIRD: O = ['🐦', '小鳥', 'Bird'];
const SNAIL: O = ['🐌', '蝸牛', 'Snail'];
const MOUSE: O = ['🐭', '老鼠', 'Mouse'];
const FROG: O = ['🐸', '青蛙', 'Frog'];
const MONKEY: O = ['🐵', '猴子', 'Monkey'];
const GIRAFFE: O = ['🦒', '長頸鹿', 'Giraffe'];
const PENGUIN: O = ['🐧', '企鵝', 'Penguin'];
const BEE: O = ['🐝', '蜜蜂', 'Bee'];

export const KIDS_QUESTIONS: KidsQ[] = [
  // 動物
  k('animals', '哪一個會「汪汪」叫？', 'Which one says "woof woof"?', [DOG, CAT, COW, CHICK], 0),
  k('animals', '哪一個會「喵喵」叫？', 'Which one says "meow"?', [PIG, CAT, SHEEP, DUCK], 1),
  k('animals', '哪一個會「哞～」？', 'Which one says "moo"?', [DUCK, DOG, COW, RABBIT], 2),
  k('animals', '哪一個會「呱呱」叫？', 'Which one says "quack quack"?', [DUCK, CAT, PIG, LION], 0),
  k('animals', '哪一個住在水裡？', 'Which one lives in the water?', [ELEPHANT, LION, RABBIT, FISH], 3),
  k('animals', '哪一個會飛？', 'Which one can fly?', [TURTLE, BIRD, SNAIL, COW], 1),
  k('animals', '哪一個最大？', 'Which one is the biggest?', [MOUSE, CHICK, ELEPHANT, RABBIT], 2),
  k('animals', '哪一個脖子最長？', 'Which one has the longest neck?', [GIRAFFE, PIG, DOG, FROG], 0),
  k('animals', '哪一個最愛吃香蕉？', 'Which one loves bananas?', [FISH, MONKEY, SHEEP, BEE], 1),
  k('animals', '哪一個會跳來跳去，還會「呱呱」叫？', 'Which one hops and says "ribbit"?', [FROG, TURTLE, ELEPHANT, BIRD], 0),
  k('animals', '哪一個住在很冷的冰上？', 'Which one lives on cold ice?', [LION, MONKEY, PENGUIN, PIG], 2),
  k('animals', '哪一個會做蜂蜜？', 'Which one makes honey?', [BEE, CAT, DUCK, MOUSE], 0),
  k('animals', '哪一個爬得最慢？', 'Which one is the slowest?', [RABBIT, SNAIL, DOG, BIRD], 1),
  // 顏色和形狀
  k('colors', '哪一個是紅色的？', 'Which one is red?', [['🍎', '蘋果', 'Apple'], ['🍌', '香蕉', 'Banana'], ['🥦', '花椰菜', 'Broccoli'], ['🍇', '葡萄', 'Grapes']], 0),
  k('colors', '哪一個是黃色的？', 'Which one is yellow?', [['🍓', '草莓', 'Strawberry'], ['🍆', '茄子', 'Eggplant'], ['🍌', '香蕉', 'Banana'], ['🥦', '花椰菜', 'Broccoli']], 2),
  k('colors', '哪一個是綠色的？', 'Which one is green?', [['🍊', '橘子', 'Orange'], ['🥦', '花椰菜', 'Broccoli'], ['🍓', '草莓', 'Strawberry'], ['🍞', '麵包', 'Bread']], 1),
  k('colors', '晴天的天空是什麼顏色？', 'What color is the sky on a sunny day?', [['🔵', '藍色', 'Blue'], ['🟢', '綠色', 'Green'], ['🔴', '紅色', 'Red'], ['🟣', '紫色', 'Purple']], 0),
  k('colors', '消防車是什麼顏色？', 'What color is a fire truck?', [['🟢', '綠色', 'Green'], ['🔴', '紅色', 'Red'], ['🔵', '藍色', 'Blue']], 1, '🚒'),
  k('colors', '葡萄是什麼顏色？', 'What color are these grapes?', [['🟡', '黃色', 'Yellow'], ['🟢', '綠色', 'Green'], ['🟣', '紫色', 'Purple']], 2, '🍇'),
  k('colors', '哪一個是圓形？', 'Which one is a circle?', [['🔺', '三角形', 'Triangle'], ['🟦', '正方形', 'Square'], ['⚪', '圓形', 'Circle'], ['⭐', '星星', 'Star']], 2),
  k('colors', '哪一個是三角形？', 'Which one is a triangle?', [['🔺', '三角形', 'Triangle'], ['⚪', '圓形', 'Circle'], ['🟦', '正方形', 'Square']], 0),
  k('colors', '哪一個是星星？', 'Which one is a star?', [['❤️', '愛心', 'Heart'], ['⭐', '星星', 'Star'], ['⚪', '圓形', 'Circle']], 1),
  k('colors', '哪一個是愛心？', 'Which one is a heart?', [['🟦', '正方形', 'Square'], ['🔺', '三角形', 'Triangle'], ['❤️', '愛心', 'Heart']], 2),
  k('colors', '香蕉是什麼形狀？', 'What shape is a banana?', [['🌙', '彎彎的', 'Curvy'], ['⚪', '圓圓的', 'Round'], ['🟦', '方方的', 'Square']], 0, '🍌'),
  // 數一數
  k('count', '數一數，有幾顆蘋果？', 'Count them. How many apples?', [n(2), n(3), n(4)], 1, '🍎🍎🍎'),
  k('count', '數一數，有幾隻小鴨？', 'Count them. How many ducks?', [n(1), n(2), n(3)], 1, '🦆🦆'),
  k('count', '數一數，有幾顆星星？', 'Count them. How many stars?', [n(4), n(5), n(6)], 1, '⭐⭐⭐⭐⭐'),
  k('count', '數一數，有幾個氣球？', 'Count them. How many balloons?', [n(4), n(5), n(3)], 0, '🎈🎈🎈🎈'),
  k('count', '數一數，有幾隻小魚？', 'Count them. How many fish?', [n(1), n(2), n(3)], 0, '🐟'),
  k('count', '數一數，有幾朵花？', 'Count them. How many flowers?', [n(5), n(6), n(7)], 1, '🌷🌷🌷🌷🌷🌷'),
  k('count', '數一數，有幾台車車？', 'Count them. How many cars?', [n(2), n(3), n(4)], 1, '🚗🚗🚗'),
  k('count', '數一數，有幾顆草莓？', 'Count them. How many strawberries?', [n(3), n(4), n(5)], 2, '🍓🍓🍓🍓🍓'),
  k('count', '哪一邊比較多？', 'Which side has more?', [['🍪🍪', '', ''], ['🍪🍪🍪🍪', '', '']], 1),
  k('count', '哪一邊比較少？', 'Which side has fewer?', [['🐥🐥🐥', '', ''], ['🐥', '', '']], 1),
  // 找不一樣
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🐶'), e('🐶'), e('🐱'), e('🐶')], 2),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🍎'), e('🍎'), e('🍎'), e('🍌')], 3),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('⭐'), e('🌙'), e('⭐'), e('⭐')], 1),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🚗'), e('🚗'), e('🚗'), e('🚲')], 3),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🌸'), e('🌸'), e('🌸'), e('🍀')], 3),
  k('odd', '哪一個不一樣？', 'Which one is different?', [e('🔴'), e('🔵'), e('🔴'), e('🔴')], 1),
  k('odd', '哪一個不是動物？', 'Which one is NOT an animal?', [DOG, ['🚗', '車子', 'Car'], CAT, RABBIT], 1),
  k('odd', '哪一個不是水果？', 'Which one is NOT a fruit?', [['🍎', '蘋果', 'Apple'], ['🍌', '香蕉', 'Banana'], ['🧦', '襪子', 'Sock'], ['🍇', '葡萄', 'Grapes']], 2),
  k('odd', '哪一個不能吃？', 'Which one can’t you eat?', [['🍞', '麵包', 'Bread'], ['🧸', '熊熊', 'Teddy bear'], ['🍌', '香蕉', 'Banana'], ['🥕', '紅蘿蔔', 'Carrot']], 1),
  k('odd', '哪一個不會飛？', 'Which one can’t fly?', [BIRD, ['🦋', '蝴蝶', 'Butterfly'], ['✈️', '飛機', 'Airplane'], TURTLE], 3),
  // 生活好習慣
  k('life', '下雨天要帶什麼？', 'What do you take on a rainy day?', [['☂️', '雨傘', 'Umbrella'], ['🕶️', '太陽眼鏡', 'Sunglasses'], ['🏖️', '沙灘', 'Beach'], ['🎈', '氣球', 'Balloon']], 0),
  k('life', '睡覺前要做什麼？', 'What do you do before bed?', [['🍦', '吃冰淇淋', 'Eat ice cream'], ['🪥', '刷牙', 'Brush teeth'], ['⚽', '踢球', 'Play soccer']], 1),
  k('life', '吃飯前要先做什麼？', 'What do you do before eating?', [['🎮', '打電動', 'Play games'], ['🛝', '溜滑梯', 'Go down the slide'], ['🧼', '洗手', 'Wash hands']], 2),
  k('life', '過馬路要看什麼？', 'What do you look at to cross the street?', [['🚦', '紅綠燈', 'Traffic light'], ['🌙', '月亮', 'Moon'], ['🌈', '彩虹', 'Rainbow']], 0),
  k('life', '紅燈亮了要怎麼做？', 'What do you do at a red light?', [['🏃', '快跑', 'Run'], ['✋', '停下來', 'Stop'], ['💃', '跳舞', 'Dance']], 1, '🔴'),
  k('life', '天氣冷要穿什麼？', 'What do you wear when it’s cold?', [['🩳', '短褲', 'Shorts'], ['🧥', '外套', 'Coat'], ['🩴', '拖鞋', 'Flip-flops']], 1),
  k('life', '晚上天上有什麼？', 'What is in the sky at night?', [['☀️', '太陽', 'Sun'], ['🌙', '月亮', 'Moon'], ['🌈', '彩虹', 'Rainbow']], 1),
  k('life', '哪一個是交通工具？', 'Which one do you ride in?', [['🍎', '蘋果', 'Apple'], ['🌳', '大樹', 'Tree'], ['🚌', '公車', 'Bus'], CAT], 2),
  k('life', '生病了誰會幫我們看病？', 'Who helps us when we are sick?', [['🧑‍⚕️', '醫生', 'Doctor'], ['🧑‍🍳', '廚師', 'Chef'], ['🧑‍🌾', '農夫', 'Farmer']], 0),
  k('life', '哪一張是開心的臉？', 'Which face is happy?', [['😢', '難過', 'Sad'], ['😀', '開心', 'Happy'], ['😠', '生氣', 'Angry']], 1),
  k('life', '朋友幫了你，要說什麼？', 'A friend helped you. What do you say?', [['🙏', '謝謝', 'Thank you'], ['🙈', '不說話', 'Say nothing'], ['😝', '做鬼臉', 'Make a face']], 0),
  k('life', '玩具玩完要怎麼做？', 'What do you do after playing with toys?', [['🧺', '收好', 'Put them away'], ['🗑️', '丟掉', 'Throw them out'], ['🛏️', '放床上', 'Leave them on the bed']], 0),
  k('life', '哪一個是喝的？', 'Which one do you drink?', [['🥛', '牛奶', 'Milk'], ['🧱', '積木', 'Blocks'], ['👟', '鞋子', 'Shoe']], 0),
  // 交通工具
  k('vehicles', '哪一個在天上飛？', 'Which one flies in the sky?', [['✈️', '飛機', 'Airplane'], ['🚗', '汽車', 'Car'], ['🚢', '輪船', 'Ship'], ['🚲', '腳踏車', 'Bicycle']], 0),
  k('vehicles', '哪一個在水上走？', 'Which one goes on water?', [['🚢', '輪船', 'Ship'], ['🚌', '公車', 'Bus'], ['🚂', '火車', 'Train'], ['🛵', '機車', 'Scooter']], 0),
  k('vehicles', '哪一個走在鐵軌上？', 'Which one runs on tracks?', [['🚂', '火車', 'Train'], ['🚗', '汽車', 'Car'], ['✈️', '飛機', 'Airplane'], ['🚢', '輪船', 'Ship']], 0),
  k('vehicles', '有人生病了，要坐哪一台車去醫院？', 'Someone is sick. Which car goes to the hospital?', [['🚑', '救護車', 'Ambulance'], ['🚜', '拖拉機', 'Tractor'], ['🏎️', '賽車', 'Race car']], 0),
  k('vehicles', '失火了，哪一台車會來幫忙？', 'There’s a fire! Which truck comes to help?', [['🚒', '消防車', 'Fire truck'], ['🚌', '公車', 'Bus'], ['🚲', '腳踏車', 'Bicycle']], 0),
  k('vehicles', '哪一台車在農田工作？', 'Which one works on the farm?', [['🚜', '拖拉機', 'Tractor'], ['🚑', '救護車', 'Ambulance'], ['🏎️', '賽車', 'Race car']], 0),
  k('vehicles', '哪一個要用腳踩才會動？', 'Which one moves when you pedal?', [['🚲', '腳踏車', 'Bicycle'], ['🚗', '汽車', 'Car'], ['🚌', '公車', 'Bus'], ['✈️', '飛機', 'Airplane']], 0),
  k('vehicles', '哪一個可以飛到月亮？', 'Which one can fly to the moon?', [['🚀', '火箭', 'Rocket'], ['🚲', '腳踏車', 'Bicycle'], ['🚂', '火車', 'Train'], ['🚜', '拖拉機', 'Tractor']], 0),
  k('vehicles', '哪一個可以載很多人去上學？', 'Which one can take lots of kids to school?', [['🚌', '公車', 'Bus'], ['🚀', '火箭', 'Rocket'], ['🚁', '直升機', 'Helicopter']], 0),
  // 心情
  k('feelings', '哪一張是難過的臉？', 'Which face is sad?', [['😢', '難過', 'Sad'], ['😀', '開心', 'Happy'], ['😴', '想睡', 'Sleepy'], ['😮', '驚訝', 'Surprised']], 0),
  k('feelings', '哪一張是生氣的臉？', 'Which face is angry?', [['😠', '生氣', 'Angry'], ['😀', '開心', 'Happy'], ['😢', '難過', 'Sad']], 0),
  k('feelings', '哪一張是想睡覺的臉？', 'Which face is sleepy?', [['😴', '想睡', 'Sleepy'], ['😮', '驚訝', 'Surprised'], ['😠', '生氣', 'Angry']], 0),
  k('feelings', '哪一張是嚇一跳的臉？', 'Which face is surprised?', [['😮', '驚訝', 'Surprised'], ['😴', '想睡', 'Sleepy'], ['😀', '開心', 'Happy']], 0),
  k('feelings', '收到禮物，心情會怎麼樣？', 'You got a present! How do you feel?', [['😀', '開心', 'Happy'], ['😢', '難過', 'Sad'], ['😠', '生氣', 'Angry']], 0, '🎁'),
  k('feelings', '心愛的玩具壞掉了，可能會覺得？', 'Your favorite toy broke. How might you feel?', [['😢', '難過', 'Sad'], ['😀', '開心', 'Happy'], ['😴', '想睡', 'Sleepy']], 0, '🧸'),
  k('feelings', '朋友難過的時候，可以怎麼做？', 'A friend is sad. What can you do?', [['🤗', '抱抱他', 'Give a hug'], ['🙈', '不理他', 'Ignore them'], ['😝', '笑他', 'Laugh at them']], 0),
  k('feelings', '生氣的時候，可以先做什麼？', 'When you feel angry, what can you do first?', [['🌬️', '深呼吸', 'Take deep breaths'], ['🗯️', '大吼大叫', 'Shout and scream'], ['🙅', '不跟人說話', 'Refuse to talk to anyone']], 0),
  // 身體
  k('body', '用什麼看東西？', 'What do you see with?', [['👀', '眼睛', 'Eyes'], ['👂', '耳朵', 'Ears'], ['👃', '鼻子', 'Nose'], ['👄', '嘴巴', 'Mouth']], 0),
  k('body', '用什麼聽聲音？', 'What do you hear with?', [['👂', '耳朵', 'Ears'], ['👀', '眼睛', 'Eyes'], ['✋', '手', 'Hands'], ['👄', '嘴巴', 'Mouth']], 0),
  k('body', '用什麼聞花香？', 'What do you smell flowers with?', [['👃', '鼻子', 'Nose'], ['👂', '耳朵', 'Ears'], ['🦶', '腳', 'Feet']], 0, '🌸'),
  k('body', '用什麼吃東西？', 'What do you eat with?', [['👄', '嘴巴', 'Mouth'], ['👃', '鼻子', 'Nose'], ['👀', '眼睛', 'Eyes']], 0),
  k('body', '用什麼拍拍手？', 'What do you clap with?', [['✋', '手', 'Hands'], ['🦶', '腳', 'Feet'], ['👂', '耳朵', 'Ears']], 0),
  k('body', '用什麼走路？', 'What do you walk with?', [['🦶', '腳', 'Feet'], ['✋', '手', 'Hands'], ['👀', '眼睛', 'Eyes']], 0),
  k('body', '刷牙要用什麼？', 'What do you brush your teeth with?', [['🪥', '牙刷', 'Toothbrush'], ['🥄', '湯匙', 'Spoon'], ['🖍️', '蠟筆', 'Crayon']], 0, '🦷'),
  k('body', '洗澡要用什麼？', 'What do you use in the bath?', [['🧼', '肥皂', 'Soap'], ['🍫', '巧克力', 'Chocolate'], ['📚', '書', 'Books']], 0, '🛁'),
  // 天氣
  k('weather', '哪一個是下雨？', 'Which one is rain?', [['🌧️', '下雨', 'Rain'], ['☀️', '晴天', 'Sunny'], ['❄️', '下雪', 'Snow'], ['🌈', '彩虹', 'Rainbow']], 0),
  k('weather', '哪一個是下雪？', 'Which one is snow?', [['❄️', '下雪', 'Snow'], ['☀️', '晴天', 'Sunny'], ['🌧️', '下雨', 'Rain']], 0),
  k('weather', '太陽出來了，是什麼天氣？', 'The sun is out. What’s the weather?', [['☀️', '晴天', 'Sunny'], ['🌧️', '下雨', 'Rainy'], ['❄️', '下雪', 'Snowy']], 0),
  k('weather', '雨停了，天上可能出現什麼？', 'The rain stopped. What might you see in the sky?', [['🌈', '彩虹', 'Rainbow'], ['⛄', '雪人', 'Snowman'], ['🎄', '聖誕樹', 'Christmas tree']], 0),
  k('weather', '夏天好熱，吃什麼最涼？', 'It’s a hot summer day. What’s the coolest treat?', [['🍦', '冰淇淋', 'Ice cream'], ['🍲', '熱湯', 'Hot soup'], ['🍠', '烤地瓜', 'Baked sweet potato']], 0),
  k('weather', '下雪的時候可以做什麼？', 'What can you do in the snow?', [['⛄', '堆雪人', 'Build a snowman'], ['🏊', '游泳', 'Go swimming'], ['🏖️', '去海邊', 'Go to the beach']], 0),
  k('weather', '打雷的時候，要待在哪裡？', 'There’s thunder! Where should you stay?', [['🏠', '家裡', 'Inside'], ['🌳', '大樹下', 'Under a tree'], ['🏖️', '海邊', 'At the beach']], 0, '⚡'),
  k('weather', '起風了，什麼會飛起來？', 'It’s windy. What flies up high?', [['🪁', '風箏', 'Kite'], ['🪨', '石頭', 'Rock'], ['🏠', '房子', 'House']], 0),
  // 接下來是什麼
  k('pattern', '下一個是什麼？', 'What comes next?', [e('🔵'), e('🔴'), e('🟢')], 0, '🔴🔵🔴🔵🔴❓'),
  k('pattern', '下一個是什麼？', 'What comes next?', [e('🐱'), e('🐶'), e('🐰')], 0, '🐶🐱🐶🐱🐶❓'),
  k('pattern', '下一個是什麼？', 'What comes next?', [e('🌙'), e('⭐'), e('☀️')], 0, '⭐⭐🌙⭐⭐🌙⭐⭐❓'),
  k('pattern', '下一個是什麼？', 'What comes next?', [e('🍎'), e('🍌'), e('🍇')], 0, '🍎🍌🍎🍌❓'),
  k('pattern', '下一個是什麼？', 'What comes next?', [e('🟡'), e('🟢'), e('🔵')], 0, '🟡🟡🟢🟡🟡🟢🟡❓'),
  k('pattern', '下一個是什麼？', 'What comes next?', [e('☀️'), e('🌙'), e('⭐')], 0, '☀️🌙☀️🌙❓'),
  k('pattern', '下一個是什麼？', 'What comes next?', [e('🟦'), e('🟥'), e('🟨')], 0, '🟥🟥🟦🟥🟥🟦🟥🟥❓'),
  k('pattern', '下一個數字是什麼？', 'Which number comes next?', [n(4), n(5), n(2)], 0, '1️⃣2️⃣3️⃣❓'),
  // 配一配
  k('pairs', '蜜蜂會做什麼？', 'What do bees make?', [['🍯', '蜂蜜', 'Honey'], ['🥛', '牛奶', 'Milk'], ['🥚', '蛋', 'Eggs']], 0, '🐝'),
  k('pairs', '母雞會生什麼？', 'What does a hen lay?', [['🥚', '蛋', 'Eggs'], ['🍯', '蜂蜜', 'Honey'], ['🧀', '起司', 'Cheese']], 0, '🐔'),
  k('pairs', '乳牛給我們什麼？', 'What do cows give us?', [['🥛', '牛奶', 'Milk'], ['🍯', '蜂蜜', 'Honey'], ['🥚', '蛋', 'Eggs']], 0, '🐮'),
  k('pairs', '小兔子愛吃什麼？', 'What do rabbits love to eat?', [['🥕', '紅蘿蔔', 'Carrots'], ['🦴', '骨頭', 'Bones'], ['🐟', '魚', 'Fish']], 0, '🐰'),
  k('pairs', '小狗愛啃什麼？', 'What do dogs love to chew?', [['🦴', '骨頭', 'Bones'], ['🥕', '紅蘿蔔', 'Carrots'], ['🍯', '蜂蜜', 'Honey']], 0, '🐶'),
  k('pairs', '襪子要跟什麼一起穿？', 'What do you wear with socks?', [['👟', '鞋子', 'Shoes'], ['🎩', '帽子', 'Hat'], ['🧤', '手套', 'Gloves']], 0, '🧦'),
  k('pairs', '鉛筆要寫在哪裡？', 'Where do you write with a pencil?', [['📒', '筆記本', 'Notebook'], ['🍳', '平底鍋', 'Frying pan'], ['🧦', '襪子', 'Sock']], 0, '✏️'),
  k('pairs', '小雞長大會變成什麼？', 'What does a chick grow up to be?', [['🐔', '雞', 'Chicken'], ['🐶', '小狗', 'Dog'], ['🐟', '魚', 'Fish']], 0, '🐣'),
  k('pairs', '鑰匙是用來開什麼的？', 'What does a key open?', [['🔒', '鎖', 'Lock'], ['🍎', '蘋果', 'Apple'], ['☂️', '雨傘', 'Umbrella']], 0, '🔑'),
  k('pairs', '毛毛蟲長大會變成什麼？', 'What does a caterpillar become?', [['🦋', '蝴蝶', 'Butterfly'], ['🐦', '小鳥', 'Bird'], ['🐸', '青蛙', 'Frog']], 0, '🐛'),
  // 誰的工作
  k('jobs', '誰會幫忙滅火？', 'Who puts out fires?', [['🧑‍🚒', '消防員', 'Firefighter'], ['🧑‍🍳', '廚師', 'Chef'], ['🧑‍🏫', '老師', 'Teacher']], 0),
  k('jobs', '誰會煮好吃的菜？', 'Who cooks yummy food?', [['🧑‍🍳', '廚師', 'Chef'], ['🧑‍🚒', '消防員', 'Firefighter'], ['🧑‍✈️', '機長', 'Pilot']], 0),
  k('jobs', '誰在學校教小朋友？', 'Who teaches kids at school?', [['🧑‍🏫', '老師', 'Teacher'], ['🧑‍🌾', '農夫', 'Farmer'], ['🧑‍🔧', '修車師傅', 'Mechanic']], 0),
  k('jobs', '誰會種菜、種稻米？', 'Who grows vegetables and rice?', [['🧑‍🌾', '農夫', 'Farmer'], ['🧑‍🎤', '歌手', 'Singer'], ['🧑‍✈️', '機長', 'Pilot']], 0),
  k('jobs', '誰會開飛機？', 'Who flies the airplane?', [['🧑‍✈️', '機長', 'Pilot'], ['🧑‍🍳', '廚師', 'Chef'], ['🧑‍🏫', '老師', 'Teacher']], 0),
  k('jobs', '牙齒痛，要找誰幫忙？', 'Your tooth hurts. Who helps?', [['🧑‍⚕️', '牙醫', 'Dentist'], ['🧑‍🌾', '農夫', 'Farmer'], ['🧑‍🎨', '畫家', 'Painter']], 0, '🦷'),
  k('jobs', '誰會畫很美的圖？', 'Who paints beautiful pictures?', [['🧑‍🎨', '畫家', 'Painter'], ['🧑‍🚒', '消防員', 'Firefighter'], ['🧑‍🔧', '修車師傅', 'Mechanic']], 0),
  k('jobs', '誰會在台上唱歌？', 'Who sings on stage?', [['🧑‍🎤', '歌手', 'Singer'], ['🧑‍🌾', '農夫', 'Farmer'], ['🧑‍⚕️', '醫生', 'Doctor']], 0),
  k('jobs', '車子壞了，要找誰？', 'The car broke down. Who can fix it?', [['🧑‍🔧', '修車師傅', 'Mechanic'], ['🧑‍🎨', '畫家', 'Painter'], ['🧑‍🍳', '廚師', 'Chef']], 0, '🚗'),
];


const PRAISE: Text[] = [
  tt('答對的小朋友拿到一顆星星 ⭐ 答錯沒關係，一起大聲說一次答案！', 'Right answers get a star ⭐ Wrong is okay. Say the answer out loud together!'),
  tt('好棒！給自己拍拍手 👏', 'Great job! Give yourself a clap 👏'),
  tt('大家都好認真，繼續加油 💪', 'Everyone is trying so hard. Keep going 💪'),
];

export type KidsMode = 'normal' | 'listen' | 'say' | 'both';
const MODES: KidsMode[] = ['normal', 'listen', 'say', 'both'];

interface KidsData {
  qs: KidsQ[];
  mode: KidsMode;
}

const listenOn = (m: KidsMode) => m === 'listen' || m === 'both';
const sayOn = (m: KidsMode) => m === 'say' || m === 'both';

/** 選項的圖（第一行）。 */
const picOf = (l: Label): string => (typeof l === 'string' ? l : l.zh).split('\n')[0];
/** 選項的名稱（第二行）；純圖片的選項沒有名稱。 */
function wordOf(l: Label): Text | null {
  if (typeof l === 'string') {
    const w = l.split('\n')[1];
    return w ? { zh: w, en: w } : null;
  }
  const zh = l.zh.split('\n')[1];
  const en = l.en.split('\n')[1];
  return zh && en ? { zh, en } : null;
}

const DISCLAIMER = tt(
  '這是在家陪伴練習的小遊戲，不能取代早期療育、語言治療師或醫師的評估與建議。',
  'This is a home practice game. It does not replace assessment or advice from early-intervention specialists, speech therapists or doctors.',
);

export const kidsPics = staged<KidsData>({
  id: 'kidsPics',
  name: tt('小小看圖王', 'Little Picture Quiz'),
  desc: tt('給還不識字的小朋友：每個答案都是大圖，會自動念題目。12 種題目類型，還有「聽指令」和「說說看」練習模式。答對拿星星，答錯不扣分。', 'For kids who can’t read yet: big picture answers and questions read aloud. 12 question types, plus "listen" and "say it" practice modes. Right answers earn stars; no penalties.'),
  minPlayers: 1,
  maxPlayers: 30,
  bots: true,
  setup(_p, ctx, o) {
    const cat = typeof o.category === 'string' && (KIDS_CATS as string[]).includes(o.category) ? (o.category as KidsCat) : null;
    const mode: KidsMode = typeof o.mode === 'string' && (MODES as string[]).includes(o.mode) ? (o.mode as KidsMode) : 'normal';
    const pool = cat ? KIDS_QUESTIONS.filter((q) => q.cat === cat) : KIDS_QUESTIONS;
    const v = o.rounds;
    const count = typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), 3), 15) : 10;
    // 選項順序每場打亂，答案位置不會固定。
    const qs = shuffle(pool, ctx.rng)
      .slice(0, count)
      .map((q) => {
        const order = shuffle(q.options.map((_, i) => i), ctx.rng);
        return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
      });
    const steps: Step[] = qs.flatMap((q, i) => {
      const out: Step[] = [{ kind: 'q', reveal: true, i }];
      if (sayOn(mode) && wordOf(q.options[q.answer])) out.push({ kind: 'say', reveal: false, i });
      return out;
    });
    return { steps, data: { qs, mode } };
  },
  accept(s, st, _p, v) {
    if (st.kind === 'say') return v === 0 || v === 1 ? v : undefined;
    return isIndex(v, s.data.qs[st.i].options.length) ? v : undefined;
  },
  onClose(s, st) {
    let scores = s.scores;
    const want = st.kind === 'say' ? 0 : s.data.qs[st.i].answer;
    for (const [pid, g] of Object.entries(s.inputs[s.step])) if (g === want) scores = addScore(scores, pid, 1);
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const q = s.data.qs[st.i];
    const mine = pid ? s.inputs[s.step][pid] ?? null : null;
    const word = wordOf(q.options[q.answer]);
    if (st.kind === 'say') {
      return {
        title: tt('跟著說一次 🗣️', 'Say it out loud 🗣️'),
        prompt: word,
        context: [
          { t: 'note', text: picOf(q.options[q.answer]) },
          { t: 'speak', text: word ? tt(`跟我說：${word.zh}`, `Say: ${word.en}`) : q.q },
          { t: 'note', text: tt('大人聽到孩子說出來（說得不完全也沒關係），就按「說出來了」。', 'When the child says it (close is fine), the grown-up taps "Said it".') },
        ],
        wait: tt('等大家說完…', 'Waiting for everyone…'),
        input: { kind: 'choice', options: [tt('👍\n說出來了', '👍\nSaid it'), tt('🙂\n下次再試', '🙂\nNext time')], mine },
      };
    }
    if (listenOn(s.data.mode)) {
      // 聽指令：題目不顯示文字，只用語音念；選項只留圖片，要聽懂才點得對。
      const say: Label = word ? tt(`請點「${word.zh}」`, `Tap the ${word.en.toLowerCase()}`) : q.q;
      return {
        title: tt('👂 仔細聽，點出你聽到的', '👂 Listen, then tap what you hear'),
        prompt: null,
        context: [...(q.pic ? [{ t: 'note' as const, text: q.pic }] : []), { t: 'speak', text: say }],
        wait: tt('等大家選好…', 'Waiting for everyone…'),
        input: { kind: 'choice', options: q.options.map(picOf), mine },
      };
    }
    return {
      prompt: q.q,
      context: q.pic ? [{ t: 'note', text: q.pic }] : [],
      wait: tt('等大家選好…', 'Waiting for everyone…'),
      input: { kind: 'choice', options: q.options, mine },
    };
  },
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    const got = s.inputs[s.step];
    const right = pid !== null && got[pid] === q.answer;
    return [
      ...(listenOn(s.data.mode) ? [{ t: 'note' as const, text: q.q }] : []),
      { t: 'answer', label: tt('答案是', 'The answer is'), value: q.options[q.answer] },
      ...(pid !== null && got[pid] !== undefined ? [{ t: 'note' as const, text: right ? tt('你答對了！拿到一顆星星 ⭐', 'You got it! Here’s a star ⭐') : tt('沒關係，下一題再試試看 😊', 'That’s okay. Try the next one 😊') }] : []),
      { t: 'note', text: PRAISE[st.i % PRAISE.length] },
    ];
  },
  viewSummary: (s, pid) => [
    scoreBlock(s, pid),
    { t: 'note', text: sayOn(s.data.mode) ? tt('答對一題、說出來一次，都拿一顆星星 ⭐ 每個人都很棒！', 'A star ⭐ for every right answer and every word said out loud. Everyone did great!') : tt('每答對一題拿一顆星星 ⭐ 每個人都很棒！', 'One star ⭐ for every right answer. Everyone did great!') },
    ...(s.data.mode !== 'normal' ? [{ t: 'note' as const, text: DISCLAIMER }] : []),
  ],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.qs.length }),
  bot(s, st, _b, ctx) {
    if (st.kind === 'say') return 0;
    const q = s.data.qs[st.i];
    return ctx.rng() < 0.6 ? q.answer : Math.floor(ctx.rng() * q.options.length);
  },
});
