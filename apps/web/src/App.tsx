import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { GAME_META, GAME_GROUPS, GAME_MINUTES, LENGTH_NAMES, NO_FILTER, filterGames, type GameFilter, type LengthFilter, AI_CATEGORY_NAMES, KIDS_CAT_NAMES, SPEAK_CAT_NAMES, TRIVIA_PACK_NAMES, PRAISE_PACK_NAMES, GRATITUDE_PACK_NAMES, CLUE_DECK_NAMES, GAME_ICONS, GAME_PURPOSE, HOW_TO, SCENES, SCENE_GROUPS, SCENE_AUDIENCES, SCENE_GOALS, SCENE_TIMES, MODE_NAMES, MODE_ICONS, type PlayMode, type Text, type GameId, type Lang } from '../../../packages/game-rules/src/client.ts';
import { VoiceReader, VoiceToggle } from './Voice.tsx';
import { LangCtx, initialLang, saveLang, useT } from './i18n.ts';
import { useConnection, type Conn, type RoomView } from './net.ts';
import { GuessNumber } from './games/GuessNumber.tsx';
import { Wheel } from './games/Wheel.tsx';
import { CommonGround } from './games/CommonGround.tsx';
import { AiQuiz } from './games/AiQuiz.tsx';
import { PartyGame } from './games/PartyGame.tsx';
import { DateDice } from './games/DateDice.tsx';
import { Bingo } from './games/Bingo.tsx';
import { Tycoon } from './games/Tycoon.tsx';
import { LifeTown } from './games/LifeTown.tsx';
import { EnergyTower } from './games/EnergyTower.tsx';
import { Confetti } from './Confetti.tsx';
import { BigScreen, JoinQr } from './BigScreen.tsx';
import { ShareResult } from './ShareResult.tsx';
import { Ranking } from './games/Ranking.tsx';
import type { GameProps } from './games/common.ts';
import { Avatar } from './Avatar.tsx';
import { SuggestForm, AdminPage } from './Suggest.tsx';
import { AlbumPanel, MyAlbums, PhotoCallPrompt } from './Album.tsx';
import { AttendancePanel, DrawPanel, DrawReveal, PENDING_VERIFY, VerifyBanner, useAutoVerify } from './Attendance.tsx';

const GAME_VIEWS: Record<GameId, (p: GameProps) => ReactNode> = {
  guessNumber: GuessNumber,
  wheel: Wheel,
  commonGround: CommonGround,
  aiQuiz: AiQuiz,
  majority: PartyGame,
  whoMost: PartyGame,
  twoTruths: PartyGame,
  estimate: PartyGame,
  caption: PartyGame,
  jokes: PartyGame,
  kidsPics: PartyGame,
  speakPics: PartyGame,
  bibleVerse: PartyGame,
  classicalQuiz: PartyGame,
  treasureQuiz: PartyGame,
  logicQuiz: PartyGame,
  listen: PartyGame,
  story: PartyGame,
  knowMe: PartyGame,
  values: PartyGame,
  pairs: PartyGame,
  festQuiz: PartyGame,
  couple: PartyGame,
  praise: PartyGame,
  gratitude: PartyGame,
  faith: PartyGame,
  spectrum: PartyGame,
  dateDice: DateDice,
  bingo: Bingo,
  heartCards: PartyGame,
  timeMachine: PartyGame,
  love36: PartyGame,
  newYear: PartyGame,
  lifeChoices: PartyGame,
  dailyLove: PartyGame,
  loveConnect: PartyGame,
  ourFuture: PartyGame,
  happiness: PartyGame,
  geoQuiz: PartyGame,
  wordQuiz: PartyGame,
  idiomQuiz: PartyGame,
  animalQuiz: PartyGame,
  emojiQuiz: PartyGame,
  bibleWho: PartyGame,
  mathRush: PartyGame,
  undercover: PartyGame,
  taboo: PartyGame,
  charades: PartyGame,
  hotPotato: PartyGame,
  auction: PartyGame,
  clueHunt: PartyGame,
  tycoon: Tycoon,
  lifeTown: LifeTown,
  energyTower: EnergyTower,
};

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const conn = useConnection(lang);
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const toggleLang = () => {
    const l = lang === 'zh' ? 'en' : 'zh';
    setLang(l);
    saveLang(l);
    document.documentElement.lang = l === 'zh' ? 'zh-Hant' : 'en';
  };
  return (
    <LangCtx.Provider value={lang}>
      <div className="app">
        {hash === '#admin' ? <AdminPage /> : conn.room ? <RoomScreen conn={conn} room={conn.room} onLang={toggleLang} /> : <Home conn={conn} onLang={toggleLang} />}
        <StatusBar conn={conn} />
      </div>
    </LangCtx.Provider>
  );
}

function StatusBar({ conn }: { conn: Conn }) {
  const { t, terr } = useT();
  return (
    <div className="toasts" aria-live="polite">
      {conn.status === 'closed' && <div className="toast warn">{t('reconnecting')}</div>}
      {conn.error && (
        <button className="toast err" onClick={conn.clearError}>
          {terr(conn.error)}
        </button>
      )}
    </div>
  );
}

/* ---------------- 首頁 ---------------- */

function readName(): string {
  try {
    return localStorage.getItem('joy.name') ?? '';
  } catch {
    return '';
  }
}

