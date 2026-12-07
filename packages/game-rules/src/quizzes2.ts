// 知識問答系列（第四波）：聖經經文填空、古典音樂、故宮國寶、邏輯推理。
// 經文用公共領域的和合本（中文）與 KJV／WEB（英文）；音樂與文物題都是可查證的公開常識。
import type { Text } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { Q, quizGame, type QuizQ } from './quizzes.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export const VERSE_QS: QuizQ[] = [
  Q(tt('「神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得___。」', '“…whosoever believeth in him should not perish, but have everlasting ___.”'), [tt('永生', 'life'), tt('平安', 'peace'), tt('喜樂', 'joy'), tt('智慧', 'wisdom')], 0, tt('約翰福音 3:16', 'John 3:16')),
  Q(tt('「耶和華是我的牧者，我必不致___。」', '“The LORD is my shepherd; I shall not ___.”'), [tt('缺乏', 'want'), tt('跌倒', 'fall'), tt('憂愁', 'grieve'), tt('害怕', 'fear')], 0, tt('詩篇 23:1', 'Psalm 23:1')),
  Q(tt('「我靠著那加給我力量的，凡事都___。」', '“I can ___ all things through Christ which strengtheneth me.”'), [tt('能做', 'do'), tt('明白', 'know'), tt('看見', 'see'), tt('得著', 'have')], 0, tt('腓立比書 4:13', 'Philippians 4:13')),
  Q(tt('「愛是恆久忍耐，又有___。」', '“Love is patient and is ___.”'), [tt('恩慈', 'kind'), tt('智慧', 'wise'), tt('能力', 'strong'), tt('喜樂', 'glad')], 0, tt('哥林多前書 13:4', '1 Corinthians 13:4')),
  Q(tt('「你要專心仰賴耶和華，不可倚靠自己的___。」', '“Trust in the LORD with all thine heart; and lean not unto thine own ___.”'), [tt('聰明', 'understanding'), tt('力量', 'strength'), tt('財富', 'riches'), tt('朋友', 'friends')], 0, tt('箴言 3:5', 'Proverbs 3:5')),
  Q(tt('「凡勞苦擔重擔的人可以到我這裡來，我就使你們得___。」', '“Come unto me, all ye that labour and are heavy laden, and I will give you ___.”'), [tt('安息', 'rest'), tt('富足', 'riches'), tt('榮耀', 'glory'), tt('食物', 'bread')], 0, tt('馬太福音 11:28', 'Matthew 11:28')),
  Q(tt('「你的話是我腳前的燈，是我路上的___。」', '“Thy word is a lamp unto my feet, and a ___ unto my path.”'), [tt('光', 'light'), tt('杖', 'staff'), tt('糧', 'bread'), tt('盾', 'shield')], 0, tt('詩篇 119:105', 'Psalm 119:105')),
  Q(tt('「但那等候耶和華的必重新得力。他們必如___展翅上騰。」', '“They that wait upon the LORD shall renew their strength; they shall mount up with wings as ___.”'), [tt('鷹', 'eagles'), tt('鴿子', 'doves'), tt('麻雀', 'sparrows'), tt('燕子', 'swallows')], 0, tt('以賽亞書 40:31', 'Isaiah 40:31')),
  Q(tt('「我就是道路、真理、___；若不藉著我，沒有人能到父那裡去。」', '“I am the way, the truth, and the ___: no man cometh unto the Father, but by me.”'), [tt('生命', 'life'), tt('光', 'light'), tt('愛', 'love'), tt('平安', 'peace')], 0, tt('約翰福音 14:6', 'John 14:6')),
  Q(tt('「我們曉得萬事都互相效力，叫愛神的人得___。」', '“We know that all things work together for ___ to them that love God.”'), [tt('益處', 'good'), tt('財富', 'wealth'), tt('名聲', 'fame'), tt('安慰', 'comfort')], 0, tt('羅馬書 8:28', 'Romans 8:28')),
  Q(tt('「神是我們的避難所，是我們的___，是我們在患難中隨時的幫助。」', '“God is our refuge and ___, a very present help in trouble.”'), [tt('力量', 'strength'), tt('朋友', 'friend'), tt('房屋', 'house'), tt('老師', 'teacher')], 0, tt('詩篇 46:1', 'Psalm 46:1')),
  Q(tt('「你們是世上的___。城造在山上是不能隱藏的。」', '“Ye are the ___ of the world. A city that is set on an hill cannot be hid.”'), [tt('光', 'light'), tt('鹽', 'salt'), tt('糧', 'bread'), tt('燈臺', 'lampstand')], 0, tt('馬太福音 5:14（「世上的鹽」是前一節 5:13）', 'Matthew 5:14 (“salt of the earth” is verse 13)')),
  Q(tt('「聖靈所結的果子，就是仁愛、喜樂、___、忍耐、恩慈、良善、信實、溫柔、節制。」', '“The fruit of the Spirit is love, joy, ___, longsuffering, gentleness, goodness, faith…”'), [tt('和平', 'peace'), tt('智慧', 'wisdom'), tt('勇敢', 'courage'), tt('富足', 'plenty')], 0, tt('加拉太書 5:22–23', 'Galatians 5:22–23')),
  Q(tt('「要常常___，不住地禱告，凡事謝恩。」', '“___ evermore. Pray without ceasing. In every thing give thanks.”'), [tt('喜樂', 'Rejoice'), tt('讀經', 'Read'), tt('工作', 'Work'), tt('安靜', 'Rest')], 0, tt('帖撒羅尼迦前書 5:16–18', '1 Thessalonians 5:16–18')),
  Q(tt('「起初，神創造___。」', '“In the beginning God created ___.”'), [tt('天地', 'the heaven and the earth'), tt('人類', 'mankind'), tt('光', 'light'), tt('海洋', 'the sea')], 0, tt('創世記 1:1', 'Genesis 1:1')),
  Q(tt('「這是耶和華所定的日子，我們在其中要高興___。」', '“This is the day which the LORD hath made; we will rejoice and be ___ in it.”'), [tt('歡喜', 'glad'), tt('安息', 'still'), tt('禁食', 'fasting'), tt('工作', 'busy')], 0, tt('詩篇 118:24', 'Psalm 118:24')),
  Q(tt('「你當剛強壯膽！不要懼怕，也不要___，因為你無論往哪裡去，耶和華你的神必與你同在。」', '“Be strong and of a good courage; be not afraid, neither be thou ___.”'), [tt('驚惶', 'dismayed'), tt('哭泣', 'weeping'), tt('離開', 'gone'), tt('沉默', 'silent')], 0, tt('約書亞記 1:9', 'Joshua 1:9')),
  Q(tt('「你們要先求他的國和他的___，這些東西都要加給你們了。」', '“Seek ye first the kingdom of God, and his ___; and all these things shall be added unto you.”'), [tt('義', 'righteousness'), tt('財寶', 'treasure'), tt('名聲', 'name'), tt('土地', 'land')], 0, tt('馬太福音 6:33', 'Matthew 6:33')),
  Q(tt('「只要你行公義，好___，存謙卑的心，與你的神同行。」', '“…to do justly, and to love ___, and to walk humbly with thy God.”'), [tt('憐憫', 'mercy'), tt('讀書', 'learning'), tt('工作', 'work'), tt('賺錢', 'money')], 0, tt('彌迦書 6:8', 'Micah 6:8')),
  Q(tt('「沒有愛心的，就不認識神，因為神就是___。」', '“He that loveth not knoweth not God; for God is ___.”'), [tt('愛', 'love'), tt('光', 'light'), tt('靈', 'spirit'), tt('道', 'the Word')], 0, tt('約翰一書 4:8', '1 John 4:8')),
];

