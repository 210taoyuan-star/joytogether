import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n.ts';
import type { GameProps } from './common.ts';

interface WheelView {
  preset: 'questions' | 'challenges' | 'players' | 'custom';
  options: string[];
  lastSpin: { id: number; index: number } | null;
  history: { id: number; index: number }[];
  ended: boolean;
}

const COLORS = ['var(--coral)', 'var(--sun)', 'var(--teal)', 'var(--plum)', 'var(--sky)', 'var(--leaf)'];
const SPIN_MS = 3600;

function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p = (a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1} Z`;
}

export function Wheel({ view, isHost, act }: GameProps) {
  const v = view as WheelView;
  const { t } = useT();
  const n = v.options.length;
  const seg = 360 / n;
  const [rot, setRot] = useState(0);
  const [shown, setShown] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const lastId = useRef<number | null>(v.lastSpin?.id ?? null);

  // 新的轉盤結果：轉到該格中央停在指針下
  useEffect(() => {
    const s = v.lastSpin;
    if (!s) {
      lastId.current = null;
      setShown(null);
      return;
    }
    if (s.id === lastId.current) {
      setShown(s.index);
      return;
    }
    lastId.current = s.id;
    const target = (360 - (s.index * seg + seg / 2)) % 360;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setShown(null);
    setSpinning(true);
    setRot((r) => r + (reduce ? 0 : 360 * 5) + ((target - (r % 360) + 360) % 360));
    const h = setTimeout(() => {
      setSpinning(false);
      setShown(s.index);
    }, reduce ? 50 : SPIN_MS);
    return () => clearTimeout(h);
  }, [v.lastSpin?.id, seg]);

  const presets: [WheelView['preset'], string][] = [
    ['questions', t('whPresetQuestions')],
    ['challenges', t('whPresetChallenges')],
    ['players', t('whPresetPlayers')],
  ];

  return (
    <section className="game wheel">
      <div className="wheelbox">
        <div className="pointer" aria-hidden="true" />
        <svg viewBox="0 0 200 200" aria-hidden="true">
          {/* 旋轉 SVG 內的群組，不旋轉元素本身，避免手機上出現橫向捲動 */}
          <g className={`rotor ${spinning ? 'spinning' : ''}`} style={{ transform: `rotate(${rot}deg)` }}>
          {v.options.map((o, i) => {
            const a0 = (i * seg * Math.PI) / 180;
            const a1 = ((i + 1) * seg * Math.PI) / 180;
            const mid = i * seg + seg / 2;
            const label = [...o].length > 9 ? [...o].slice(0, 8).join('') + '…' : o;
            return (
              <g key={i}>
                <path d={arc(100, 100, 96, a0, a1)} fill={COLORS[i % COLORS.length]} stroke="var(--card)" strokeWidth="1.5" />
                <text x="100" y="100" transform={`rotate(${mid - 90} 100 100) translate(32 0)`} dominantBaseline="middle" className="slice">{label}</text>
              </g>
            );
          })}
          </g>
          <circle cx="100" cy="100" r="14" fill="var(--card)" stroke="var(--ink)" strokeOpacity=".15" />
        </svg>
      </div>

      <div className="result" aria-live="polite">
        {shown !== null && v.options[shown] !== undefined ? (
          <>
            <p className="muted">{t('whResult')}</p>
            <h2 className="landed">{v.options[shown]}</h2>
          </>
        ) : (
          !isHost && !spinning && <p className="muted">{t('whWait')}</p>
        )}
      </div>

      {isHost && !v.ended && (
        <div className="hostctl">
          <button className="btn primary big" disabled={spinning} onClick={() => act({ type: 'spin' })}>{t('whSpin')}</button>
          <div className="chips">
            {presets.map(([p, l]) => (
              <button key={p} className={`chip ${v.preset === p ? 'on' : ''}`} onClick={() => act({ type: 'setPreset', preset: p })}>{l}</button>
            ))}
            <button className={`chip ${v.preset === 'custom' || editing ? 'on' : ''}`} onClick={() => (setDraft(v.options.join('\n')), setEditing(true))}>{t('whEdit')}</button>
          </div>
          {editing && (
            <form
              className="editor"
              onSubmit={(e) => {
                e.preventDefault();
                act({ type: 'setOptions', options: draft.split('\n') });
                setEditing(false);
              }}
            >
              <label htmlFor="wheel-opts" className="muted">{t('whEditHint')}</label>
              <textarea id="wheel-opts" rows={6} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <div className="row">
                <button type="button" className="btn ghost" onClick={() => setEditing(false)}>{t('no')}</button>
                <button className="btn secondary">{t('whSave')}</button>
              </div>
            </form>
          )}
        </div>
      )}

      {v.history.length > 1 && (
        <div className="history">
          <h3>{t('whHistory')}</h3>
          <ol>
            {v.history.slice(1, 6).map((h) => (
              <li key={h.id}>{v.options[h.index] ?? '—'}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