function Home({ conn, onLang }: { conn: Conn; onLang: () => void }) {
  const { t } = useT();
  const [name, setName] = useState(readName);
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('room')?.replace(/\D/g, '').slice(0, 5) ?? '');
  // QR 碼上的現場驗證碼：先存著，進房後自動送出
  useEffect(() => {
    const v = new URLSearchParams(location.search).get('v')?.replace(/\D/g, '').slice(0, 4);
    if (!v) return;
    try {
      sessionStorage.setItem(PENDING_VERIFY, v);
    } catch {
      /* ignore */
    }
  }, []);
  const remember = () => {
    try {
      localStorage.setItem('joy.name', name.trim());
    } catch {
      /* ignore */
    }
  };
  const busy = conn.status !== 'open';
  const [suggest, setSuggest] = useState(false);
  const invited = code.length >= 4;

  return (
    <main className="home">
      <header className="topbar">
        <Logo />
        <span className="topactions">
          <VoiceToggle />
          <button className="link" onClick={onLang}>{t('langSwitch')}</button>
        </span>
      </header>
      <section className="hero">
        <h1>{t('appName')}</h1>
        <p>{t('tagline')}</p>
        <HeroArt />
      </section>

      <section className="card form">
        <label htmlFor="name">{t('yourName')}</label>
        <input id="name" value={name} maxLength={12} placeholder={t('namePh')} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />

        {invited ? (
          <>
            <button className="btn primary big" disabled={busy} onClick={() => (remember(), conn.join(code, name))}>
              {t('join')} {t('room')} {code}
            </button>
            <div className="or">{t('or')}</div>
            <button className="btn ghost" disabled={busy} onClick={() => (remember(), conn.create(name))}>{t('createRoom')}</button>
          </>
        ) : (
          <>
            <button className="btn primary big" disabled={busy} onClick={() => (remember(), conn.create(name))}>{t('createRoom')}</button>
            <p className="hint">{t('createHint')}</p>
            <div className="or">{t('or')}</div>
            <label htmlFor="code">{t('joinTitle')}</label>
            <form className="row" onSubmit={(e) => (e.preventDefault(), remember(), conn.join(code, name))}>
              <input id="code" inputMode="numeric" pattern="[0-9]*" value={code} placeholder={t('codePh')} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 5))} />
              <button className="btn secondary" disabled={busy || code.length < 4}>{t('join')}</button>
            </form>
          </>
        )}
        {busy && <p className="hint">{t('connecting')}</p>}
      </section>
      <Account conn={conn} name={name} />
      <MyAlbums />
      <SceneLinks />
      <button className="link suggestlink" onClick={() => setSuggest(true)}>💡 {t('suggestOpen')}</button>
      {suggest && <SuggestForm onClose={() => setSuggest(false)} />}
      {conn.notice === 'kicked' && <p className="notice">{t('kicked')}</p>}
    </main>
  );
}

function Account({ conn, name }: { conn: Conn; name: string }) {
  const { t, terr } = useT();
  const [mode, setMode] = useState<null | 'login' | 'register'>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refreshMe } = conn;
  useEffect(() => void refreshMe(), [refreshMe]); // 玩完回首頁時更新剩餘次數
  const me = conn.me;
  if (!me) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (mode === 'register') await conn.register(email, password, name.trim());
      else await conn.login(email, password);
      setMode(null);
      setPassword('');
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card account">
      <div className="row between">
        <div>
          <b>{me.guest ? t('guestLabel') : me.name || me.email}</b>
          <p className="hint">{t('freeLeft', me.quota.left)}</p>
        </div>
        {me.guest ? (
          !mode && (
            <div className="row">
              <button className="link" onClick={() => setMode('login')}>{t('login')}</button>
              <button className="link" onClick={() => setMode('register')}>{t('register')}</button>
            </div>
          )
        ) : (
          <button className="link" onClick={() => void conn.logout()}>{t('logout')}</button>
        )}
      </div>
      {mode && (
        <form className="authform" onSubmit={submit}>
          <label htmlFor="email">{t('email')}</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          <label htmlFor="pw">{t('password')}</label>
          <input id="pw" type="password" value={password} minLength={8} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required />
          {mode === 'register' && <p className="hint">{t('accountHint')}</p>}
          {err && <p className="formerr" role="alert">{terr(err)}</p>}
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => (setMode(null), setErr(null))}>{t('cancel')}</button>
            <button className="btn primary" disabled={busy}>{t(mode)}</button>
          </div>
        </form>
      )}
    </section>
  );
}

/* ---------------- 房間 ---------------- */

/** 測試用獎勵廣告版位：倒數完才能按繼續，伺服器也會再核對秒數。 */
function AdGate({ ad, onDone }: { ad: { seconds: number; since: number }; onDone: () => void }) {
  const { t } = useT();
  // 用本機收到廣告的時間倒數，避免手機與伺服器時鐘不同步
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(h);
  }, []);
  const left = Math.max(0, Math.ceil(ad.seconds - (now - start) / 1000));
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="adtitle">
      <div className="card adgate">
        <h2 id="adtitle">{t('adTitle')}</h2>
        <div className="adbox" aria-hidden="true">AD</div>
        <p className="hint">{t('adBody')}</p>
        <button className="btn primary big" disabled={left > 0} onClick={onDone}>
          {left > 0 ? t('adWait', left) : t('adContinue')}
        </button>
      </div>
    </div>
  );
}

