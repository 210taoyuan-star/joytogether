// 簽到出席與電腦抽獎。
// 簽到：進房就算出席；主持人需要時才打開「現場驗證」，要輸入螢幕上每 30 秒換一次的驗證碼（或掃 QR 碼）才算在現場。
// 抽獎：伺服器用加密等級亂數抽出，結果大家同時看到並留下紀錄；只做免費參加的抽獎。
import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useT } from './i18n.ts';
import type { Conn, RoomView } from './net.ts';

/** 用 QR 碼或連結進來的人，網址上的驗證碼先存起來，進房後自動送出。 */
export const PENDING_VERIFY = 'joy.verify';

function downloadCsv(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const text = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const fmt = (t: number) => new Date(t).toLocaleString();

function QrImage({ url }: { url: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(url, { margin: 1, width: 240 }).then((d) => live && setSrc(d));
    return () => {
      live = false;
    };
  }, [url]);
  return src ? <img className="qr" src={src} alt="QR" width={200} height={200} /> : <div className="qr" />;
}

/** 主持人螢幕上的驗證碼：倒數到換碼。 */
function VerifyCode({ room }: { room: RoomView }) {
  const { t } = useT();
  const v = room.attendance.verify;
  const deadline = useMemo(() => Date.now() + (v.leftMs ?? 0), [room]); // eslint-disable-line react-hooks/exhaustive-deps
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(h);
  }, []);
  if (!v.code) return null;
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  const url = `${location.origin}/?room=${room.code}&v=${v.code}`;
  return (
    <div className="verifybox">
      <p className="muted small">{t('verifyShow')}</p>
      <div className="row center">
        <QrImage url={url} />
        <div>
          <div className="bigcode">{v.code}</div>
          <p className="muted small">{t('verifyLeft', left)}</p>
        </div>
      </div>
    </div>
  );
}

export function AttendancePanel({ conn, room, isHost, onClose }: { conn: Conn; room: RoomView; isHost: boolean; onClose: () => void }) {
  const { t, terr } = useT();
  const a = room.attendance;
  const [name, setName] = useState(a.eventName);
  const [code, setCode] = useState('');
  const [history, setHistory] = useState(false);

  const exportNow = () =>
    downloadCsv(`${a.eventName || t('attendTitle')}-${room.code}.csv`, [
      [t('csvName'), t('csvTime'), t('csvVerified'), t('csvHere')],
      ...(a.list ?? []).map((c) => [c.name, fmt(c.at), c.verified ? '✓' : '', c.here ? '✓' : '']),
    ]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="attendtitle" onClick={onClose}>
      <div className="card attend" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2 id="attendtitle">✅ {t('attendTitle')}</h2>
          <button className="link" onClick={onClose}>{t('close')}</button>
        </div>

        <div className="stats">
          <div><b>{a.total}</b><span>{t('statCheckedIn')}</span></div>
          {a.verify.on && <div><b>{a.verified}</b><span>{t('statVerified')}</span></div>}
          <div><b>{a.present}</b><span>{t('statHere')}</span></div>
        </div>

        {isHost ? (
          <>
            <label htmlFor="evname">{t('eventName')}</label>
            <input id="evname" value={name} maxLength={20} placeholder={t('eventNamePh')} onChange={(e) => setName(e.target.value)} onBlur={() => name !== a.eventName && conn.host('eventName', { name })} />

            <div className="consent">
              <span>{t('verifyMode')}</span>
              <div className="chips">
                <button className={`chip ${!a.verify.on ? 'on' : ''}`} onClick={() => conn.host('verifyMode', { on: false })}>{t('verifyOff')}</button>
                <button className={`chip ${a.verify.on ? 'on' : ''}`} onClick={() => conn.host('verifyMode', { on: true })}>{t('verifyOn')}</button>
              </div>
            </div>
            <p className="hint">{a.verify.on ? t('verifyOnHint') : t('verifyOffHint')}</p>
            {a.verify.on && <VerifyCode room={room} />}

            <ul className="attendlist">
              {(a.list ?? []).map((c, i) => (
                <li key={c.pid}>
                  <span className="num">{i + 1}</span>
                  <span className="pname">{c.name}</span>
                  <span className="muted small">{new Date(c.at).toLocaleTimeString()}</span>
                  {a.verify.on && (c.verified ? <span className="tag ok">✓ {t('tagVerified')}</span> : <span className="tag">{t('tagUnverified')}</span>)}
                  {!c.here && <span className="tag">{t('tagLeft')}</span>}
                  {a.verify.on && c.verified && c.pid !== room.hostId && (
                    <button className="link danger" onClick={() => conn.host('unverify', { playerId: c.pid })}>{t('unverify')}</button>
                  )}
                </li>
              ))}
            </ul>
            <div className="row">
              <button className="btn ghost small" onClick={exportNow}>⬇ {t('exportCsv')}</button>
              <button className="btn ghost small" onClick={() => setHistory(true)}>📈 {t('attendHistory')}</button>
            </div>
          </>
        ) : (
          <>
            {a.myNo && <p className="notice ok">{t('youAreNo', a.myNo)}</p>}
            {a.verify.on && !a.myVerified && (
              <form className="row" onSubmit={(e) => (e.preventDefault(), conn.verifyCode(code), setCode(''))}>
                <input inputMode="numeric" pattern="[0-9]*" maxLength={4} value={code} placeholder={t('verifyPh')} aria-label={t('verifyPh')} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} />
                <button className="btn primary" disabled={code.length !== 4}>{t('verifySend')}</button>
              </form>
            )}
            {a.verify.on && a.myVerified && <p className="notice ok">✓ {t('verifiedOk')}</p>}
          </>
        )}
        {conn.error === 'bad_verify_code' || conn.error === 'too_many_tries' ? <p className="formerr">{terr(conn.error)}</p> : null}
        {history && <AttendanceHistory onClose={() => setHistory(false)} />}
      </div>
    </div>
  );
}

