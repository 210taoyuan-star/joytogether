// 房間相簿：大合照、上傳、入鏡同意、審核狀態、我的相簿與管理者照片審核。
// 照片在瀏覽器先縮成長邊 1600px 的 JPEG（同時去掉定位資訊），伺服器再清一次並送審。
import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from './i18n.ts';
import type { Conn, RoomView } from './net.ts';

interface PhotoItem {
  id: string;
  kind: 'group' | 'upload';
  status: 'checking' | 'review' | 'ok' | 'blocked' | 'removed';
  uploaderName: string;
  createdAt: number;
  expiresAt: number;
  mine: boolean;
  reason?: string | null;
  roomCode?: string;
}

async function getJson<T>(path: string, headers: Record<string, string> = {}): Promise<T> {
  const r = await fetch(path, { credentials: 'same-origin', headers });
  const data = await r.json().catch(() => ({ code: 'server_error' }));
  if (!r.ok) throw new Error(typeof data.code === 'string' ? data.code : 'server_error');
  return data as T;
}

async function postJson(path: string, body: unknown, headers: Record<string, string> = {}): Promise<void> {
  const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  if (!r.ok) {
    const data = await r.json().catch(() => ({ code: 'server_error' }));
    throw new Error(typeof data.code === 'string' ? data.code : 'server_error');
  }
}

/** 縮圖並重新編碼成 JPEG：長邊最多 1600px；重新編碼會去掉 EXIF（含 GPS）。 */
export async function toJpeg(file: Blob, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('bad_photo'))), 'image/jpeg', 0.85));
}

export async function uploadPhoto(code: string, file: Blob, kind: 'group' | 'upload'): Promise<void> {
  const jpeg = await toJpeg(file);
  const r = await fetch(`/api/v1/rooms/${code}/photos?kind=${kind}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg });
  if (!r.ok) {
    const data = await r.json().catch(() => ({ code: 'server_error' }));
    throw new Error(typeof data.code === 'string' ? data.code : 'server_error');
  }
}

function StatusTag({ p }: { p: PhotoItem }) {
  const { t } = useT();
  if (p.status === 'ok') return null;
  return <span className={`phstatus ph-${p.status}`}>{p.status === 'blocked' ? t('photoBlocked') : t('photoChecking')}</span>;
}

function Grid({ items, onOpen }: { items: PhotoItem[]; onOpen: (p: PhotoItem) => void }) {
  const { t } = useT();
  if (items.length === 0) return <p className="notice">{t('albumEmpty')}</p>;
  return (
    <div className="phgrid">
      {items.map((p) => (
        <button key={p.id} className="phcell" onClick={() => onOpen(p)} aria-label={t('photoBy', p.uploaderName)}>
          <img src={`/api/v1/photos/${p.id}`} alt={t('photoBy', p.uploaderName)} loading="lazy" />
          {p.kind === 'group' && <span className="phkind">📸</span>}
          <StatusTag p={p} />
        </button>
      ))}
    </div>
  );
}

/**
 * 分享照片：支援系統分享的手機會跳出分享選單（LINE、WhatsApp、Messenger、Instagram、微信、Email、儲存到相簿等）；
 * 不支援時（例如部分 App 內建瀏覽器）打開大圖，讓使用者長按儲存或分享。
 */
async function sharePhoto(id: string, title: string): Promise<'shared' | 'opened'> {
  const url = `/api/v1/photos/${id}`;
  try {
    const blob = await fetch(url, { credentials: 'same-origin' }).then((r) => (r.ok ? r.blob() : null));
    if (blob) {
      const file = new File([blob], `joytogether-${id.slice(0, 8)}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return 'shared';
      }
    }
  } catch (x) {
    if (x instanceof DOMException && x.name === 'AbortError') return 'shared'; // 使用者自己取消分享
  }
  window.open(url, '_blank', 'noopener');
  return 'opened';
}