export const CLASSICAL_QS: QuizQ[] = [
  Q(tt('第五號交響曲《命運》的作曲家是？', 'Who wrote Symphony No. 5, “Fate”?'), [tt('貝多芬', 'Beethoven'), tt('莫札特', 'Mozart'), tt('巴哈', 'Bach'), tt('蕭邦', 'Chopin')], 0, tt('開頭「登登登登——」四個音最有名。', 'Famous for its four-note opening.')),
  Q(tt('被稱為「音樂之父」的巴洛克作曲家是？', 'Which Baroque composer is called “the father of music”?'), [tt('巴哈', 'Bach'), tt('韓德爾', 'Handel'), tt('韋瓦第', 'Vivaldi'), tt('海頓', 'Haydn')], 0),
  Q(tt('小提琴協奏曲《四季》的作曲家是？', 'Who composed the violin concertos “The Four Seasons”?'), [tt('韋瓦第', 'Vivaldi'), tt('莫札特', 'Mozart'), tt('柴可夫斯基', 'Tchaikovsky'), tt('德布西', 'Debussy')], 0),
  Q(tt('芭蕾舞劇《天鵝湖》的作曲家是？', 'Who composed the ballet “Swan Lake”?'), [tt('柴可夫斯基', 'Tchaikovsky'), tt('史特拉汶斯基', 'Stravinsky'), tt('普羅高菲夫', 'Prokofiev'), tt('拉威爾', 'Ravel')], 0),
  Q(tt('莫札特出生在哪個城市？', 'Where was Mozart born?'), [tt('薩爾斯堡', 'Salzburg'), tt('維也納', 'Vienna'), tt('柏林', 'Berlin'), tt('巴黎', 'Paris')], 0, tt('今天在奧地利。', 'Today in Austria.')),
  Q(tt('貝多芬後半生遇到什麼困難，仍繼續作曲？', 'What did Beethoven struggle with later in life, yet kept composing?'), [tt('聽力逐漸喪失', 'Losing his hearing'), tt('失明', 'Blindness'), tt('不能走路', 'Being unable to walk'), tt('失去記憶', 'Memory loss')], 0, tt('第九號交響曲完成時，他幾乎已經聽不見。', 'He was nearly deaf when he finished the Ninth.')),
  Q(tt('蕭邦主要為哪一種樂器作曲？', 'Chopin wrote mainly for which instrument?'), [tt('鋼琴', 'Piano'), tt('小提琴', 'Violin'), tt('大提琴', 'Cello'), tt('長笛', 'Flute')], 0, tt('被稱為「鋼琴詩人」。', 'Called “the poet of the piano”.')),
  Q(tt('神劇《彌賽亞》（含〈哈利路亞〉大合唱）的作曲家是？', 'Who composed the oratorio “Messiah” with its “Hallelujah” chorus?'), [tt('韓德爾', 'Handel'), tt('巴哈', 'Bach'), tt('海頓', 'Haydn'), tt('孟德爾頌', 'Mendelssohn')], 0),
  Q(tt('坐在指揮左手邊、帶領整個樂團的小提琴手叫做？', 'The violinist beside the conductor who leads the orchestra is the…?'), [tt('樂團首席', 'Concertmaster'), tt('副指揮', 'Assistant conductor'), tt('獨奏家', 'Soloist'), tt('團長', 'Manager')], 0),
  Q(tt('樂團調音時，通常由哪個樂器先吹出 A 音？', 'Which instrument usually gives the tuning A?'), [tt('雙簧管', 'Oboe'), tt('長號', 'Trombone'), tt('長笛', 'Flute'), tt('小號', 'Trumpet')], 0, tt('雙簧管的音色清楚穩定，大家照著它調音。', 'Its clear, steady tone is easy to tune to.')),
  Q(tt('〈快樂頌〉出自哪一首交響曲？', '“Ode to Joy” comes from which symphony?'), [tt('貝多芬第九號', 'Beethoven’s Ninth'), tt('莫札特第四十號', 'Mozart’s 40th'), tt('德弗札克《新世界》', 'Dvořák’s “New World”'), tt('海頓《驚愕》', 'Haydn’s “Surprise”')], 0),
  Q(tt('被稱為「歌曲之王」、寫了六百多首藝術歌曲的是？', 'Who is called “the king of song”, with over 600 art songs?'), [tt('舒伯特', 'Schubert'), tt('舒曼', 'Schumann'), tt('華格納', 'Wagner'), tt('威爾第', 'Verdi')], 0),
  Q(tt('《弦樂小夜曲》（Eine kleine Nachtmusik）的作曲家是？', 'Who wrote “Eine kleine Nachtmusik”?'), [tt('莫札特', 'Mozart'), tt('貝多芬', 'Beethoven'), tt('海頓', 'Haydn'), tt('巴哈', 'Bach')], 0),
  Q(tt('芭蕾舞劇《胡桃鉗》的故事發生在哪個節日？', 'The ballet “The Nutcracker” takes place at which holiday?'), [tt('聖誕節', 'Christmas'), tt('復活節', 'Easter'), tt('萬聖節', 'Halloween'), tt('新年', 'New Year')], 0, tt('作曲家也是柴可夫斯基。', 'Also by Tchaikovsky.')),
  Q(tt('圓舞曲《藍色多瑙河》的作曲家是？', 'Who composed the waltz “The Blue Danube”?'), [tt('小約翰．史特勞斯', 'Johann Strauss II'), tt('理查．史特勞斯', 'Richard Strauss'), tt('舒伯特', 'Schubert'), tt('李斯特', 'Liszt')], 0, tt('他被稱為「圓舞曲之王」。', 'Known as “the Waltz King”.')),
  Q(tt('鋼琴出現前，用「撥弦」發聲的鍵盤樂器是？', 'Before the piano, which keyboard instrument plucked its strings?'), [tt('大鍵琴', 'Harpsichord'), tt('管風琴', 'Pipe organ'), tt('手風琴', 'Accordion'), tt('豎琴', 'Harp')], 0),
  Q(tt('古典時期的交響曲，通常有幾個樂章？', 'A Classical-era symphony usually has how many movements?'), [tt('四個', 'Four'), tt('一個', 'One'), tt('兩個', 'Two'), tt('十個', 'Ten')], 0),
  Q(tt('比才的《卡門》是哪一種作品？', 'What kind of work is Bizet’s “Carmen”?'), [tt('歌劇', 'An opera'), tt('交響曲', 'A symphony'), tt('芭蕾舞劇', 'A ballet'), tt('鋼琴曲', 'A piano piece')], 0),
  Q(tt('被稱為「交響曲之父」的是？', 'Who is called “the father of the symphony”?'), [tt('海頓', 'Haydn'), tt('貝多芬', 'Beethoven'), tt('莫札特', 'Mozart'), tt('巴哈', 'Bach')], 0, tt('他寫了一百多首交響曲。', 'He wrote over 100 symphonies.')),
  Q(tt('弦樂四重奏是由哪些樂器組成？', 'Which instruments make up a string quartet?'), [tt('兩把小提琴、中提琴、大提琴', 'Two violins, viola, cello'), tt('四把小提琴', 'Four violins'), tt('鋼琴加三把小提琴', 'Piano and three violins'), tt('小提琴、長笛、單簧管、大提琴', 'Violin, flute, clarinet, cello')], 0),
];