function RoomScreen({ conn, room, onLang }: { conn: Conn; room: RoomView; onLang: () => void }) {
  const { t, tx } = useT();
  const isHost = room.hostId === room.you;
  const [confirm, setConfirm] = useState<null | 'leave' | 'end' | 'restart' | 'sitOut'>(null);
  const [album, setAlbum] = useState(false);
  const [attend, setAttend] = useState(false);
  const [drawOpen, setDrawOpen] = useState(false);
  const [project, setProject] = useState(false);
  const [shareCard, setShareCard] = useState(false);
  useEffect(() => {
    const on = () => setProject(true);
    window.addEventListener('jt-project', on);
    return () => window.removeEventListener('jt-project', on);
  }, []);
  useAutoVerify(conn, room);
  const names = Object.fromEntries(room.players.map((p) => [p.id, p.name]));
  const nameOf = (id: string | null | undefined) => (id ? names[id] ?? '—' : '—');
  const View = GAME_VIEWS[room.gameId];
  const me = room.players.find((p) => p.id === room.you);

  return (
    <main className="room">
      <header className="topbar">
        <div className="roomcode">
          <span>{t('room')}</span>
          <b>{room.code}</b>
        </div>
        <div className="topactions">
          <button className="link" onClick={() => setAttend(true)}>✅ {t('attendOpen')} {room.attendance.total}</button>
          <button className="link" onClick={() => setDrawOpen(true)}>🎁 {t('drawOpen')}</button>
          {isHost && <button className="link" onClick={() => setProject(true)}>📺 {t('projectorShort')}</button>}
          <button className="link" onClick={() => setAlbum(true)}>📷 {t('albumOpen')}</button>
          <VoiceToggle />
          <button className="link" onClick={onLang}>{t('langSwitch')}</button>
          <button className="link" onClick={() => setConfirm('leave')}>{t('leave')}</button>
        </div>
      </header>

      {room.phase === 'LOBBY' ? (
        <Lobby conn={conn} room={room} isHost={isHost} />
      ) : (
        <>
          {room.phase === 'RUNNING' && room.timer.leftMs !== null && <Countdown room={room} />}
          {me?.spectator && <p className="notice">{t('watching')}</p>}
          <div className="gamehead" key={`${room.gameId}-${room.session}`}>
            <span className="gicon bob" aria-hidden="true">{GAME_ICONS[room.gameId]}</span>
            <b>{tx(GAME_META[room.gameId].name)}</b>
          </div>
          <VoiceReader watch={`${room.gameId}-${room.session}`} suggest={room.gameId === 'kidsPics' || room.gameId === 'speakPics'} />
          {room.phase === 'RESULTS' && <Confetti key={room.session} icon={GAME_ICONS[room.gameId]} />}
          <div className={`gv gv-${room.gameId}${room.gameId === 'kidsPics' || room.gameId === 'speakPics' ? ' gv-pics' : ''}`}>
            <View view={room.game} room={room} isHost={isHost} act={conn.act} nameOf={nameOf} />
          </div>
          {room.phase === 'RESULTS' && (
            <div className="cheer" key={`cheer-${room.session}`}>
              <p className="cheerline">🌱 {tx(GAME_PURPOSE[room.gameId].cheer)}</p>
              <p className="muted small">{t('cheerGain')}：{tx(GAME_PURPOSE[room.gameId].helps)}</p>
            </div>
          )}
          {room.phase === 'RESULTS' && room.joke && <JokeBox joke={room.joke} key={`joke-${room.session}`} />}
          {room.phase === 'RESULTS' && room.lastResult && (
            <div className="sharecta">
              <button className="btn primary big" onClick={() => setShareCard(true)}>📸 {t('srOpen')}</button>
            </div>
          )}
          {room.phase === 'RESULTS' && <RoomBoard room={room} />}
          {room.phase === 'RESULTS' && room.playlist.length > 0 && !isHost && (
            <p className="upnext">🛒 {t('cartUpNext')}：{room.playlist.map((id) => `${GAME_ICONS[id]} ${tx(GAME_META[id].name)}`).join('、')}</p>
          )}
          {isHost && (
            <div className="hostbar">
              {room.phase === 'RESULTS' ? (
                <>
                  {room.playlist[0] && (
                    <button className="btn primary big nextgame" onClick={() => conn.host('next')}>▶ {t('cartNext')}：{GAME_ICONS[room.playlist[0]]} {tx(GAME_META[room.playlist[0]].name)}</button>
                  )}
                  <button className={`btn ${room.playlist[0] ? 'ghost' : 'primary'}`} onClick={() => conn.host('start')}>{t('playAgain')}</button>
                  <button className="btn ghost" onClick={() => conn.host('lobby')}>{t('changeGame')}</button>
                </>
              ) : (
                <>
                  <button className="btn ghost small" onClick={() => setConfirm('restart')}>{t('restartGame')}</button>
                  <button className="btn ghost small" onClick={() => setConfirm('end')}>{t('endGame')}</button>
                </>
              )}
            </div>
          )}
          {room.phase === 'RUNNING' && me && !me.spectator && (
            <div className="quitbar">
              <button className="link" onClick={() => setConfirm('sitOut')}>{t('sitOut')}</button>
            </div>
          )}
        </>
      )}

      <VerifyBanner room={room} onOpen={() => setAttend(true)} />
      {project && <BigScreen room={room} onClose={() => setProject(false)} />}
      {shareCard && room.lastResult && <ShareResult room={room} onClose={() => setShareCard(false)} />}
      {attend && <AttendancePanel conn={conn} room={room} isHost={isHost} onClose={() => setAttend(false)} />}
      {drawOpen && <DrawPanel conn={conn} room={room} isHost={isHost} onClose={() => setDrawOpen(false)} />}
      <DrawReveal room={room} />
      {album && <AlbumPanel conn={conn} room={room} isHost={isHost} onClose={() => setAlbum(false)} />}
      <PhotoCallPrompt conn={conn} room={room} />
      {room.me.ad && room.phase === 'RUNNING' && <AdGate key={room.me.ad.since} ad={room.me.ad} onDone={conn.adDone} />}

      {confirm && (
        <Confirm
          text={t(({ leave: 'confirmLeave', end: 'confirmEnd', restart: 'confirmRestart', sitOut: 'confirmSitOut' } as const)[confirm])}
          onYes={() => {
            if (confirm === 'leave') conn.leave();
            else if (confirm === 'sitOut') conn.sitOut();
            else conn.host(confirm);
            setConfirm(null);
          }}
          onNo={() => setConfirm(null)}
        />
      )}
    </main>
  );
}