function Lightbox({ p, onClose, onRemoved }: { p: PhotoItem; onClose: () => void; onRemoved: () => void }) {
  const { t, terr } = useT();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const remove = async () => {
    try {
      await postJson(`/api/v1/photos/${p.id}/remove`, {});
      onRemoved();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    }
  };
  return (
    <div className="modal photobox" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <img src={`/api/v1/photos/${p.id}`} alt={t('photoBy', p.uploaderName)} />
        <p className="muted small">
          {t('photoBy', p.uploaderName)} · {new Date(p.createdAt).toLocaleString()} · {t('photoKeep', new Date(p.expiresAt).toLocaleString())}
        </p>
        <StatusTag p={p} />
        {err && <p className="formerr">{terr(err)}</p>}
        {hint && <p className="notice">{t('photoLongPress')}</p>}
        {ask ? (
          <div className="row">
            <span>{p.mine ? t('photoRemoveMine') : t('photoRemoveMe')}</span>
            <button className="btn ghost small" onClick={() => setAsk(false)}>{t('no')}</button>
            <button className="btn primary small" onClick={() => void remove()}>{t('yes')}</button>
          </div>
        ) : (
          <div className="row between">
            <button className="link danger" onClick={() => setAsk(true)}>{p.mine ? t('photoDelete') : t('photoHasMe')}</button>
            {p.status === 'ok' && (
              <button className="btn primary small" onClick={() => void sharePhoto(p.id, t('albumTitle')).then((r) => setHint(r === 'opened'))}>
                {t('photoShareLine')}
              </button>
            )}
            <button className="btn ghost small" onClick={onClose}>{t('close')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** 房間裡的相簿面板。 */
export function AlbumPanel({ conn, room, isHost, onClose }: { conn: Conn; room: RoomView; isHost: boolean; onClose: () => void }) {
  const { t, terr } = useT();
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [open, setOpen] = useState<PhotoItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const groupInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const me = room.players.find((p) => p.id === room.you);
  const humans = room.players.filter((p) => !p.isBot);
  const noShow = humans.filter((p) => p.photoOk === false);
  const waiting = humans.filter((p) => p.photoOk === null);

  const load = useCallback(() => {
    getJson<{ items: PhotoItem[] }>(`/api/v1/rooms/${room.code}/photos`).then((r) => setItems(r.items), (x) => setErr(x.message));
  }, [room.code]);
  useEffect(load, [load, room.photo.rev]);

  const send = async (f: File | undefined, kind: 'group' | 'upload') => {
    if (!f) return;
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      await uploadPhoto(room.code, f, kind);
      setNote(t('photoSent'));
      load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    } finally {
      setBusy(false);
      if (groupInput.current) groupInput.current.value = '';
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="albumtitle" onClick={onClose}>
      <div className="card album" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2 id="albumtitle">📷 {t('albumTitle')}</h2>
          <button className="link" onClick={onClose}>{t('close')}</button>
        </div>
        <p className="hint">{t('albumIntro')}</p>

        <div className="consent">
          <span>{t('consentQ')}</span>
          <div className="chips">
            <button className={`chip ${me?.photoOk === true ? 'on' : ''}`} onClick={() => conn.photoConsent(true)}>{t('consentYes')}</button>
            <button className={`chip ${me?.photoOk === false ? 'on' : ''}`} onClick={() => conn.photoConsent(false)}>{t('consentNo')}</button>
          </div>
        </div>
        {noShow.length > 0 && <p className="notice warnbox">🙈 {t('noShowList', noShow.map((p) => p.name).join('、'))}</p>}

        <input ref={groupInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void send(e.target.files?.[0], 'group')} />
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => void send(e.target.files?.[0], 'upload')} />
        <div className="row">
          {isHost && (
            <button className="btn primary" disabled={busy} onClick={() => { conn.host('photoCall'); groupInput.current?.click(); }}>
              📸 {t('groupPhoto')}
            </button>
          )}
          <button className="btn ghost" disabled={busy} onClick={() => fileInput.current?.click()}>⬆ {t('uploadPhoto')}</button>
        </div>
        {isHost && waiting.length > 0 && <p className="hint">{t('consentWaiting', waiting.map((p) => p.name).join('、'))}</p>}
        <p className="hint">{t('photoRules')}</p>
        {busy && <p className="hint">{t('photoUploading')}</p>}
        {note && <p className="notice ok" role="status">{note}</p>}
        {err && <p className="formerr" role="alert">{terr(err)}</p>}

        <Grid items={items} onOpen={setOpen} />
        {open && <Lightbox p={open} onClose={() => setOpen(null)} onRemoved={() => (setOpen(null), load())} />}
      </div>
    </div>
  );
}

/** 主持人喊「拍大合照」時，還沒回答的人會看到這個問題。 */
export function PhotoCallPrompt({ conn, room }: { conn: Conn; room: RoomView }) {
  const { t } = useT();
  const me = room.players.find((p) => p.id === room.you);
  const [seen, setSeen] = useState<number | null>(null);
  if (!room.photo.call || !me || me.photoOk !== null || seen === room.photo.call || room.hostId === room.you) return null;
  const answer = (ok: boolean) => {
    conn.photoConsent(ok);
    setSeen(room.photo.call);
  };
  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="card">
        <h2>📸 {t('photoCallTitle')}</h2>
        <p>{t('photoCallBody')}</p>
        <div className="row">
          <button className="btn ghost" onClick={() => answer(false)}>{t('consentNo')}</button>
          <button className="btn primary" onClick={() => answer(true)}>{t('consentYes')}</button>
        </div>
      </div>
    </div>
  );
}

/** 首頁「我的相簿」：還在保存期間（最多 1 天）的聚會照片。 */
export function MyAlbums() {
  const { t } = useT();
  const [albums, setAlbums] = useState<{ roomKey: string; roomCode: string; first: number; count: number; cover: string | null }[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [photo, setPhoto] = useState<PhotoItem | null>(null);
  const load = useCallback(() => void getJson<{ items: typeof albums }>('/api/v1/albums').then((r) => setAlbums(r.items), () => {}), []);
  useEffect(load, [load]);
  const openAlbum = useCallback((key: string) => {
    setOpen(key);
    void getJson<{ items: PhotoItem[] }>(`/api/v1/albums/${key}/photos`).then((r) => setItems(r.items), () => setItems([]));
  }, []);
  if (albums.length === 0) return null;
  return (
    <section className="card">
      <h2>📷 {t('myAlbums')}</h2>
      <p className="hint">{t('myAlbumsHint')}</p>
      <div className="albums">
        {albums.map((a) => (
          <button key={a.roomKey} className="albumcard" onClick={() => openAlbum(a.roomKey)}>
            {a.cover && <img src={`/api/v1/photos/${a.cover}`} alt="" loading="lazy" />}
            <span>{new Date(a.first).toLocaleDateString()} · {t('room')} {a.roomCode} · {t('photoCount', a.count)}</span>
          </button>
        ))}
      </div>
      {open && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setOpen(null)}>
          <div className="card album" onClick={(e) => e.stopPropagation()}>
            <div className="row between">
              <h2>📷 {t('albumTitle')}</h2>
              <button className="link" onClick={() => setOpen(null)}>{t('close')}</button>
            </div>
            <Grid items={items} onOpen={setPhoto} />
            {photo && <Lightbox p={photo} onClose={() => setPhoto(null)} onRemoved={() => (setPhoto(null), openAlbum(open), load())} />}
          </div>
        </div>
      )}
    </section>
  );
}

/** 管理者照片審核：圖片要帶管理者金鑰才能讀，所以先抓成本機網址再顯示。 */
export function AdminPhotos({ adminKey }: { adminKey: string }) {
  const { t, terr } = useT();
  const [status, setStatus] = useState<'review' | 'checking' | 'ok' | ''>('review');
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const headers = { 'x-admin-key': adminKey };
  const load = useCallback(async () => {
    try {
      const r = await getJson<{ items: PhotoItem[] }>(`/api/v1/admin/photos${status ? `?status=${status}` : ''}`, { 'x-admin-key': adminKey });
      setItems(r.items);
      const next: Record<string, string> = {};
      for (const p of r.items) {
        const b = await fetch(`/api/v1/admin/photos/${p.id}`, { headers: { 'x-admin-key': adminKey } }).then((x) => (x.ok ? x.blob() : null));
        if (b) next[p.id] = URL.createObjectURL(b);
      }
      setUrls((old) => (Object.values(old).forEach((u) => URL.revokeObjectURL(u)), next));
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    }
  }, [status, adminKey]);
  useEffect(() => void load(), [load]);
  const review = async (id: string, st: 'ok' | 'blocked') => {
    try {
      await postJson('/api/v1/admin/photos/review', { id, status: st }, headers);
      await load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'server_error');
    }
  };
  return (
    <>
      <div className="chips">
        {(['review', 'checking', 'ok', ''] as const).map((s) => (
          <button key={s || 'all'} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s ? t(`phst_${s}`) : t('adminAll')}</button>
        ))}
      </div>
      {err && <p className="formerr">{terr(err)}</p>}
      {items.length === 0 && <p className="notice">{t('adminNoPhotos')}</p>}
      <div className="phadmin">
        {items.map((p) => (
          <section key={p.id} className="card">
            {urls[p.id] && <img src={urls[p.id]} alt={t('photoBy', p.uploaderName)} />}
            <p className="muted small">{t('room')} {p.roomCode} · {p.uploaderName} · {new Date(p.createdAt).toLocaleString()}</p>
            {p.reason && p.reason !== 'manual' && <p className="hint">AI：{p.reason}</p>}
            <div className="row">
              <button className="btn primary small" onClick={() => void review(p.id, 'ok')}>{t('photoApprove')}</button>
              <button className="btn ghost small" onClick={() => void review(p.id, 'blocked')}>{t('photoReject')}</button>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
