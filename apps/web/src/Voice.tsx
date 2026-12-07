// 語音朗讀：給還不識字的小朋友和長輩。打開後，題目、選項（加上「第幾個」）、公布的答案和說明都會用手機內建語音念出來。
// 用瀏覽器內建的 speechSynthesis，不送資料到任何伺服器。設定存在這台手機。
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../../../packages/game-rules/src/client.ts';
import { useT } from './i18n.ts';

const KEY = 'joy.voice';
const EVENT = 'jt-voice';

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function readOn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function useVoiceOn(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(readOn);
  useEffect(() => {
    const f = () => setOn(readOn());
    window.addEventListener(EVENT, f);
    return () => window.removeEventListener(EVENT, f);
  }, []);
  useEffect(() => {
    document.body.classList.toggle('voice-on', on);
  }, [on]);
  const set = (v: boolean) => {
    try {
      localStorage.setItem(KEY, v ? '1' : '0');
    } catch {
      /* 私密模式存不了也沒關係 */
    }
    if (!v) window.speechSynthesis?.cancel();
    window.dispatchEvent(new Event(EVENT));
  };
  return [on, set];
}

const NUM_ZH = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

/** 念一段話；新的一段會打斷上一段。 */
export function speak(text: string, lang: Lang) {
  if (!voiceSupported() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'zh' ? 'zh-TW' : 'en-US';
  const voice = synth.getVoices().find((v) => v.lang.replace('_', '-').startsWith(u.lang)) ?? synth.getVoices().find((v) => v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  u.rate = 0.9;
  synth.speak(u);
}

/** 念的時候去掉表情符號（念出來會變成英文名稱或怪聲），只留文字。 */
const clean = (s: string | null | undefined) =>
  (s ?? '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu, '').replace(/\s+/g, ' ').trim();

/** 從畫面上的遊戲區塊整理出要念的內容：題目、選項（加編號）、公布的答案與說明。 */
export function readableText(root: Element, lang: Lang): string {
  const parts: string[] = [];
  const add = (s: string) => {
    const c = clean(s);
    if (c) parts.push(c);
  };
  root.querySelectorAll('.ptitle, .question').forEach((el) => add(el.textContent ?? ''));
  const solo = root.querySelectorAll('.speakonly');
  solo.forEach((el) => add(el.textContent ?? ''));
  root.querySelectorAll('.answerbox').forEach((el) => add(el.textContent ?? ''));
  // 聽指令或跟著說的時候，不念選項（要孩子自己聽懂、自己說）。
  const choices = solo.length ? [] : [...root.querySelectorAll('.choices .choice, .entries .entry')];
  choices.forEach((el, i) => {
    const label = lang === 'zh' ? `第${NUM_ZH[i] ?? i + 1}個，` : `Number ${i + 1}: `;
    add(label + clean(el.textContent));
  });
  // 公布答案時（有 .answerbox）照常念鼓勵的話。
  if (!solo.length || root.querySelector('.answerbox')) root.querySelectorAll('.pnote, .waitbox').forEach((el) => add(el.textContent ?? ''));
  if (parts.length === 0) root.querySelectorAll('h2, .notice').forEach((el) => add(el.textContent ?? ''));
  const sep = lang === 'zh' ? '。' : '. ';
  return parts.map((p, i) => (i < parts.length - 1 && !/[。？！?!.：:，,]$/.test(p) ? p + sep : p + ' ')).join('').trim();
}

/** 開啟朗讀時，畫面內容一變就自動念；另外有一顆「再念一次」。 */
export function VoiceReader({ watch, suggest = false }: { watch: unknown; suggest?: boolean }) {
  const { t, lang } = useT();
  const [on, setOn] = useVoiceOn();
  const last = useRef('');
  const ref = useRef<HTMLDivElement>(null);

  const current = () => {
    const root = ref.current?.closest('main') ?? document.body;
    const game = root.querySelector('.game') ?? root;
    return readableText(game, lang);
  };

  useEffect(() => {
    if (!on) {
      last.current = '';
      return;
    }
    const id = setTimeout(() => {
      const text = current();
      if (text && text !== last.current) {
        last.current = text;
        speak(text, lang);
      }
    }, 350);
    return () => clearTimeout(id);
  });
  useEffect(() => {
    last.current = '';
  }, [watch]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  if (!voiceSupported()) return <div ref={ref} hidden />;
  if (!on) {
    return suggest ? (
      <div ref={ref} className="voicebar">
        <button className="btn primary" onClick={() => setOn(true)}>{t('voiceSuggest')}</button>
      </div>
    ) : (
      <div ref={ref} hidden />
    );
  }
  return (
    <div ref={ref} className="voicebar">
      <button className="btn ghost small" onClick={() => speak(current(), lang)}>🔊 {t('voiceAgain')}</button>
    </div>
  );
}

/** 頂端的朗讀開關。 */
export function VoiceToggle() {
  const { t, lang } = useT();
  const [on, set] = useVoiceOn();
  if (!voiceSupported()) return null;
  return (
    <button
      className="link"
      aria-pressed={on}
      onClick={() => {
        set(!on);
        if (!on) speak(t('voiceOnSay'), lang);
      }}
    >
      {on ? '🔊' : '🔈'} {t('voiceToggle')}
    </button>
  );
}