function Lobby({ conn, room, isHost }: { conn: Conn; room: RoomView; isHost: boolean }) {
  const { t, tx } = useT();
  const game = GAME_META[room.gameId];
  const seated = game.humansOnly ? room.players.filter((p) => !p.isBot).length : room.players.length;
  const short = seated < game.minPlayers;
  const tooMany = seated > game.maxPlayers;

  return (
    <div className="lobby">
      <ShareCard code={room.code} onProject={() => window.dispatchEvent(new Event('jt-project'))} />

      <section className="card">
        <div className="cardhead">
          <h2>{t('players')}</h2>
          <span className="muted">{t('seats', room.players.length, room.capacity)}</span>
        </div>
        <ul className="players">
          {room.players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'off'}>
              <Avatar name={p.name} bot={p.isBot} />
              <span className="pname">{p.name}</span>
              {p.isBot && <span className="tag ai">AI</span>}
              {p.id === room.hostId && <span className="tag host">{t('host')}</span>}
              {p.id === room.you && <span className="tag me">{t('you')}</span>}
              {!p.connected && <span className="tag">{t('offlineTag')}</span>}
              {isHost && p.id !== room.you && (
                <button className="link danger" onClick={() => conn.host('kick', { playerId: p.id })}>{t('kick')}</button>
              )}
            </li>
          ))}
        </ul>
        {isHost && (
          <>
            <button className="btn ghost small" disabled={room.players.length >= room.capacity} onClick={() => conn.host('addBot')}>+ {t('addBot')}</button>
            <p className="hint">{t('botNote')}</p>
          </>
        )}
      </section>

      <Playlist conn={conn} room={room} isHost={isHost} />

      <section className="card">
        <h2>{isHost ? t('pickGame') : t('nowPlaying')}</h2>
        {isHost ? (
          <GamePicker conn={conn} room={room} />
        ) : (
          <div className={`gamecard g-${room.gameId} on static`}>
            <b><span className="gicon">{GAME_ICONS[room.gameId]}</span>{tx(game.name)}</b>
            <span>{tx(game.desc)}</span>
          </div>
        )}
        <HowToPlay id={room.gameId} key={`how-${room.gameId}`} />
        <WhyPlay id={room.gameId} />
        {isHost && <GameOptions conn={conn} room={room} />}
      </section>

      {room.joke && <JokeBox joke={room.joke} key={`joke-${room.session}`} />}

      <RoomBoard room={room} />

      <section className="card">
        <h2>{t('timerTitle')}</h2>
        {isHost ? (
          <div className="chips">
            {TIMER_CHOICES.map((m) => (
              <button key={m} className={`chip ${room.timer.minutes === m ? 'on' : ''}`} onClick={() => conn.host('setTimer', { minutes: m })}>
                {m === 0 ? t('timerOff') : t('timerMin', m)}
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">{room.timer.minutes === 0 ? t('timerOff') : t('timerMin', room.timer.minutes)}</p>
        )}
        <p className="hint">{t('timerNote')}</p>
      </section>

      {isHost ? (
        <div className="startbar">
          {short && (
            <div className="notice warnbox">
              <p>{game.humansOnly ? t('needHumans', game.minPlayers, seated) : t('needPlayers', game.minPlayers)}</p>
              {!game.humansOnly && room.players.length < room.capacity && (
                <button className="btn ghost small" onClick={() => conn.host('addBot')}>+ {t('addBot')}</button>
              )}
            </div>
          )}
          {tooMany && <p className="hint">{t('tooManyPlayers', game.maxPlayers)}</p>}
          <button className="btn primary big" disabled={short || tooMany} onClick={() => conn.host('start')}>{t('start')}</button>
        </div>
      ) : (
        <p className="waiting">{t('waitHost')}</p>
      )}
    </div>
  );
}

/** 倒數計時：伺服器給剩下的毫秒，畫面每秒更新；時間到由伺服器結束這一場。 */
/** 首頁的情境挑選：選人數、對象、預計效果、時間，下面列出符合的情境頁。每排再點一次取消。 */
const GAME_ORDER_COUNT = GAME_GROUPS.reduce((n, g) => n + g.ids.length, 0);
type SceneFilter = { group?: string; who?: string; goal?: string; time?: string };
function SceneLinks() {
  const { t, lang } = useT();
  const [f, setF] = useState<SceneFilter>({});
  const all = SCENES.filter((s) => s.lang === lang);
  const score = (s: (typeof all)[number]) =>
    (f.group && s.group !== f.group ? 1 : 0) + (f.who && !s.who.includes(f.who as never) ? 1 : 0) +
    (f.goal && !s.goals.includes(f.goal as never) ? 1 : 0) + (f.time && !s.time.includes(f.time as never) ? 1 : 0);
  const exact = all.filter((s) => score(s) === 0);
  const near = exact.length ? [] : all.filter((s) => score(s) === 1);
  const rows: { key: keyof SceneFilter; title: string; opts: { id: string; icon: string; name: Text }[] }[] = [
    { key: 'group', title: t('scenesBySize'), opts: SCENE_GROUPS },
    { key: 'who', title: t('scenesByWho'), opts: SCENE_AUDIENCES },
    { key: 'goal', title: t('scenesByGoal'), opts: SCENE_GOALS },
    { key: 'time', title: t('scenesByTime'), opts: SCENE_TIMES },
  ];
  const link = (s: (typeof all)[number]) => <a key={s.slug} className="chip scenechip" href={`/scenes/${s.slug}/`}>{s.label}</a>;
  return (
    <section className="card scenelinks">
      <h2>🎯 {t('scenesTitle')}</h2>
      <p className="muted small">{t('scenesHint')}</p>
      {rows.map((r) => (
        <div key={r.key} className="scenerow">
          <div className="scenerowtitle">{r.title}</div>
          <div className="chips">
            {r.opts.map((o) => {
              const on = f[r.key] === o.id;
              return <button key={o.id} className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setF({ ...f, [r.key]: on ? undefined : o.id })}>{o.icon} {o.name[lang]}</button>;
            })}
          </div>
        </div>
      ))}
      <div className="sceneresult">
        <div className="scenerowtitle">👉 {exact.length ? t('scenesMatch') : t('scenesNear')}</div>
        <div className="chips">{(exact.length ? exact : near.length ? near : all).map(link)}</div>
      </div>
      <div className="scenefoot">
        <a className="link" href="/scenes/">{t('scenesAll')} →</a>
        <a className="link" href="/games/">{t('gamesAll', GAME_ORDER_COUNT)} →</a>
      </div>
    </section>
  );
}