/** 主持人的出席歷史：同名聚會（例如每週小組）可以看出席變化，並匯出每一場名單。 */
function AttendanceHistory({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const [items, setItems] = useState<{ roomKey: string; eventName: string; date: number; total: number; verified: number }[] | null>(null);
  useEffect(() => {
    void fetch('/api/v1/attendance', { credentials: 'same-origin' })
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []), () => setItems([]));
  }, []);
  const max = Math.max(1, ...(items ?? []).map((i) => i.total));
  const exportOne = async (key: string, label: string) => {
    const d = await fetch(`/api/v1/attendance/${encodeURIComponent(key)}`, { credentials: 'same-origin' }).then((r) => r.json());
    downloadCsv(`${label}.csv`, [[t('csvName'), t('csvTime'), t('csvVerified')], ...(d.items ?? []).map((c: { name: string; at: number; verified: boolean }) => [c.name, fmt(c.at), c.verified ? '✓' : ''])]);
  };
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="card attend" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2>📈 {t('attendHistory')}</h2>
          <button className="link" onClick={onClose}>{t('close')}</button>
        </div>
        {items && items.length === 0 && <p className="notice">{t('noHistory')}</p>}
        <ul className="histlist">
          {(items ?? []).map((i) => {
            const label = `${i.eventName || t('attendTitle')} ${new Date(i.date).toLocaleDateString()}`;
            return (
              <li key={i.roomKey}>
                <div className="row between">
                  <span><b>{i.eventName || '—'}</b> <span className="muted small">{fmt(i.date)}</span></span>
                  <button className="link" onClick={() => void exportOne(i.roomKey, label)}>⬇ CSV</button>
                </div>
                <div className="bar" aria-label={t('histCount', i.total)}>
                  <span style={{ width: `${(i.total / max) * 100}%` }} />
                </div>
                <span className="muted small">{t('histCount', i.total)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** 開了現場驗證、自己還沒驗證時，房間上方的提醒條。 */
export function VerifyBanner({ room, onOpen }: { room: RoomView; onOpen: () => void }) {
  const { t } = useT();
  if (!room.attendance.verify.on || room.attendance.myVerified || room.hostId === room.you) return null;
  return (
    <button className="notice warnbox banner" onClick={onOpen}>
      ✅ {t('verifyBanner')}
    </button>
  );
}

/** 用 QR 碼進來的人：進房後自動送出網址上的驗證碼。 */
export function useAutoVerify(conn: Conn, room: RoomView) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !room.attendance.verify.on || room.attendance.myVerified) return;
    let v: string | null = null;
    try {
      v = sessionStorage.getItem(PENDING_VERIFY);
    } catch {
      /* ignore */
    }
    if (!v) return;
    sent.current = true;
    try {
      sessionStorage.removeItem(PENDING_VERIFY);
    } catch {
      /* ignore */
    }
    conn.verifyCode(v);
  }, [conn, room]);
}

/* ---------------- 電腦抽獎 ---------------- */

export function DrawPanel({ conn, room, isHost, onClose }: { conn: Conn; room: RoomView; isHost: boolean; onClose: () => void }) {
  const { t } = useT();
  const [prize, setPrize] = useState('');
  const [count, setCount] = useState(1);
  const [onlyPresent, setOnlyPresent] = useState(true);
  const [noRepeat, setNoRepeat] = useState(true);
  const [includeHost, setIncludeHost] = useState(false);
  const chip = (on: boolean, label: string, f: () => void) => (
    <button className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={f}>{label}</button>
  );
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="drawtitle" onClick={onClose}>
      <div className="card attend" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2 id="drawtitle">🎁 {t('drawTitle')}</h2>
          <button className="link" onClick={onClose}>{t('close')}</button>
        </div>
        {isHost ? (
          <>
            <label htmlFor="prize">{t('prizeName')}</label>
            <input id="prize" value={prize} maxLength={20} placeholder={t('prizePh')} onChange={(e) => setPrize(e.target.value)} />
            <label>{t('winnerCount')}</label>
            <div className="chips">{[1, 2, 3, 5, 10].map((n) => chip(count === n, t('peopleN', n), () => setCount(n)))}</div>
            <div className="chips">
              {chip(onlyPresent, t('drawOnlyHere'), () => setOnlyPresent(!onlyPresent))}
              {chip(noRepeat, t('drawNoRepeat'), () => setNoRepeat(!noRepeat))}
              {chip(includeHost, t('drawIncludeHost'), () => setIncludeHost(!includeHost))}
            </div>
            <p className="hint">{room.attendance.verify.on ? t('drawVerifiedOnly') : ''} {t('drawFair')}</p>
            <button className="btn primary big" onClick={() => conn.host('draw', { prize, count, onlyPresent, noRepeat, includeHost })}>🎲 {t('drawStart')}</button>
          </>
        ) : (
          <p className="hint">{t('drawWait')}</p>
        )}
        {room.draws.length > 0 && (
          <>
            <h3>{t('drawHistory')}</h3>
            <ul className="histlist">
              {[...room.draws].reverse().map((d) => (
                <li key={d.no}>
                  <b>#{d.no} {d.prize || t('drawNoPrize')}</b> <span className="muted small">{new Date(d.at).toLocaleTimeString()} · {t('drawPool', d.poolSize)}</span>
                  <div>{d.winners.map((w) => w.name).join('、')}</div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/** 新的抽獎結果：大家的畫面同時跑名字動畫，再揭曉得獎者。 */
export function DrawReveal({ room }: { room: RoomView }) {
  const { t } = useT();
  const last = room.draws.at(-1);
  const shown = useRef<number>(last?.no ?? 0); // 剛進房時不重播舊的抽獎
  const [phase, setPhase] = useState<'spin' | 'done' | null>(null);
  const [tick, setTick] = useState(0);
  const names = last?.pool?.length ? last.pool : [];
  const no = last?.no ?? 0;
  useEffect(() => {
    if (!no || no === shown.current) return;
    shown.current = no;
    setPhase('spin');
    const spin = setInterval(() => setTick((x) => x + 1), 90);
    const stop = setTimeout(() => {
      clearInterval(spin);
      setPhase('done');
    }, 2600);
    return () => {
      clearInterval(spin);
      clearTimeout(stop);
    };
  }, [no]);
  if (!phase || !last) return null;
  const me = last.winners.some((w) => w.pid === room.you);
  return (
    <div className="modal drawreveal" role="dialog" aria-modal="true" aria-live="assertive" onClick={() => phase === 'done' && setPhase(null)}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <p className="muted">🎁 {last.prize || t('drawNoPrize')}</p>
        {phase === 'spin' ? (
          <div className="spinname">{names.length ? names[tick % names.length] : '…'}</div>
        ) : (
          <>
            <h2>🎉 {t('drawWinners')}</h2>
            <ul className="winners">
              {last.winners.map((w) => (
                <li key={w.pid}>{w.name}</li>
              ))}
            </ul>
            {me && <p className="notice ok">{t('drawYouWon')}</p>}
            <button className="btn primary" onClick={() => setPhase(null)}>{t('close')}</button>
          </>
        )}
      </div>
    </div>
  );
}