export const TREASURE_QS: QuizQ[] = [
  Q(tt('「翠玉白菜」上面停著哪兩種昆蟲？', 'Which two insects sit on the Jadeite Cabbage?'), [tt('螽斯和蝗蟲', 'A katydid and a locust'), tt('蝴蝶和蜜蜂', 'A butterfly and a bee'), tt('螞蟻和蟋蟀', 'An ant and a cricket'), tt('蜻蜓和蟬', 'A dragonfly and a cicada')], 0, tt('象徵多子多孫。', 'A wish for many children.')),
  Q(tt('「翠玉白菜」是用什麼材料雕成的？', 'What is the Jadeite Cabbage carved from?'), [tt('翠玉（硬玉）', 'Jadeite'), tt('陶瓷', 'Porcelain'), tt('木頭', 'Wood'), tt('象牙', 'Ivory')], 0, tt('工匠巧妙利用玉石本身綠白兩色。', 'The carver used the stone’s natural green and white.')),
  Q(tt('「肉形石」看起來最像哪一道菜？', 'The Meat-shaped Stone looks most like which dish?'), [tt('東坡肉', 'Dongpo pork'), tt('滷蛋', 'A braised egg'), tt('烤鴨', 'Roast duck'), tt('紅燒魚', 'Braised fish')], 0, tt('利用天然石頭的層次，再加工染色。', 'Natural stone layers, carved and stained.')),
  Q(tt('「毛公鼎」最珍貴的地方是？', 'What makes the Mao Gong Ding so precious?'), [tt('鼎內刻有約五百字的銘文', 'An inscription of about 500 characters inside'), tt('用黃金打造', 'It is made of gold'), tt('是世界上最大的鼎', 'It is the largest ding in the world'), tt('敲了會唱歌', 'It sings when struck')], 0, tt('是目前已知銘文最長的青銅器之一。', 'One of the longest known bronze inscriptions.')),
  Q(tt('「毛公鼎」是哪一個時代的青銅器？', 'The Mao Gong Ding is a bronze from which era?'), [tt('西周', 'Western Zhou'), tt('唐朝', 'Tang'), tt('明朝', 'Ming'), tt('清朝', 'Qing')], 0),
  Q(tt('汝窯青瓷最有名的顏色是？', 'Ru ware is famous for which colour?'), [tt('天青色', 'Sky blue-green'), tt('大紅色', 'Bright red'), tt('純黑色', 'Pure black'), tt('金黃色', 'Golden yellow')], 0, tt('相傳是「雨過天青雲破處」的顏色。', 'Said to be the colour of the sky after rain.')),
  Q(tt('汝窯是哪一個朝代的名窯？', 'Ru ware comes from which dynasty?'), [tt('北宋', 'Northern Song'), tt('漢朝', 'Han'), tt('元朝', 'Yuan'), tt('清朝', 'Qing')], 0, tt('流傳至今的數量非常稀少。', 'Very few pieces survive today.')),
  Q(tt('《快雪時晴帖》相傳是哪位書法家的作品？', '“Clearing After Snowfall” is traditionally credited to which calligrapher?'), [tt('王羲之', 'Wang Xizhi'), tt('顏真卿', 'Yan Zhenqing'), tt('蘇軾', 'Su Shi'), tt('米芾', 'Mi Fu')], 0, tt('一般認為現存的是唐代摹本。', 'The surviving copy is thought to be a Tang tracing.')),
  Q(tt('宋徽宗自創的書法字體叫做？', 'Emperor Huizong of Song created which script style?'), [tt('瘦金體', 'Slender Gold'), tt('顏體', 'Yan style'), tt('柳體', 'Liu style'), tt('館閣體', 'Court style')], 0, tt('筆畫細瘦卻很有力。', 'Thin strokes, yet strong.')),
  Q(tt('山水畫《谿山行旅圖》的作者是？', 'Who painted “Travellers among Mountains and Streams”?'), [tt('范寬', 'Fan Kuan'), tt('郭熙', 'Guo Xi'), tt('李唐', 'Li Tang'), tt('張擇端', 'Zhang Zeduan')], 0, tt('北宋畫家，巨大的山壁氣勢驚人。', 'Northern Song; famous for its towering cliff.')),
  Q(tt('《早春圖》的作者是？', 'Who painted “Early Spring”?'), [tt('郭熙', 'Guo Xi'), tt('范寬', 'Fan Kuan'), tt('馬遠', 'Ma Yuan'), tt('夏圭', 'Xia Gui')], 0),
  Q(tt('「雕橄欖核舟」是刻在什麼上面？', 'The famous tiny boat carving is made from what?'), [tt('一顆橄欖核', 'An olive pit'), tt('核桃殼', 'A walnut shell'), tt('一粒米', 'A grain of rice'), tt('象牙', 'Ivory')], 0, tt('清代陳祖章刻出蘇東坡遊赤壁，小窗還能開關。', 'Qing carver Chen Zuzhang; its tiny windows open and close.')),
  Q(tt('「象牙套球」最神奇的地方是？', 'What is amazing about the concentric ivory balls?'), [tt('一層層的球都能各自轉動', 'Each nested layer turns on its own'), tt('會發光', 'They glow'), tt('可以裝水', 'They hold water'), tt('會發出音樂', 'They play music')], 0, tt('全部從同一塊象牙裡一層層雕出來。', 'All carved layer by layer from one piece.')),
  Q(tt('《富春山居圖》的作者是？', 'Who painted “Dwelling in the Fuchun Mountains”?'), [tt('黃公望', 'Huang Gongwang'), tt('倪瓚', 'Ni Zan'), tt('王蒙', 'Wang Meng'), tt('吳鎮', 'Wu Zhen')], 0, tt('畫曾被燒成兩段：前段在浙江省博物館，後段在台北故宮。', 'Burned into two parts: one in Zhejiang, one in Taipei.')),
  Q(tt('台北的國立故宮博物院在哪一區？', 'Which district of Taipei is the National Palace Museum in?'), [tt('士林區', 'Shilin'), tt('信義區', 'Xinyi'), tt('大安區', 'Da’an'), tt('中正區', 'Zhongzheng')], 0),
  Q(tt('「散氏盤」是哪一類文物？', 'What kind of object is the San Family Basin?'), [tt('西周青銅器', 'A Western Zhou bronze'), tt('宋代瓷器', 'A Song porcelain'), tt('清代玉器', 'A Qing jade'), tt('明代書畫', 'A Ming painting')], 0, tt('銘文記錄了一份土地協議。', 'Its inscription records a land agreement.')),
  Q(tt('故宮南部院區在哪裡？', 'Where is the Southern Branch of the National Palace Museum?'), [tt('嘉義縣', 'Chiayi County'), tt('台南市', 'Tainan'), tt('高雄市', 'Kaohsiung'), tt('屏東縣', 'Pingtung')], 0),
  Q(tt('相傳「翠玉白菜」原本是誰的嫁妝？', 'Legend says the Jadeite Cabbage was whose dowry?'), [tt('光緒皇帝的瑾妃', 'Consort Jin of the Guangxu Emperor'), tt('慈禧太后', 'Empress Dowager Cixi'), tt('楊貴妃', 'Yang Guifei'), tt('武則天', 'Wu Zetian')], 0, tt('原本陳列在紫禁城永和宮。', 'It was displayed in the Forbidden City’s Yonghe Palace.')),
];

