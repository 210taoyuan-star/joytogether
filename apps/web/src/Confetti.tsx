// 遊戲結束時撒彩帶：彩色紙片混著小圖樣從上往下飄，約 4 秒後自己消失。系統設定「減少動態效果」時不顯示。
import { useEffect, useMemo, useState } from 'react';
import { CONFETTI_ICONS } from '../../../packages/game-rules/src/client.ts';

const COLORS = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#b388eb', '#ff9f1c'];

export function Confetti({ icon }: { icon?: string }) {
  const [on, setOn] = useState(true);
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bits = useMemo(
    () =>
      Array.from({ length: 56 }, (_, i) => {
        const emoji = i % 5 === 0 ? (i % 10 === 0 && icon ? icon : CONFETTI_ICONS[i % CONFETTI_ICONS.length]) : null;
        return {
          emoji,
          left: Math.random() * 100,
          delay: Math.random() * 0.9,
          dur: 2.4 + Math.random() * 1.6,
          drift: (Math.random() - 0.5) * 120,
          spin: (Math.random() - 0.5) * 900,
          color: COLORS[i % COLORS.length],
          w: 6 + Math.random() * 6,
        };
      }),
    [icon],
  );
  useEffect(() => {
    const h = setTimeout(() => setOn(false), 4600);
    return () => clearTimeout(h);
  }, []);
  if (!on || reduce) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          className={b.emoji ? 'cf emoji' : 'cf'}
          style={{
            left: `${b.left}%`,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.dur}s`,
            background: b.emoji ? undefined : b.color,
            width: b.emoji ? undefined : b.w,
            height: b.emoji ? undefined : b.w * 1.6,
            ['--drift' as string]: `${b.drift}px`,
            ['--spin' as string]: `${b.spin}deg`,
          }}
        >
          {b.emoji}
        </span>
      ))}
    </div>
  );
}
