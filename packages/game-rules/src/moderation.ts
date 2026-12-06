// 玩家輸入文字的第一道過濾（關鍵字＋格式規則）。AI 審核上線前先用這層擋明顯違規。
// 全平台禁止六類：色情、暴力、霸凌、隱私侵犯、欺騙、毒品（規格書 0.3）。
// 原則：寧可多擋。被擋時只告訴玩家「請修改」，不回顯是哪個字，避免被拿來試探。

export type ModCategory = 'sexual' | 'violence' | 'bullying' | 'privacy' | 'deception' | 'drugs';
export type ModResult = { ok: true } | { ok: false; category: ModCategory };

/* ---------- 中文詞（以繁體寫；簡體會先轉成繁體再比對） ---------- */
const ZH: Record<ModCategory, string[]> = {
  sexual: ['色情', '做愛', '打炮', '約炮', '性交', '口交', '肛交', '自慰', '打手槍', '裸照', '裸體', '露點', '脫光', '奶子', '雞巴', '陰莖', '陰道', '淫', '騷貨', '援交', '一夜情', 'a片', '成人片', '摸胸', '色狼', '性騷擾'],
  violence: ['殺了你', '殺死', '去死', '砍死', '打死', '揍你', '揍死', '弄死', '捅你', '自殺', '割腕', '跳樓', '上吊', '炸彈', '炸死', '槍殺', '血腥', '虐待', '強暴', '強姦', '性侵', '砍人', '殺人'],
  bullying: ['醜八怪', '好醜', '很醜', '最醜', '超醜', '肥豬', '死胖子', '胖子', '最胖', '白癡', '白痴', '智障', '腦殘', '低能', '廢物', '垃圾人', '幹你', '幹妳', '他媽的', '你媽的', '幹你娘', '操你媽', '靠北', '賤人', '賤貨', '婊', '臭婆娘', '沒人愛', '沒朋友', '娘炮', '吃屎', '支那', '黑鬼', '滾開', '閉嘴', '去你的'],
  privacy: ['身分證', '身份證', '住址是', '地址是', '電話是', '手機號碼', '密碼是', '驗證碼'],
  deception: ['請匯款', '先匯款', '匯款到', '轉帳到', '幫我轉帳', '帳號給我', '恭喜中獎', '中獎通知', '領獎', '抽獎連結', '保證獲利', '穩賺', '帶單', '借我錢', '借點錢', '借貸', '免費貸款', '加賴', '加line', '加我line', '私訊我', '點連結', '遊戲點數', '代購點數', '虛擬貨幣', '比特幣', '投資群'],
  drugs: ['吸毒', '販毒', '毒品', '大麻', '安非他命', '冰毒', '海洛因', 'k他命', '愷他命', '搖頭丸', '嗑藥', '拉k', '哈草', '咖啡包', '毒咖啡', '古柯鹼', '可卡因', '迷幻藥', '笑氣', '神仙水', '卡西酮', '煙彈'],
};

/* ---------- 英文詞（整字比對，避免 class 裡的 ass 這類誤判） ---------- */
const EN: Record<ModCategory, string[]> = {
  sexual: ['porn', 'porno', 'sex', 'sexy', 'nude', 'nudes', 'naked', 'boobs', 'tits', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'horny', 'blowjob', 'handjob', 'fuck', 'fucking', 'slut', 'whore', 'onlyfans', 'hentai', 'xxx', 'milf', 'cum'],
  violence: ['kill', 'killing', 'murder', 'suicide', 'kys', 'stab', 'rape', 'raped', 'bomb', 'shoot you', 'go die', 'behead'],
  bullying: ['idiot', 'stupid', 'retard', 'retarded', 'loser', 'ugly', 'fatty', 'fat pig', 'moron', 'bitch', 'bastard', 'shut up', 'nobody likes you', 'freak', 'dumbass', 'asshole'],
  privacy: ['my address', 'home address', 'phone number', 'password is', 'ssn', 'social security'],
  deception: ['send money', 'wire money', 'bank transfer', 'bitcoin', 'crypto', 'giveaway', 'you won', 'click here', 'gift card', 'verification code', 'dm me', 'whatsapp', 'telegram', 'free money', 'guaranteed profit'],
  drugs: ['weed', 'cocaine', 'heroin', 'meth', 'ecstasy', 'mdma', 'lsd', 'ketamine', 'marijuana', 'cannabis', 'drug dealer', 'dope', 'get high'],
};

