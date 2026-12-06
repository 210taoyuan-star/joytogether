// 建議表單（玩家）與建議審核頁（管理者）。伺服器會先自動篩選，再進入審核。
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useT } from './i18n.ts';
import { AdminPhotos } from './Album.tsx';

type Kind = 'game' | 'content' | 'feature';
type Status = 'pending' | 'approved' | 'rejected' | 'done' | 'duplicate';
interface Suggestion {
  id: string;
  kind: Kind;
  title: string;
  body: string;
  players: string;
  category: string;
  status: Status;
  flags: string[];
  dupOf: string | null;
  note: string | null;
  createdAt: number;
  alsoAsked?: number;
}

const KINDS: Kind[] = ['game', 'content', 'feature'];
const PLAYERS = ['2', '3-6', '7-15', '16+', 'any'];
const CATS = ['icebreak', 'encourage', 'party', 'quiz', 'couple', 'other'] as const;
const STATUSES: Status[] = ['pending', 'approved', 'rejected', 'done', 'duplicate'];

async function call<T>(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const r = await fetch(path, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({ code: 'server_error' }));
  if (!r.ok) throw new Error(typeof data.code === 'string' ? data.code : 'server_error');
  return data as T;
}

export function SuggestForm({ onClose }: { onClose: () => void }) {
  const { t, terr } = useT();
  const [kind, setKind] = useState<Kind>('game');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [players, setPlayers] = useState('any');
  const [category, setCategory] = useState('party');
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Suggestion | null>(null);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<Suggestion[]>([]);
  const load = useCallback(() => void call<{ items: Suggestion[] }>('/api/v1/suggestions/mine').then((r) => setMine(r.items), () => {}), []);
  useEffect(load, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await call<Suggestion>('/api/v1/suggestions', { kind, title, body, players, category });
      setDone(r);
      setTitle('');
      setBody('');
      load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    } finally {
      setBusy(false);
    }
  };

  const chips = <T extends string>(items: T[], cur: string, set: (v: T) => void, label: (v: T) => string) => (
    <div className="chips">
      {items.map((v) => (
        <button type="button" key={v} className={`chip ${cur === v ? 'on' : ''}`} aria-pressed={cur === v} onClick={() => set(v)}>{label(v)}</button>
      ))}
    </div>
  );

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="sgtitle" onClick={onClose}>
      <div className="card suggest" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2 id="sgtitle">💡 {t('suggestTitle')}</h2>
          <button className="link" onClick={onClose}>{t('close')}</button>
        </div>
        <p className="hint">{t('suggestIntro')}</p>
        {done && (
          <div className="notice ok" role="status">
            {done.status === 'duplicate' ? (done.note ? t('suggestDupGame', done.note) : t('suggestDup')) : t('suggestThanks')}
            {done.flags.includes('brand') && <p className="hint">{t('suggestBrand')}</p>}
          </div>
        )}
        <form className="authform" onSubmit={submit}>
          <label>{t('suggestKind')}</label>
          {chips(KINDS, kind, setKind, (k) => t(`kind_${k}`))}
          <label htmlFor="sg-title">{t('suggestName')}</label>
          <input id="sg-title" value={title} maxLength={30} placeholder={t('suggestNamePh')} onChange={(e) => setTitle(e.target.value)} required />
          <label htmlFor="sg-body">{t('suggestBody')}</label>
          <textarea id="sg-body" value={body} maxLength={500} rows={5} placeholder={t('suggestBodyPh')} onChange={(e) => setBody(e.target.value)} required />
          <span className="muted small">{[...body].length}/500</span>
          <label>{t('suggestPlayers')}</label>
          {chips(PLAYERS, players, setPlayers, (p) => (p === 'any' ? t('players_any') : p))}
          <label>{t('suggestCategory')}</label>
          {chips([...CATS], category, setCategory, (c) => t(`cat_${c as (typeof CATS)[number]}`))}
          <p className="hint">{t('suggestRules')}</p>
          {err && <p className="formerr" role="alert">{terr(err)}</p>}
          <button className="btn primary" disabled={busy}>{t('suggestSend')}</button>
        </form>
        {mine.length > 0 && (
          <>
            <h3>{t('mySuggestions')}</h3>
            <ul className="suggestlist">
              {mine.map((s) => (
                <li key={s.id}>
                  <span className={`tag st-${s.status}`}>{t(`status_${s.status}`)}</span> <b>{s.title}</b>
                  {s.note && s.status !== 'duplicate' && <p className="hint">{s.note}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/** 管理者審核頁：網址加上 #admin。金鑰只存在這個分頁（sessionStorage）。 */
export function AdminPage() {
  const { t, terr } = useT();
  const [key, setKey] = useState(() => sessionStorage.getItem('joy.admin') ?? '');
  const [ok, setOk] = useState(false);
  const [status, setStatus] = useState<Status | ''>('pending');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<'suggest' | 'photos'>('suggest');

  const load = useCallback(async () => {
    try {
      const r = await call<{ items: Suggestion[] }>(`/api/v1/admin/suggestions${status ? `?status=${status}` : ''}`, undefined, { 'x-admin-key': key });
      setItems(r.items);
      setOk(true);
      setErr(null);
      sessionStorage.setItem('joy.admin', key);
    } catch (x) {
      setOk(false);
      setErr(x instanceof Error ? x.message : 'server_error');
    }
  }, [key, status]);
  useEffect(() => {
    if (ok) void load();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const review = async (id: string, st: Status) => {
    try {
      await call('/api/v1/admin/suggestions/review', { id, status: st, note: notes[id] ?? '' }, { 'x-admin-key': key });
      await load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    }
  };

  return (
    <main className="home admin">
      <header className="topbar">
        <h1>{t('adminTitle')}</h1>
        <a className="link" href="/">{t('adminBack')}</a>
      </header>
      {!ok && (
        <form className="card form" onSubmit={(e) => (e.preventDefault(), void load())}>
          <label htmlFor="adm-key">{t('adminKey')}</label>
          <input id="adm-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
          <button className="btn primary">{t('adminEnter')}</button>
        </form>
      )}
      {err && <p className="formerr" role="alert">{terr(err)}</p>}
      {ok && (
        <div className="chips tabs">
          <button className={`chip ${tab === 'suggest' ? 'on' : ''}`} onClick={() => setTab('suggest')}>💡 {t('adminTabSuggest')}</button>
          <button className={`chip ${tab === 'photos' ? 'on' : ''}`} onClick={() => setTab('photos')}>📷 {t('adminTabPhotos')}</button>
        </div>
      )}
      {ok && tab === 'photos' && <AdminPhotos adminKey={key} />}
      {ok && tab === 'suggest' && (
        <>
          <div className="chips">
            <button className={`chip ${status === '' ? 'on' : ''}`} onClick={() => setStatus('')}>{t('adminAll')}</button>
            {STATUSES.map((s) => (
              <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{t(`status_${s}`)}</button>
            ))}
          </div>
          {items.length === 0 && <p className="notice">{t('adminEmpty')}</p>}
          {items.map((s) => (
            <section key={s.id} className="card suggestcard">
              <div className="row between">
                <b>{s.title}</b>
                <span className={`tag st-${s.status}`}>{t(`status_${s.status}`)}</span>
              </div>
              <p className="muted small">
                {t(`kind_${s.kind}`)} · {t(`cat_${s.category as (typeof CATS)[number]}`)} · {s.players === 'any' ? t('players_any') : s.players} · {new Date(s.createdAt).toLocaleString()}
                {!!s.alsoAsked && <> · <b>{t('adminAlso', s.alsoAsked)}</b></>}
              </p>
              {s.flags.includes('brand') && <p className="tag warn">⚠ {t('flag_brand')}</p>}
              <p className="sgbody">{s.body}</p>
              {s.note && <p className="hint">{s.note}</p>}
              {s.status !== 'duplicate' && (
                <>
                  <input value={notes[s.id] ?? ''} maxLength={200} placeholder={t('adminNotePh')} onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))} />
                  <div className="row">
                    <button className="btn primary small" onClick={() => void review(s.id, 'approved')}>{t('adminApprove')}</button>
                    <button className="btn ghost small" onClick={() => void review(s.id, 'rejected')}>{t('adminReject')}</button>
                    <button className="btn ghost small" onClick={() => void review(s.id, 'done')}>{t('adminDone')}</button>
                  </div>
                </>
              )}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
