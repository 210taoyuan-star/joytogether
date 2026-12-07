// 加入房間的 QR 碼，以及給投影機／大電視用的全螢幕邀請頁：品牌、標語、超大 QR 碼、房號、即時加入人數。
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { GAME_META, GAME_ICONS } from '../../../packages/game-rules/src/client.ts';
import type { RoomView } from './net.ts';
import { useT } from './i18n.ts';
import { Avatar } from './Avatar.tsx';

export const joinUrl = (code: string) => `${location.origin}/?room=${code}`;

export function JoinQr({ code, size = 200, className = 'qr' }: { code: string; size?: number; className?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(joinUrl(code), { margin: 1, width: Math.max(size * 2, 400), color: { dark: '#2b2230', light: '#ffffff' } }).then((d) => live && setSrc(d));
    return () => void (live = false);
  }, [code, size]);
  return src ? <img className={className} src={src} alt={`QR ${code}`} width={size} height={size} /> : <div className={className} style={{ width: size, height: size }} />;
}

export function BigScreen({ room, onClose }: { room: RoomView; onClose: () => void }) {
  const { t, tx } = useT();
  const humans = room.players.filter((p) => !p.isBot);
  const host = new URL(joinUrl(room.code)).host;
  useEffect(() => {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);
  return (
    <div className="bigscreen" role="dialog" aria-modal="true" aria-label={t('bsTitle')}>
      <button className="bsclose" onClick={onClose} aria-label={t('close')}>✕</button>
      <div className="bsleft">
        <div className="bsbrand">
          <svg viewBox="0 0 64 40" aria-hidden="true"><circle cx="22" cy="20" r="18" fill="var(--coral)" /><circle cx="42" cy="20" r="18" fill="var(--sun)" fillOpacity=".85" /></svg>
          <b>JoyTogether</b>
          <span>{t('bsBrandSub')}</span>
        </div>
        <h1 className="bsslogan">{t('bsSlogan')}</h1>
        <p className="bssub">{t('bsSub')}</p>
        <div className="bscode">
          <span>{t('bsOrEnter', host)}</span>
          <b>{room.code}</b>
        </div>
        <div className="bsgame">
          {t('bsNow')} <span>{GAME_ICONS[room.gameId]}</span> <b>{tx(GAME_META[room.gameId].name)}</b>
        </div>
      </div>
      <div className="bsright">
        <div className="bsqrbox">
          <JoinQr code={room.code} size={520} className="bsqr" />
          <p>📱 {t('bsScan')}</p>
        </div>
        <div className="bsjoined">
          <b key={humans.length} className="bscount">{t('bsJoined', humans.length)}</b>
          <div className="bsfaces">
            {humans.slice(-18).map((p) => (
              <span key={p.id} className="bsface"><Avatar name={p.name} /><small>{p.name}</small></span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
