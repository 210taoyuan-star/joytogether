export type Lang = 'zh' | 'en';
export type Text = { zh: string; en: string };

export type GameId =
  | 'guessNumber'
  | 'praise'
  | 'gratitude'
  | 'faith'
  | 'spectrum'
  | 'wheel'
  | 'commonGround'
  | 'aiQuiz'
  | 'majority'
  | 'whoMost'
  | 'twoTruths'
  | 'estimate'
  | 'caption'
  | 'jokes'
  | 'kidsPics'
  | 'speakPics'
  | 'bibleVerse'
  | 'classicalQuiz'
  | 'treasureQuiz'
  | 'logicQuiz'
  | 'listen'
  | 'story'
  | 'knowMe'
  | 'values'
  | 'pairs'
  | 'festQuiz'
  | 'couple'
  | 'dateDice'
  | 'heartCards'
  | 'timeMachine'
  | 'love36'
  | 'newYear'
  | 'lifeChoices'
  | 'dailyLove'
  | 'loveConnect'
  | 'ourFuture'
  | 'happiness'
  | 'geoQuiz'
  | 'wordQuiz'
  | 'idiomQuiz'
  | 'animalQuiz'
  | 'emojiQuiz'
  | 'bibleWho'
  | 'mathRush'
  | 'undercover'
  | 'taboo'
  | 'charades'
  | 'hotPotato'
  | 'auction'
  | 'bingo'
  | 'clueHunt'
  | 'tycoon'
  | 'lifeTown'
  | 'energyTower';

/** Random number source in [0, 1). Server owns it; clients never decide outcomes. */
export type Rng = () => number;

export interface PlayerRef {
  id: string;
  name: string;
  isBot: boolean;
}

export interface Ctx {
  rng: Rng;
  now: number;
  lang: Lang;
}

export type ActResult<S> = { ok: true; state: S } | { ok: false; error: string };

export interface GameDef<S = any, A = any> {
  id: GameId;
  name: Text;
  desc: Text;
  minPlayers: number;
  maxPlayers: number;
  /** true：只有真人參加，AI 玩家這一場觀戰。 */
  humansOnly?: boolean;
  init(players: PlayerRef[], ctx: Ctx, options?: Record<string, unknown>): S;
  act(state: S, playerId: string, action: A, ctx: Ctx, isHost: boolean): ActResult<S>;
  /** What one player may see. Must never leak hidden information (secrets, other players' private data). */
  view(state: S, playerId: string | null): unknown;
  isOver(state: S): boolean;
  /** 結束時每位玩家的得分，用於排名；不計分的遊戲回傳 null 或不實作。 */
  scores?(state: S): Record<string, number> | null;
  /** Next move for a bot, using only information that bot is allowed to see. */
  botAction?(state: S, botId: string, ctx: Ctx): A | null;
  onPlayerLeft?(state: S, playerId: string): S;
}
