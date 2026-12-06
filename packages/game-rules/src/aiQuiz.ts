// AI 入門小學堂：給 AI 初學者的入門關（教學遊戲 61–64）。只要點選、不計時、不排名，答錯會解釋。
import type { GameDef } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { AI_QUIZ_QUESTIONS, AI_TAKEAWAYS, type AiCategory, type QuizQuestion } from './content.ts';
import { actRounds, initRounds, removeRoundPlayer, tally, type RoundAction, type RoundState } from './rounds.ts';

export interface AiQuizState extends RoundState {
  questions: QuizQuestion[];
}

const CATS: AiCategory[] = ['myth', 'can', 'privacy', 'scam'];
const BOT_ACCURACY = 0.6;

export const aiQuiz: GameDef<AiQuizState, RoundAction> = {
  id: 'aiQuiz',
  name: { zh: 'AI 入門小學堂', en: 'AI Basics Club' },
  desc: {
    zh: '給第一次接觸 AI 的人：認識 AI、隱私紅綠燈、防詐騙。只要點選，答錯也不扣分。',
    en: 'For AI beginners: what AI can do, privacy and scams. Just tap; wrong answers are explained, never penalized.',
  },
  minPlayers: 1,
  maxPlayers: 200,

  init(players, ctx, options) {
    const cat = options?.category;
    let questions: QuizQuestion[];
    if (typeof cat === 'string' && (CATS as string[]).includes(cat)) {
      questions = shuffle(AI_QUIZ_QUESTIONS.filter((q) => q.cat === cat), ctx.rng);
    } else {
      // 每類 2 題，共 8 題，依「真假 → 能做什麼 → 隱私 → 防詐」排列，由淺入深
      questions = CATS.flatMap((c) => shuffle(AI_QUIZ_QUESTIONS.filter((q) => q.cat === c), ctx.rng).slice(0, 2));
    }
    return { ...initRounds(players, questions.length), questions };
  },

  act(s, playerId, action, _ctx, isHost) {
    return actRounds(s, playerId, action, isHost, s.questions[s.round].options.length, false);
  },

  view(s, playerId) {
    const q = s.questions[s.round];
    const cur = s.answers[s.round];
    const revealed = s.phase !== 'answering';
    const { counts } = tally(s, s.round, q.options.length);
    const answered = counts.reduce((a, b) => a + b, 0);
    const base = {
      round: s.round,
      total: s.total,
      phase: s.phase,
      question: { id: q.id, cat: q.cat, q: q.q, options: q.options },
      myAnswer: playerId ? cur[playerId] ?? null : null,
      answeredCount: Object.keys(cur).length,
      playerCount: s.players.length,
      reveal: revealed
        ? { answer: q.answer, explain: q.explain, counts, correctRate: answered ? counts[q.answer] / answered : 0 }
        : null,
      summary: null as null | { myCorrect: number | null; total: number; groupRate: number; takeaways: typeof AI_TAKEAWAYS },
    };
    if (s.phase !== 'summary') return base;

    let right = 0;
    let all = 0;
    let mine = 0;
    s.questions.forEach((qq, i) => {
      for (const [pid, c] of Object.entries(s.answers[i])) {
        all++;
        if (c === qq.answer) {
          right++;
          if (pid === playerId) mine++;
        }
      }
    });
    const playing = playerId !== null && s.players.some((p) => p.id === playerId);
    // 個人答對數只給本人看，不公開排名
    return { ...base, summary: { myCorrect: playing ? mine : null, total: s.total, groupRate: all ? right / all : 0, takeaways: AI_TAKEAWAYS } };
  },

  isOver: (s) => s.phase === 'summary',

  scores(s) {
    const out: Record<string, number> = Object.fromEntries(s.players.map((p) => [p.id, 0]));
    s.questions.forEach((q, i) => {
      for (const [pid, c] of Object.entries(s.answers[i])) if (c === q.answer && pid in out) out[pid]++;
    });
    return out;
  },

  botAction(s, botId, ctx) {
    if (s.phase !== 'answering' || s.answers[s.round][botId] !== undefined) return null;
    if (!s.players.some((p) => p.id === botId)) return null;
    const q = s.questions[s.round];
    if (ctx.rng() < BOT_ACCURACY) return { type: 'answer', choice: q.answer };
    const wrong = q.options.map((_, i) => i).filter((i) => i !== q.answer);
    return { type: 'answer', choice: wrong[randInt(ctx.rng, 0, wrong.length - 1)] };
  },

  onPlayerLeft: (s, id) => removeRoundPlayer(s, id),
};
