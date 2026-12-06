// 建議表單的自動篩選：先擋不當內容，再檢查格式、重複與商業桌遊名稱，最後交給管理者審核。
import { GAMES, moderate } from '../../../packages/game-rules/src/index.ts';

export type SuggestKind = 'game' | 'content' | 'feature';
export type SuggestStatus = 'pending' | 'approved' | 'rejected' | 'done' | 'duplicate';
export const SUGGEST_KINDS: SuggestKind[] = ['game', 'content', 'feature'];
export const SUGGEST_STATUSES: SuggestStatus[] = ['pending', 'approved', 'rejected', 'done', 'duplicate'];
export const SUGGEST_PLAYERS = ['2', '3-6', '7-15', '16+', 'any'];
export const SUGGEST_CATEGORIES = ['icebreak', 'encourage', 'party', 'quiz', 'couple', 'other'];
/** 每個身分 24 小時內最多送幾則。 */
export const SUGGEST_PER_DAY = 5;

export interface SuggestInput {
  kind: SuggestKind;
  title: string;
  body: string;
  players: string;
  category: string;
}

/**
 * 常見商業桌遊與品牌名：不直接擋，標記給管理者，提醒只能做「同類型的原創版本」。
 * 名稱比對前會去掉空白與標點、轉小寫。
 */
export const BRAND_NAMES = [
  '機密代號', 'codenames', '妙語說書人', 'dixit', '腦洞量表', 'wavelength', '狼人殺', '狼人真言', 'werewolf', 'onenightultimate',
  '阿瓦隆', 'avalon', '德國蟑螂', 'cockroachpoker', '間諜危機', 'spyfall', '榮耀之城', 'citadels', '靈光同線', 'justone',
  '搞怪運動會', '腦霧證人', '作弊飛蛾', 'cheatingmoth', '詐賭巫師', '泰想吃晚餐', '試個好遊戲', 'uno', '大富翁', 'monopoly',
  '卡坦', 'catan', '樂高', 'lego', '疊疊樂', 'jenga', '矮人礦坑', 'saboteur', '璀璨寶石', 'splendor', '拉密', 'rummikub',
  '你畫我猜', 'pictionary', '吹牛', 'skull', '駭浪', '卡卡頌', 'carcassonne', '寶可夢', 'pokemon', '迪士尼', 'disney',
  'kahoot', '任天堂', 'nintendo', '瑪利歐', 'mario',
];

export const normTitle = (s: string) => s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');

function clean(v: unknown, max: number): string {
  return typeof v === 'string' ? [...v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim()].slice(0, max + 1).join('') : '';
}

export type ScreenResult =
  | { ok: false; error: string }
  | { ok: true; input: SuggestInput; status: 'pending' | 'duplicate'; flags: string[]; dupOf: string | null; note: string | null };

/**
 * 自動篩選。existing = 目前仍有效的建議（待審、收錄、已上線），用來找重複。
 * 規則：
 * 1. 種類、標題 2–30 字、內容 10–500 字、人數與分類要是選項之一。
 * 2. 六大禁止類別（色情、暴力、霸凌、隱私、欺騙、毒品）直接退回，不存。
 * 3. 和現有遊戲同名 → 標成重複（附上遊戲名）。
 * 4. 和別人的建議同名 → 標成重複，管理者看到「N 人也建議」。
 * 5. 提到商業桌遊或品牌 → 照常待審，但標記 brand，提醒要做成原創。
 */
export function screenSuggestion(raw: Record<string, unknown>, existing: { id: string; title: string }[]): ScreenResult {
  const kind = raw.kind as SuggestKind;
  if (!SUGGEST_KINDS.includes(kind)) return { ok: false, error: 'bad_suggestion' };
  const title = clean(raw.title, 30);
  const body = clean(raw.body, 500);
  if ([...title].length < 2 || [...title].length > 30) return { ok: false, error: 'suggest_title_len' };
  if ([...body].length < 10 || [...body].length > 500) return { ok: false, error: 'suggest_body_len' };
  const players = typeof raw.players === 'string' && SUGGEST_PLAYERS.includes(raw.players) ? raw.players : 'any';
  const category = typeof raw.category === 'string' && SUGGEST_CATEGORIES.includes(raw.category) ? raw.category : 'other';
  if (!moderate(title).ok || !moderate(body).ok) return { ok: false, error: 'blocked_content' };

  const input: SuggestInput = { kind, title, body, players, category };
  const key = normTitle(title);
  const flags: string[] = [];
  const all = normTitle(`${title} ${body}`);
  if (BRAND_NAMES.some((b) => all.includes(normTitle(b)))) flags.push('brand');

  if (kind === 'game') {
    const game = Object.values(GAMES).find((g) => normTitle(g.name.zh) === key || normTitle(g.name.en) === key);
    if (game) return { ok: true, input, status: 'duplicate', flags, dupOf: null, note: `${game.name.zh} / ${game.name.en}` };
  }
  const same = existing.find((e) => normTitle(e.title) === key);
  if (same) return { ok: true, input, status: 'duplicate', flags, dupOf: same.id, note: null };
  return { ok: true, input, status: 'pending', flags, dupOf: null, note: null };
}
