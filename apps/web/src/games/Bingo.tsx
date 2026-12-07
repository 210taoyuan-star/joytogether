// 歡樂賓果（找人賓果）畫面：點格子 → 選一位符合的人 → 格子填上名字。
import { useState } from 'react';
import type { Text } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import { Avatar } from '../Avatar.tsx';
import type { GameProps } from './common.ts';

interface BingoView {
  size: number;
  card: { text: Text; who: string | null }[] | null;
  lines: number;
  bingos: string[];
  progress: { pid: string; marked: number; lines: number }[];
  candidates: string[];
}

export function Bingo({ view, act, nameOf }: GameProps) {
  const v = view as BingoView;
  const { t, tx } = useT();
  const [cell, setCell] = useState<number | null>(null);
  const used = new Set((v.card ?? []).map((c) => c.who).filter(Boolean));
  const rank = [...v.progress].sort((a, b) => b.lines - a.lines || b.marked - a.marked);

  return (
    <section className="game bingo">
      {v.card ? (
        <>
          <p className="muted center">{t('bgHint')}</p>
          {v.lines > 0 && <p className="notice ok center">🎉 {t('bgYouBingo', v.lines)}</p>}
          <div className="bingogrid" style={{ gridTemplateColumns: `repeat(${v.size}, 1fr)` }}>
            {v.card.map((c, i) => (
              <button key={i} className={`bingocell ${c.who ? 'on' : ''}`} aria-pressed={!!c.who} onClick={() => setCell(i)}>
                <span>{tx(c.text)}</span>
                {c.who && <b>{nameOf(c.who)}</b>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="waitbox">{t('bgWatching')}</p>
      )}

      {v.bingos.length > 0 && (
        <div className="card">
          <h3>🏆 {t('bgWinners')}</h3>
          <ol className="savedlist">{v.bingos.map((id) => <li key={id}>{nameOf(id)}</li>)}</ol>
        </div>
      )}
      <div className="card">
        <h3>{t('bgProgress')}</h3>
        <ul className="prows">
          {rank.map((r) => (
            <li key={r.pid}>
              <b className="pnames">{nameOf(r.pid)}</b>
              <span className="pval">{t('bgCount', r.marked, r.lines)}</span>
            </li>
          ))}
        </ul>
      </div>

      {cell !== null && v.card && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setCell(null)}>
          <div className="card" onClick={(e) => e.stopPropagation()}>
            <h3>{tx(v.card[cell].text)}</h3>
            <p className="muted">{t('bgWho')}</p>
            <div className="pickers">
              {v.candidates.map((id) => {
                const taken = used.has(id) && v.card![cell].who !== id;
                return (
                  <button
                    key={id}
                    className={`picker ${v.card![cell].who === id ? 'on' : ''}`}
                    disabled={taken}
                    onClick={() => (act({ type: 'mark', cell, who: id }), setCell(null))}
                  >
                    <Avatar name={nameOf(id)} />
                    <span>{nameOf(id)}</span>
                    {taken && <small className="muted">{t('bgUsed')}</small>}
                  </button>
                );
              })}
            </div>
            <div className="row between">
              {v.card[cell].who && <button className="link danger" onClick={() => (act({ type: 'unmark', cell }), setCell(null))}>{t('bgClear')}</button>}
              <button className="link" onClick={() => setCell(null)}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