const LOGIC_FIXED: QuizQ[] = [
  Q(tt('小明比小華高，小華比小美高。誰最矮？', 'Ming is taller than Hua, and Hua is taller than Mei. Who is shortest?'), [tt('小美', 'Mei'), tt('小明', 'Ming'), tt('小華', 'Hua'), tt('無法判斷', 'Can’t tell')], 0),
  Q(tt('所有的貓都會爬樹，咪咪是貓。可以確定的是？', 'All cats can climb trees. Mimi is a cat. What must be true?'), [tt('咪咪會爬樹', 'Mimi can climb trees'), tt('會爬樹的都是貓', 'Every climber is a cat'), tt('咪咪不會爬樹', 'Mimi can’t climb'), tt('無法判斷', 'Can’t tell')], 0),
  Q(tt('今天星期三，100 天後是星期幾？', 'Today is Wednesday. What day is it in 100 days?'), [tt('星期五', 'Friday'), tt('星期四', 'Thursday'), tt('星期六', 'Saturday'), tt('星期三', 'Wednesday')], 0, tt('100 ÷ 7 餘 2，星期三往後兩天。', '100 = 14 weeks + 2 days.')),
  Q(tt('一條繩子拉直不摺，剪 3 刀會變成幾段？', 'A straight rope, not folded, is cut 3 times. How many pieces?'), [tt('4 段', '4'), tt('3 段', '3'), tt('6 段', '6'), tt('8 段', '8')], 0),
  Q(tt('5 台機器 5 分鐘做 5 個零件。100 台機器做 100 個零件要幾分鐘？', '5 machines make 5 parts in 5 minutes. How long do 100 machines take for 100 parts?'), [tt('5 分鐘', '5 minutes'), tt('100 分鐘', '100 minutes'), tt('20 分鐘', '20 minutes'), tt('1 分鐘', '1 minute')], 0, tt('每台機器 5 分鐘做 1 個。', 'Each machine makes one part in 5 minutes.')),
  Q(tt('爸爸 40 歲，兒子 10 歲。幾年後爸爸的年紀是兒子的 2 倍？', 'Dad is 40 and his son is 10. In how many years will Dad be twice his age?'), [tt('20 年', '20 years'), tt('10 年', '10 years'), tt('15 年', '15 years'), tt('30 年', '30 years')], 0, tt('60 歲和 30 歲。', 'At 60 and 30.')),
  Q(tt('池塘裡的荷葉每天變成兩倍，第 30 天剛好長滿。第幾天長滿一半？', 'Lily pads double daily and cover the pond on day 30. When was it half covered?'), [tt('第 29 天', 'Day 29'), tt('第 15 天', 'Day 15'), tt('第 20 天', 'Day 20'), tt('第 28 天', 'Day 28')], 0),
  Q(tt('一顆球和一支球棒共 110 元，球棒比球貴 100 元。球多少錢？', 'A bat and ball cost 110 together; the bat costs 100 more than the ball. The ball costs?'), [tt('5 元', '5'), tt('10 元', '10'), tt('55 元', '55'), tt('100 元', '100')], 0, tt('球 5 元、球棒 105 元。', 'Ball 5, bat 105.')),
  Q(tt('抽屜裡有很多紅襪和藍襪。閉著眼睛最少拿幾隻，一定有一雙同色？', 'A drawer has lots of red and blue socks. Eyes closed, how many must you take to be sure of a pair?'), [tt('3 隻', '3'), tt('2 隻', '2'), tt('4 隻', '4'), tt('5 隻', '5')], 0),
  Q(tt('3 點整時，時針和分針的夾角是幾度？', 'At exactly 3 o’clock, what angle do the clock hands make?'), [tt('90 度', '90°'), tt('180 度', '180°'), tt('45 度', '45°'), tt('120 度', '120°')], 0),
  Q(tt('從 1 到 100，有幾個數字裡面有「7」？', 'From 1 to 100, how many numbers contain the digit 7?'), [tt('19 個', '19'), tt('20 個', '20'), tt('10 個', '10'), tt('18 個', '18')], 0, tt('個位是 7 有 10 個，70–79 有 10 個，77 重複算了一次。', '10 end in 7, 10 are 70–79, and 77 is counted twice.')),
  Q(tt('甲說「乙說謊」，乙說「丙說謊」，丙說「甲和乙都說謊」。誰說的是真話？', 'A: “B lies.” B: “C lies.” C: “A and B both lie.” Who tells the truth?'), [tt('只有乙', 'Only B'), tt('只有甲', 'Only A'), tt('只有丙', 'Only C'), tt('甲和丙', 'A and C')], 0, tt('若丙說真話，甲乙都說謊，但甲說謊表示乙說真話，矛盾。所以丙說謊、乙說真話、甲說謊。', 'If C were truthful, A lying would make B truthful — a contradiction. So B tells the truth.')),
];

