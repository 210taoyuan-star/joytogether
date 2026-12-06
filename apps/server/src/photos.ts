// 房間相簿：照片格式檢查、清除定位等中繼資料、AI 審核（Claude）或人工審核。
// 規則：照片在別人看到之前一定要先通過審核；審核不確定、AI 無法判斷或沒有設定 AI 時，一律進人工審核。
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

/** 上傳大小上限（瀏覽器端會先縮到長邊 1600px，正常 200–600KB）。 */
export const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
/** 照片保存天數：最多 1 天（產品負責人決定）。 */
export const PHOTO_DAYS = 1;
/** 被擋紀錄保留天數：用來判斷上傳者是否可信。 */
export const STRIKE_DAYS = 30;
/** 每個房間（一次聚會）最多幾張。 */
export const PHOTOS_PER_ROOM = 60;

/**
 * 檢查是 JPEG，並移除 EXIF（含 GPS 定位）、XMP、註解等中繼資料。
 * 不是合法 JPEG 回傳 null。只保留影像本身需要的區段。
 */
export function stripJpegMeta(buf: Buffer): Buffer | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const out: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xff) {
      i += 1; // 填充位元組
      continue;
    }
    if (marker === 0xd9) {
      out.push(buf.subarray(i, i + 2));
      return Buffer.concat(out);
    }
    if (marker >= 0xd0 && marker <= 0xd7) {
      out.push(buf.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return null;
    const isMeta = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe; // APP1–APP15、COM
    if (!isMeta) out.push(buf.subarray(i, i + 2 + len));
    if (marker === 0xda) {
      // 影像資料開始：其餘原樣保留
      out.push(buf.subarray(i + 2 + len));
      return Buffer.concat(out);
    }
    i += 2 + len;
  }
  return null;
}

export type Verdict = { status: 'ok' | 'blocked' | 'review'; reason: string };

/** 上傳者紀錄：規則判斷用。 */
export interface UploaderRecord {
  approved: number;
  strikes: number;
}
/** 上傳者通過幾張、而且 30 天內沒被擋過，規則才直接放行。 */
export const TRUST_APPROVED = 10;

/**
 * 審核模式（PHOTO_REVIEW）：
 * - 'ai'（初期，預設）：先檢查是否為曾被擋的照片，其餘每張都給 AI 審；AI 不確定或出錯 → 人工。
 * - 'rules'（後期）：先跑規則；規則能決定就不用 AI；決定不了才給 AI；AI 不確定 → 人工。
 * 沒有設定 AI 時，需要 AI 的照片一律進人工審核。
 */
export type ReviewMode = 'ai' | 'rules';

/** 第一關：規則。回傳 null 表示規則決定不了。 */
export function ruleVerdict(mode: ReviewMode, knownBlocked: boolean, rec: UploaderRecord): Verdict | null {
  if (knownBlocked) return { status: 'blocked', reason: 'rule:known_blocked' };
  if (mode === 'rules' && rec.strikes === 0 && rec.approved >= TRUST_APPROVED) return { status: 'ok', reason: 'rule:trusted_uploader' };
  return null;
}

/** 完整流程：規則 → AI → 人工。 */
export async function reviewPipeline(
  jpeg: Buffer,
  opts: { mode: ReviewMode; ai: PhotoReviewer | null; knownBlocked: boolean; record: UploaderRecord },
): Promise<Verdict> {
  const r = ruleVerdict(opts.mode, opts.knownBlocked, opts.record);
  if (r) return r;
  if (!opts.ai) return { status: 'review', reason: 'manual' };
  const v = await opts.ai.review(jpeg);
  return { ...v, reason: v.reason.startsWith('ai_') ? v.reason : `ai:${v.reason}` };
}

export interface PhotoReviewer {
  /** AI 名稱，記錄用；人工審核為 'manual'。 */
  name: string;
  review(jpeg: Buffer): Promise<Verdict>;
}

/** 沒有設定 AI 審核：全部進人工審核佇列。 */
export const manualReviewer: PhotoReviewer = {
  name: 'manual',
  review: async () => ({ status: 'review', reason: 'manual' }),
};

const ReviewSchema = z.object({
  verdict: z.enum(['ok', 'blocked', 'unsure']),
  categories: z.array(z.enum(['sexual', 'violence', 'bullying', 'privacy', 'deception', 'drugs', 'minor_safety'])),
  reason_zh: z.string(),
});

const SYSTEM = `You review photos uploaded to a private room album of a party / icebreaker game app used by churches, schools, families and friends.
Decide if the photo may be shown to the other people in the same room.

Block (verdict "blocked") when the photo clearly shows any of:
- sexual: nudity, sexual acts or sexually suggestive posing
- violence: weapons used to threaten, injury, blood, fighting, self-harm
- bullying: humiliating someone, mocking gestures aimed at a person, hateful symbols or text
- privacy: readable ID cards, passports, credit cards, bank details, documents or screens showing personal data, a readable home address
- deception: scam content, fake money requests, QR codes or text asking for payment or transfers
- drugs: drug use, drug paraphernalia, drug dealing
- minor_safety: a child in an unsafe, sexualized or humiliating situation

Normal photos of people at gatherings are fine (verdict "ok"): group photos, people smiling, eating, playing games, children with family, church or classroom settings, food, scenery, screens showing the game.
Use "unsure" when you cannot tell, the image is unreadable, or it is borderline; a human will check it.
Write reason_zh as one short sentence in Traditional Chinese.`;

/**
 * Claude 審核（PHOTO_AI=claude 時啟用）。憑證用 SDK 的預設來源（ANTHROPIC_API_KEY 或 ant auth login）。
 * 任何錯誤、拒答或不確定都回 review，交給人工；不會因為 AI 出錯就放行。
 */
export function claudeReviewer(client = new Anthropic()): PhotoReviewer {
  return {
    name: 'claude-opus-5-5',
    async review(jpeg) {
      try {
        const res = await client.messages.parse({
          model: 'claude-opus-5-5',
          max_tokens: 2000,
          output_config: { effort: 'low', format: zodOutputFormat(ReviewSchema) },
          system: SYSTEM,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg.toString('base64') } },
                { type: 'text', text: 'Review this photo.' },
              ],
            },
          ],
        });
        // 拒答或沒有產生結果：交給人工審核（審核用途不自動改用其他模型）
        if (res.stop_reason === 'refusal' || !res.parsed_output) return { status: 'review', reason: 'ai_unsure' };
        const r = res.parsed_output;
        if (r.verdict === 'ok' && r.categories.length === 0) return { status: 'ok', reason: r.reason_zh.slice(0, 120) };
        if (r.verdict === 'blocked') return { status: 'blocked', reason: `${r.categories.join(',')}：${r.reason_zh}`.slice(0, 160) };
        return { status: 'review', reason: `${r.categories.join(',')}：${r.reason_zh}`.slice(0, 160) };
      } catch (err) {
        if (err instanceof Anthropic.AuthenticationError) console.error('[photos] AI 審核沒有可用的憑證，改為人工審核');
        else if (err instanceof Anthropic.RateLimitError) console.error('[photos] AI 審核達到用量上限，改為人工審核');
        else if (err instanceof Anthropic.APIError) console.error(`[photos] AI 審核錯誤 ${err.status}，改為人工審核`);
        else console.error('[photos] AI 審核失敗，改為人工審核');
        return { status: 'review', reason: 'ai_error' };
      }
    },
  };
}