/** 等待時的小笑話：先看題目，點一下再看笑點。 */
function JokeBox({ joke }: { joke: { q: Text; a: Text } }) {
  const { t, tx } = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="jokebox">
      <span className="jokeicon" aria-hidden="true">😄</span>
      <div>
        <p className="jokeq"><b>{t('jokeTitle')}</b>{tx(joke.q)}</p>
        {open ? <p className="jokea">{tx(joke.a)}</p> : <button className="link" onClick={() => setOpen(true)}>{t('jokeReveal')}</button>}
      </div>
    </div>
  );
}

function ModeTag({ mode }: { mode: PlayMode }) {
  const { tx } = useT();
  return <span className={`modetag m-${mode}`}>{MODE_ICONS[mode]} {tx(MODE_NAMES[mode])}</span>;
}

/** 這款遊戲為什麼值得玩：目的、收穫、玩法、感受。 */
/** 動畫介紹：三個步驟自動輪播（每步約 2.8 秒、循環），點圓點可以跳到那一步，也可以暫停。 */
function HowToPlay({ id }: { id: GameId }) {
  const { t, tx } = useT();
  const steps = HOW_TO[id];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const h = setTimeout(() => setI((x) => (x + 1) % (steps.length + 1)), i === steps.length ? 2000 : 2800);
    return () => clearTimeout(h);
  }, [i, paused, steps.length]);
  const done = i === steps.length;
  const st = steps[Math.min(i, steps.length - 1)]!;
  return (
    <div className={`howto g-${id}`} aria-roledescription={t('howTitle')}>
      <div className="howhead">
        <h3>🎬 {t('howTitle')}</h3>
        <button className="link small" onClick={() => setPaused(!paused)}>{paused ? `▶ ${t('howPlay')}` : `⏸ ${t('howPause')}`}</button>
      </div>
      <div className="howstage" key={i} aria-live="polite">
        {done ? (
          <>
            <span className="howicon howfinal" aria-hidden="true">{GAME_ICONS[id]}</span>
            <p className="howtext">{t('howReady')}</p>
          </>
        ) : (
          <>
            <span className="howno">{i + 1}</span>
            <span className="howicon" aria-hidden="true">{st.icon}</span>
            <p className="howtext">{tx(st.text)}</p>
          </>
        )}
      </div>
      <div className="howdots">
        {steps.map((_, k) => (
          <button key={k} className={k === i ? 'on' : k < i ? 'past' : ''} aria-label={t('howStep', k + 1)} onClick={() => { setI(k); setPaused(true); }} />
        ))}
      </div>
    </div>
  );
}

function WhyPlay({ id }: { id: GameId }) {
  const { t, tx } = useT();
  const pp = GAME_PURPOSE[id];
  return (
    <div className="whyplay">
      <h3>{t('whyTitle')}</h3>
      <dl>
        <dt>🎯 {t('whyGoal')}</dt><dd>{tx(pp.goal)}</dd>
        <dt>🌱 {t('whyHelps')}</dt><dd>{tx(pp.helps)}</dd>
        <dt>🎲 {t('whyMode')}</dt><dd><ModeTag mode={pp.mode} /></dd>
        <dt>💛 {t('whyFeel')}</dt><dd>{tx(pp.feel)}</dd>
      </dl>
    </div>
  );
}