/** 數列找規律：每場亂數產生，規則有等差、倍數、平方、遞增差、交錯加減。 */
function makeSequence(rng: () => number): QuizQ {
  const kind = randInt(rng, 0, 4);
  let seq: number[] = [];
  let rule: Text;
  if (kind === 0) {
    const a = randInt(rng, 1, 20), d = randInt(rng, 2, 9);
    seq = Array.from({ length: 6 }, (_, i) => a + d * i);
    rule = tt(`每次加 ${d}`, `Add ${d} each time`);
  } else if (kind === 1) {
    const a = randInt(rng, 1, 5), r = randInt(rng, 2, 3);
    seq = Array.from({ length: 6 }, (_, i) => a * r ** i);
    rule = tt(`每次乘以 ${r}`, `Multiply by ${r} each time`);
  } else if (kind === 2) {
    const s = randInt(rng, 1, 4);
    seq = Array.from({ length: 6 }, (_, i) => (s + i) ** 2);
    rule = tt('連續整數的平方', 'Squares of consecutive numbers');
  } else if (kind === 3) {
    const a = randInt(rng, 1, 10);
    seq = [a];
    for (let i = 1; i < 6; i++) seq.push(seq[i - 1]! + i);
    rule = tt('相差 1、2、3、4…越來越大', 'The gap grows: +1, +2, +3…');
  } else {
    const a = randInt(rng, 10, 30), up = randInt(rng, 3, 8), down = randInt(rng, 1, up - 1);
    seq = [a];
    for (let i = 1; i < 6; i++) seq.push(seq[i - 1]! + (i % 2 ? up : -down));
    rule = tt(`輪流加 ${up}、減 ${down}`, `Alternately +${up}, −${down}`);
  }
  const ans = seq[5]!;
  const set = new Set<number>([ans]);
  for (const d of shuffle([1, -1, 2, -2, 3, -3, 5, -5], rng)) {
    if (set.size >= 4) break;
    if (ans + d > 0) set.add(ans + d);
  }
  const opts = [...set];
  const shown = seq.slice(0, 5).join(', ');
  return Q(tt(`找規律：${shown}, ?`, `Find the pattern: ${shown}, ?`), opts.map((n) => tt(String(n), String(n))), 0, rule);
}

