// 結算分享卡：畫成 1080×1920 的直式圖片（適合 IG 限動、LINE 群組），可以直接分享或存圖。
// 卡片底部帶「下次換你當主揪」與網址、QR 碼，讓看到的人知道去哪裡玩。
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { GAME_META, GAME_ICONS } from '../../../packages/game-rules/src/client.ts';
import type { RoomView } from './net.ts';
import { useT } from './i18n.ts';

const W = 1080;
const H = 1920;

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const fit = (g: CanvasRenderingContext2D, text: string, max: number) => {
  let t = text;
  while (g.measureText(t).width > max && t.length > 1) t = t.slice(0, -1);
  return t === text ? t : `${t.slice(0, -1)}…`;
};

async function draw(canvas: HTMLCanvasElement, room: RoomView, L: { title: string; you: string | null; mvp: string; cta: string; date: string; event: string; pts: (n: number) => string }) {
  const g = canvas.getContext('2d')!;
  const r = room.lastResult!;
  const font = (w: number, px: number) => `${w} ${px}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`;
  // 背景
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#3b2346');
  bg.addColorStop(1, '#1d1530');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  for (const [x, y, rad, c] of [[160, 260, 420, '#ff8a6b55'], [940, 1500, 480, '#ffc94d44'], [900, 300, 220, '#4cc9f033']] as const) {
    const rg = g.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, c);
    rg.addColorStop(1, '#0000');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  }
  // 品牌
  g.fillStyle = '#ff6b5a';
  g.beginPath(); g.arc(120, 140, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffc94dd9';
  g.beginPath(); g.arc(166, 140, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.font = font(800, 56);
  g.textBaseline = 'middle';
  g.fillText('JoyTogether', 240, 142);
  g.font = font(500, 32);
  g.globalAlpha = 0.75;
  g.textAlign = 'right';
  g.fillText(L.date, W - 80, 142);
  g.textAlign = 'left';
  g.globalAlpha = 1;
  // 遊戲名
  g.textAlign = 'center';
  g.font = font(400, 150);
  g.fillText(GAME_ICONS[r.gameId], W / 2, 380);
  g.font = font(900, 84);
  g.fillText(fit(g, L.title, W - 160), W / 2, 530);
  if (L.event) {
    g.font = font(500, 40);
    g.globalAlpha = 0.85;
    g.fillText(fit(g, L.event, W - 200), W / 2, 610);
    g.globalAlpha = 1;
  }
  // 頒獎台：前三名
  const top = r.rows.slice(0, 3);
  const podium = [
    { i: 1, x: 220, h: 260, c: '#c0c8d8' },
    { i: 0, x: 540, h: 360, c: '#ffd166' },
    { i: 2, x: 860, h: 200, c: '#e0a46b' },
  ];
  const base = 1120;
  for (const p of podium) {
    const row = top[p.i];
    if (!row) continue;
    g.fillStyle = p.c;
    roundRect(g, p.x - 140, base - p.h, 280, p.h, 24);
    g.fill();
    g.fillStyle = '#2b2230';
    g.font = font(900, 110);
    g.fillText(String(row.rank), p.x, base - p.h + 90);
    g.font = font(700, 36);
    g.fillText(L.pts(row.score), p.x, base - p.h + 180);
    g.fillStyle = '#fff';
    g.font = font(800, 48);
    g.fillText(fit(g, row.name, 300), p.x, base - p.h - 50);
    if (p.i === 0) {
      g.font = font(400, 90);
      g.fillText('👑', p.x, base - p.h - 140);
    }
  }
  // MVP 與自己的名次
  g.fillStyle = '#ffffff1f';
  roundRect(g, 80, 1180, W - 160, 230, 32);
  g.fill();
  g.fillStyle = '#ffd166';
  g.font = font(800, 54);
  g.fillText(fit(g, L.mvp, W - 220), W / 2, 1255);
  if (L.you) {
    g.fillStyle = '#fff';
    g.font = font(600, 42);
    g.fillText(fit(g, L.you, W - 220), W / 2, 1345);
  }
  // 底部：下次換你當主揪 + QR
  const url = location.origin;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 300 });
  const img = new Image();
  await new Promise<void>((ok) => ((img.onload = () => ok()), (img.onerror = () => ok()), (img.src = qr)));
  g.fillStyle = '#fff';
  roundRect(g, 80, 1480, W - 160, 360, 36);
  g.fill();
  g.drawImage(img, 120, 1520, 280, 280);
  g.textAlign = 'left';
  g.fillStyle = '#2b2230';
  g.font = font(900, 50);
  const [a, b] = L.cta.split('\n');
  g.fillText(fit(g, a, 560), 440, 1600);
  g.font = font(600, 38);
  g.fillStyle = '#e0503f';
  g.fillText(fit(g, b ?? '', 560), 440, 1680);
  g.fillStyle = '#6d6474';
  g.font = font(600, 34);
  g.fillText(fit(g, new URL(url).host, 560), 440, 1750);
  g.textAlign = 'center';
}

export function ShareResult({ room, onClose }: { room: RoomView; onClose: () => void }) {
  const { t, tx, lang } = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState('');
  const [blob, setBlob] = useState<Blob | null>(null);
  const r = room.lastResult;
  useEffect(() => {
    if (!r || !ref.current) return;
    const me = r.rows.find((x) => x.id === room.you);
    const mvp = r.rows[0];
    const L = {
      title: tx(GAME_META[r.gameId].name),
      you: me ? t('srYou', me.rank, r.rows.length) : null,
      mvp: t('srMvp', mvp.name),
      cta: t('srCta'),
      date: new Date(r.at).toLocaleDateString(lang === 'en' ? 'en' : 'zh-TW'),
      event: room.attendance.eventName,
      pts: (n: number) => t('rkPoints', n),
    };
    let live = true;
    void document.fonts?.ready.then(() => draw(ref.current!, room, L)).then(() => {
      ref.current!.toBlob((b) => {
        if (!live || !b) return;
        setBlob(b);
        setUrl(URL.createObjectURL(b));
      }, 'image/png');
    });
    return () => void (live = false);
  }, [r?.at, lang]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  if (!r) return null;
  const file = blob && new File([blob], 'joytogether.png', { type: 'image/png' });
  const canShareFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="card srcard" onClick={(e) => e.stopPropagation()}>
        <h3>📸 {t('srTitle')}</h3>
        <canvas ref={ref} width={W} height={H} className="srcanvas" aria-label={t('srTitle')} />
        <p className="muted small center">{t('srHint')}</p>
        <div className="row wrap center-row">
          {canShareFile && <button className="btn primary" onClick={() => navigator.share({ files: [file!], text: t('srShareText', location.origin) }).catch(() => {})}>{t('srShare')}</button>}
          {url && <a className="btn ghost" href={url} download="joytogether.png">{t('srSave')}</a>}
          <button className="btn ghost" onClick={onClose}>{t('close')}</button>
        </div>
      </div>
    </div>
  );
}