/** 大廳選遊戲：依目的、長度、人數、AI、關鍵字篩選；找不到就可以建議新遊戲。 */
/** 遊戲清單（購物車）：主持人先挑好幾個遊戲，玩完一個按「下一個」接著玩。大家都看得到接下來玩什麼。 */
function Playlist({ conn, room, isHost }: { conn: Conn; room: RoomView; isHost: boolean }) {
  const { t, tx } = useT();
  const list = room.playlist;
  if (!list.length && !isHost) return null;
  const minutes = list.reduce((n, id) => n + GAME_MINUTES[id], 0);
  return (
    <section className="card playlist">
      <div className="cardhead">
        <h2>🛒 {t('cartTitle')}</h2>
        {list.length > 0 && <span className="muted">{t('cartCount', list.length, minutes)}</span>}
      </div>
      {list.length === 0 ? (
        <p className="muted small">{t('cartEmpty')}</p>
      ) : (
        <ol className="cartlist">
          {list.map((id, i) => (
            <li key={id}>
              <span className="gicon" aria-hidden="true">{GAME_ICONS[id]}</span>
              <span className="cartname">{tx(GAME_META[id].name)}<small className="muted">{t('aboutMin', GAME_MINUTES[id])}</small></span>
              {isHost && (
                <span className="cartctl">
                  <button className="link" disabled={i === 0} aria-label={t('cartUp')} onClick={() => conn.host('queueMove', { index: i, dir: -1 })}>↑</button>
                  <button className="link" disabled={i === list.length - 1} aria-label={t('cartDown')} onClick={() => conn.host('queueMove', { index: i, dir: 1 })}>↓</button>
                  <button className="link danger" aria-label={t('cartRemove')} onClick={() => conn.host('queueRemove', { index: i })}>✕</button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {isHost && list.length > 0 && (
        <button className="btn primary" onClick={() => conn.host('next')}>▶ {t('cartStart')}</button>
      )}
    </section>
  );
}

function GamePicker({ conn, room }: { conn: Conn; room: RoomView }) {
  const { t, tx } = useT();
  const [f, setF] = useState<GameFilter>(NO_FILTER);
  const [suggest, setSuggest] = useState(false);
  const humans = room.players.filter((p) => !p.isBot).length;
  const seats = { all: room.players.length, humans };
  const fitOn = f.seats !== null;
  const [mode, setMode] = useState<PlayMode | null>(null);
  const shown = filterGames(GAME_META, GAME_GROUPS, { ...f, seats: fitOn ? seats : null })
    .map((g) => ({ ...g, ids: mode ? g.ids.filter((id) => GAME_PURPOSE[id].mode === mode) : g.ids }))
    .filter((g) => g.ids.length > 0);
  const count = shown.reduce((n, g) => n + g.ids.length, 0);
  const total = GAME_GROUPS.reduce((n, g) => n + g.ids.length, 0);
  const set = (o: Partial<GameFilter>) => setF((x) => ({ ...x, ...o }));
  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick}>{label}</button>
  );
  return (
    <>
      <div className="finder">
        <input type="search" value={f.query} maxLength={20} placeholder={t('findPh')} aria-label={t('findPh')} onChange={(e) => set({ query: e.target.value })} />
        <div className="chips">
          {chip(f.group === null, t('optAllGroups'), () => set({ group: null }))}
          {GAME_GROUPS.map((g, i) => chip(f.group === i, tx(g.name), () => set({ group: f.group === i ? null : i })))}
        </div>
        <div className="chips">
          {chip(f.length === 'any', t('anyLength'), () => set({ length: 'any' }))}
          {(Object.keys(LENGTH_NAMES) as Exclude<LengthFilter, 'any'>[]).map((k) => chip(f.length === k, tx(LENGTH_NAMES[k]), () => set({ length: f.length === k ? 'any' : k })))}
        </div>
        <div className="chips">
          {chip(fitOn, t('fitsNow', room.players.length), () => set({ seats: fitOn ? null : seats }))}
          {chip(f.aiOk, t('aiOk'), () => set({ aiOk: !f.aiOk }))}
        </div>
        <div className="chips">
          {chip(mode === null, t('anyMode'), () => setMode(null))}
          {(Object.keys(MODE_NAMES) as PlayMode[]).map((m) => chip(mode === m, `${MODE_ICONS[m]} ${tx(MODE_NAMES[m])}`, () => setMode(mode === m ? null : m)))}
        </div>
        <p className="muted small">{t('matchCount', count, total)}</p>
      </div>
      <div className="games">
        {shown.map(({ group, ids }) => (
          <div key={group} className="gamegroup">
            <h3>{tx(GAME_GROUPS[group].name)}</h3>
            {ids.map((id) => (
              <div key={id} className="gamewrap">
              <button className={`cartadd ${room.playlist.includes(id) ? 'in' : ''}`} aria-label={t('cartAdd')} disabled={room.playlist.includes(id) || room.playlist.length >= 10} onClick={() => conn.host('queueAdd', { gameId: id })}>
                {room.playlist.includes(id) ? `✓ ${t('cartIn')}` : `＋ ${t('cartAddShort')}`}
              </button>
              <button className={`gamecard g-${id} ${room.gameId === id ? 'on' : ''}`} aria-pressed={room.gameId === id} onClick={() => conn.host('selectGame', { gameId: id })}>
                <b><span className="gicon">{GAME_ICONS[id]}</span>{tx(GAME_META[id].name)}</b>
                <span>{tx(GAME_META[id].desc)}</span>
                <span className="gains">🌱 {tx(GAME_PURPOSE[id].helps)}</span>
                <span className="purposetags"><ModeTag mode={GAME_PURPOSE[id].mode} /><span className="feel">💛 {tx(GAME_PURPOSE[id].feel)}</span></span>
                <span className="gamemeta">{t('aboutMin', GAME_MINUTES[id])} · {t('playersRange', GAME_META[id].minPlayers, GAME_META[id].maxPlayers)}</span>
                {GAME_META[id].humansOnly && <span className="humans">{t('humansOnly')}</span>}
              </button>
              </div>
            ))}
          </div>
        ))}
        {count === 0 && <p className="notice">{t('noMatch')}</p>}
      </div>
      <a className="link suggestlink" href="/scenes/" target="_blank" rel="noopener">🎯 {t('scenesPick')}</a>
      <a className="link suggestlink" href="/games/" target="_blank" rel="noopener">📚 {t('gamesAllTab', total)}</a>
      <button className="link suggestlink" onClick={() => setSuggest(true)}>💡 {t('suggestOpen')}</button>
      {suggest && <SuggestForm onClose={() => setSuggest(false)} />}
    </>
  );
}

/** 主持人可以選的每場時間（分鐘），和伺服器 TIMER_CHOICES 一致；0 = 不限時，最長 25。 */
const TIMER_CHOICES = [0, 3, 5, 10, 15, 20, 25];

function Countdown({ room }: { room: RoomView }) {
  const { t } = useT();
  const deadline = useMemo(() => Date.now() + (room.timer.leftMs ?? 0), [room]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(h);
  }, []);
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className={`countdown ${left <= 60 ? 'warn' : ''}`} role="timer" aria-label={t('timeLeft')}>
      ⏱ {t('timeLeft')} <b>{mm}:{ss}</b>
    </div>
  );
}

function GameOptions({ conn, room }: { conn: Conn; room: RoomView }) {
  const { t, tx } = useT();
  const opts = room.gameOptions;
  const set = (o: Record<string, unknown>) => conn.host('selectGame', { gameId: room.gameId, options: { ...opts, ...o } });
  const chips = (label: string, key: string, items: [string | number, string][], def: string | number) => (
    <div className="opts">
      <span className="muted">{label}</span>
      <div className="chips">
        {items.map(([v, l]) => (
          <button key={String(v)} className={`chip ${(opts[key] ?? def) === v ? 'on' : ''}`} onClick={() => set({ [key]: v })}>{l}</button>
        ))}
      </div>
    </div>
  );
  switch (room.gameId) {
    case 'commonGround':
      return chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15']], 5);
    case 'aiQuiz':
      return chips(t('optCategory'), 'category', [['all', t('optAll')], ...(['myth', 'can', 'privacy', 'scam'] as const).map((c): [string, string] => [c, tx(AI_CATEGORY_NAMES[c])])], 'all');
    case 'majority':
    case 'whoMost':
    case 'estimate':
    case 'pairs':
    case 'faith':
    case 'spectrum':
      return chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15']], 5);
    case 'caption':
      return chips(t('optRounds'), 'rounds', [[1, '1'], [3, '3'], [5, '5']], 3);
    case 'kidsPics':
      return (
        <>
          {chips(t('optKidsCat'), 'category', [['all', t('kmAllCats')], ...(Object.keys(KIDS_CAT_NAMES) as (keyof typeof KIDS_CAT_NAMES)[]).map((c): [string, string] => [c, tx(KIDS_CAT_NAMES[c])])], 'all')}
          {chips(t('optKidsMode'), 'mode', [['normal', t('kmNormal')], ['listen', t('kmListen')], ['say', t('kmSay')], ['both', t('kmBoth')]], 'normal')}
          {(room.gameOptions.mode ?? 'normal') !== 'normal' && <p className="hint">{t('kmNote')}</p>}
          {chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15']], 10)}
        </>
      );
    case 'speakPics':
      return (
        <>
          {chips(t('optSpeakCat'), 'category', [['all', t('kmAllCats')], ...(Object.keys(SPEAK_CAT_NAMES) as (keyof typeof SPEAK_CAT_NAMES)[]).map((c): [string, string] => [c, tx(SPEAK_CAT_NAMES[c])])], 'all')}
          {chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15']], 10)}
          <p className="hint">{t('spNote')}</p>
        </>
      );
    case 'jokes':
      return chips(t('optRounds'), 'rounds', [[3, '3'], [4, '4'], [6, '6']], 4);
    case 'listen':
      return chips(t('optRounds'), 'rounds', [[3, '3'], [5, '5'], [8, '8']], 5);
    case 'story':
      return chips(t('optLaps'), 'rounds', [[1, '1'], [2, '2'], [3, '3']], 2);
    case 'festQuiz':
      return (
        <>
          {chips(t('optPack'), 'pack', (['festival', 'bible'] as const).map((k): [string, string] => [k, tx(TRIVIA_PACK_NAMES[k])]), 'festival')}
          {chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15']], 8)}
        </>
      );
    case 'values':
      return (
        <>
          {chips(t('optDeck'), 'deck', [['general', t('deckGeneral')], ['church', t('deckChurch')]], 'general')}
          {chips(t('optPick'), 'pick', [[3, '3'], [5, '5']], 3)}
        </>
      );
    case 'praise':
      return (
        <>
          {chips(t('optDeck'), 'pack', (['general', 'church'] as const).map((k): [string, string] => [k, tx(PRAISE_PACK_NAMES[k])]), 'general')}
          {chips(t('optSpotlights'), 'rounds', [[3, '3'], [6, '6'], [12, t('optEveryone')]], 6)}
        </>
      );
    case 'gratitude':
      return (
        <>
          {chips(t('optPack'), 'pack', (['general', 'church'] as const).map((k): [string, string] => [k, tx(GRATITUDE_PACK_NAMES[k])]), 'general')}
          {chips(t('optRounds'), 'rounds', [[2, '2'], [3, '3'], [5, '5']], 3)}
        </>
      );
    case 'couple':
      return chips(t('optLevel'), 'level', [['light', t('levelLight')], ['deep', t('levelDeep')]], 'light');
    case 'heartCards':
      return (
        <>
          {chips(t('optLevel'), 'pack', [['light', t('levelLight')], ['deep', t('levelDeep')]], 'light')}
          {chips(t('optRounds'), 'rounds', [[3, '3'], [5, '5'], [8, '8']], 5)}
        </>
      );
    case 'love36':
      return chips(t('optStage'), 'pack', [['s1', t('stageN', 1)], ['s2', t('stageN', 2)], ['s3', t('stageN', 3)]], 's1');
    case 'timeMachine':
    case 'newYear':
    case 'lifeChoices':
    case 'loveConnect':
    case 'ourFuture':
      return chips(t('optRounds'), 'rounds', [[3, '3'], [5, '5'], [8, '8']], 5);
    case 'geoQuiz':
    case 'wordQuiz':
    case 'idiomQuiz':
    case 'animalQuiz':
    case 'emojiQuiz':
    case 'bibleWho':
    case 'bibleVerse':
    case 'classicalQuiz':
    case 'treasureQuiz':
    case 'logicQuiz':
      return chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15']], 10);
    case 'mathRush':
      return chips(t('optRounds'), 'rounds', [[5, '5'], [10, '10'], [15, '15'], [20, '20']], 10);
    case 'undercover':
    case 'hotPotato':
      return chips(t('optRounds'), 'rounds', [[1, '1'], [3, '3'], [5, '5']], 3);
    case 'taboo':
    case 'charades':
      return chips(t('optTurns'), 'rounds', [[1, '1'], [2, '2'], [3, '3']], 1);
    case 'auction':
      return (
        <>
          {chips(t('optDeck'), 'deck', [['life', t('deckLife')], ['love', t('deckLove')]], 'life')}
          {chips(t('optItems'), 'rounds', [[4, '4'], [6, '6'], [8, '8']], 6)}
        </>
      );
    case 'energyTower':
      return chips(t('optEtRounds'), 'rounds', [[6, '6'], [8, '8'], [10, '10']], 8);
    case 'tycoon':
      return chips(t('optTyRounds'), 'rounds', [[8, '8'], [12, '12'], [16, '16']], 12);
    case 'clueHunt':
      return (
        <>
          {chips(t('optDeck'), 'deck', (['general', 'family', 'christmas'] as const).map((k): [string, string] => [k, tx(CLUE_DECK_NAMES[k])]), 'general')}
          {chips(t('optRounds'), 'rounds', [[6, '6'], [8, '8'], [12, '12']], 8)}
        </>
      );
    case 'wheel':
      return chips(t('optPreset'), 'preset', [['questions', t('whPresetQuestions')], ['challenges', t('whPresetChallenges')], ['players', t('whPresetPlayers')]], 'questions');
    default:
      return null;
  }
}

function RoomBoard({ room }: { room: RoomView }) {
  const { t } = useT();
  if (!room.board.length) return null;
  return (
    <section className="card">
      <Ranking title={t('boardTitle')} board you={room.you} rows={room.board.map((r) => ({ id: r.id, name: r.name, isBot: r.isBot, score: r.points, rank: r.rank, wins: r.wins, games: r.games }))} />
      <p className="hint">{t('boardNote')}</p>
    </section>
  );
}

function ShareCard({ code, onProject }: { code: string; onProject: () => void }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/?room=${code}`;
  const text = t('inviteText', code, url);
  useEffect(() => {
    if (!copied) return;
    const h = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(h);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt(t('copyLink'), url);
    }
  };
  const canShare = typeof navigator.share === 'function';
  return (
    <section className="card share">
      <h2>{t('invite')}</h2>
      <div className="bigcode" aria-label={`${t('room')} ${code}`}>{code}</div>
      <div className="joinqr">
        <JoinQr code={code} size={180} />
        <p className="muted small">📱 {t('scanToJoin')}</p>
      </div>
      <p className="hint">{t('inviteHint')}</p>
      <div className="row wrap">
        <a className="btn line" href={`https://line.me/R/share?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{t('shareLine')}</a>
        <button className="btn ghost" onClick={copy}>{copied ? t('copied') : t('copyLink')}</button>
        {canShare && (
          <button className="btn ghost" onClick={() => navigator.share({ text, url }).catch(() => {})}>{t('shareMore')}</button>
        )}
        <button className="btn ghost" onClick={onProject}>📺 {t('projector')}</button>
      </div>
    </section>
  );
}

function Confirm({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  const { t } = useT();
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onNo}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <p>{text}</p>
        <div className="row">
          <button className="btn ghost" onClick={onNo} autoFocus>{t('no')}</button>
          <button className="btn primary" onClick={onYes}>{t('yes')}</button>
        </div>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 40" width="44" height="28" aria-hidden="true">
        <circle cx="22" cy="20" r="18" fill="var(--coral)" />
        <circle cx="42" cy="20" r="18" fill="var(--sun)" fillOpacity=".85" />
      </svg>
      <b>JoyTogether</b>
    </span>
  );
}

function HeroArt() {
  const people = [
    { x: 40, c: 'var(--coral)', h: 64 },
    { x: 100, c: 'var(--teal)', h: 74 },
    { x: 160, c: 'var(--sun)', h: 60 },
    { x: 220, c: 'var(--plum)', h: 70 },
    { x: 280, c: 'var(--coral)', h: 62 },
  ];
  return (
    <svg className="heroart" viewBox="0 0 320 120" aria-hidden="true">
      <ellipse cx="160" cy="112" rx="150" ry="8" fill="var(--shadow)" />
      {people.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${112 - p.h})`}>
          <rect x="-18" y="22" width="36" height={p.h - 22} rx="16" fill={p.c} />
          <circle cx="0" cy="12" r="13" fill={p.c} />
          <circle cx="-4" cy="10" r="1.8" fill="var(--ink)" />
          <circle cx="4" cy="10" r="1.8" fill="var(--ink)" />
          <path d="M-4 16 Q0 20 4 16" stroke="var(--ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M58 70 Q130 40 202 70" stroke="var(--ink)" strokeOpacity=".25" strokeWidth="2" fill="none" strokeDasharray="4 5" />
      <path d="M118 66 Q190 36 262 66" stroke="var(--ink)" strokeOpacity=".25" strokeWidth="2" fill="none" strokeDasharray="4 5" />
    </svg>
  );
}