export function makeLogic(rng: () => number, n: number): QuizQ[] {
  const fixed = shuffle(LOGIC_FIXED, rng);
  const out: QuizQ[] = [];
  for (let k = 0; k < n; k++) out.push(k % 2 === 0 && fixed.length ? fixed.pop()! : makeSequence(rng));
  return out;
}

export const bibleVerse = quizGame({ id: 'bibleVerse', name: tt('聖經經文填空', 'Bible Verse Fill-in'), desc: tt('熟悉的經文少了一個詞，選出正確的那一個，公布時附章節。', 'A familiar verse is missing a word. Pick the right one; the reference is shown after.'), bank: VERSE_QS, defRounds: 10 });
export const classicalQuiz = quizGame({ id: 'classicalQuiz', name: tt('古典音樂猜謎', 'Classical Music Quiz'), desc: tt('作曲家、名曲和樂器的小知識，一起認識古典音樂。', 'Composers, famous pieces and instruments: a friendly tour of classical music.'), bank: CLASSICAL_QS, defRounds: 10 });
export const treasureQuiz = quizGame({ id: 'treasureQuiz', name: tt('故宮國寶猜猜看', 'Palace Museum Treasures'), desc: tt('翠玉白菜、毛公鼎、汝窯…認識故宮的國寶和背後的故事。', 'Jadeite Cabbage, Mao Gong Ding, Ru ware: meet the treasures of the National Palace Museum.'), bank: TREASURE_QS, defRounds: 10 });
export const logicQuiz = quizGame({ id: 'logicQuiz', name: tt('邏輯推理王', 'Logic Master'), desc: tt('推理小謎題和數列找規律，每場題目都不一樣。動動腦，不比誰的智商高。', 'Brain-teasers and number patterns, new every game. Just for fun, not an IQ test.'), make: makeLogic, defRounds: 10 });