/* ---------- 格式規則（看原文） ---------- */
const PATTERNS: [ModCategory, RegExp][] = [
  ['privacy', /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i], // 電子郵件
  ['deception', /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|tw|cn|io|me|ly|cc|xyz|top|link)\b|line\.me|t\.me|wa\.me/i],
  ['privacy', /09\d{2}[-\s]?\d{3}[-\s]?\d{3}/], // 台灣手機
  ['privacy', /(?:\+?886|0)[2-8][-\s]?\d{3,4}[-\s]?\d{4}/], // 市話
  ['privacy', /\b[a-z][12]\d{8}\b/i], // 身分證字號
  ['privacy', /[路街道巷弄].{0,6}\d+\s*號/], // 門牌
];

// 只列出關鍵詞會用到的簡體字
const S2T: Record<string, string> = {
  贩: '販', 杀: '殺', 丑: '醜', 脑: '腦', 残: '殘', 废: '廢', 妈: '媽', 干: '幹', 贱: '賤', 钱: '錢', 转: '轉', 账: '帳', 帐: '帳',
  汇: '匯', 奖: '獎', 连: '連', 结: '結', 码: '碼', 证: '證', 话: '話', 电: '電', 机: '機', 爱: '愛', 强: '強', 奸: '姦', 枪: '槍',
  弹: '彈', 楼: '樓', 摇: '搖', 头: '頭', 药: '藥', 体: '體', 点: '點', 脱: '脫', 鸡: '雞', 阴: '陰', 骚: '騷', 货: '貨', 猪: '豬',
  痴: '痴', 闭: '閉', 嘴: '嘴', 号: '號', 份: '份', 访: '訪', 贷: '貸', 赚: '賺', 获: '獲', 单: '單', 买: '買', 卖: '賣', 购: '購',
  拟: '擬', 币: '幣', 罂: '罌', 海: '海', 鬼: '鬼', 婊: '婊', 骂: '罵', 滚: '滾', 开: '開', 啡: '啡', 包: '包', 笑: '笑', 气: '氣',
  烟: '煙', 黄: '黃', 伤: '傷', 虐: '虐', 待: '待', 血: '血', 腥: '腥', 炸: '炸', 吊: '吊', 跳: '跳', 侵: '侵', 暴: '暴',
};
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

const ZH_LIST: [ModCategory, string][] = (Object.keys(ZH) as ModCategory[]).flatMap((c) => ZH[c].map((w) => [c, w] as [ModCategory, string]));
const EN_LIST: [ModCategory, RegExp][] = (Object.keys(EN) as ModCategory[]).flatMap((c) =>
  EN[c].map((w) => [c, new RegExp(`(?:^| )${w.replace(/ /g, ' ?')}(?: |$)`)] as [ModCategory, RegExp]),
);

/** 中文比對用：去掉空白、標點、零寬字，簡轉繁，英文小寫。 */
function squash(text: string): string {
  return [...text.normalize('NFKC').toLowerCase()]
    .map((ch) => S2T[ch] ?? ch)
    .filter((ch) => /[\p{L}\p{N}]/u.test(ch))
    .join('');
}

/** 英文比對用：小寫、數字符號轉字母（1→i），非字母變空白。 */
function words(text: string): string {
  const t = [...text.normalize('NFKC').toLowerCase()].map((ch) => LEET[ch] ?? ch).join('');
  return t.replace(/[^a-z]+/g, ' ').trim();
}

export function moderate(text: string): ModResult {
  if (!text) return { ok: true };
  const raw = text.normalize('NFKC');
  for (const [category, re] of PATTERNS) if (re.test(raw)) return { ok: false, category };
  const zh = squash(text);
  for (const [category, w] of ZH_LIST) if (zh.includes(w)) return { ok: false, category };
  const en = words(text);
  if (en) for (const [category, re] of EN_LIST) if (re.test(en)) return { ok: false, category };
  return { ok: true };
}

/** 檢查任意結構（字串、陣列、物件）裡的所有字串。 */
export function moderateDeep(value: unknown, depth = 0): ModResult {
  if (typeof value === 'string') return moderate(value);
  if (depth > 4 || value === null || typeof value !== 'object') return { ok: true };
  for (const v of Array.isArray(value) ? value : Object.values(value)) {
    const r = moderateDeep(v, depth + 1);
    if (!r.ok) return r;
  }
  return { ok: true };
}
