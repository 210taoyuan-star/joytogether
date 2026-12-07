// 通用遊戲畫面：所有建在分段回合引擎上的遊戲都用這一個元件，畫面內容完全由伺服器的 view 決定。
import { useState, type FormEvent } from 'react';
import type { Block, Input, Label, StagedView } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import { Avatar } from '../Avatar.tsx';
import type { GameProps } from './common.ts';
import { Ranking } from './Ranking.tsx';

export function PartyGame({ view, room, isHost, act, nameOf }: GameProps) {
  const v = view as StagedView;
  const { t, tx } = useT();
  const L = (x: Label | null | undefined) => (x == null ? '' : typeof x === 'string' ? x : tx(x).replaceAll('{p}', nameOf(v.focus)));
  const isBot = (id: string) => room.players.find((p) => p.id === id)?.isBot ?? false;
  const submit = (value: unknown) => act({ type: 'submit', value });
  const ctx = { L, nameOf, isBot, you: room.you };

  if (v.phase === 'summary') {
    return (
      <section className="game party">
        <h2 className="center">{t('ptResults')}</h2>
        <Blocks blocks={v.summary ?? []} {...ctx} />
      </section>
    );
  }

  const stepKey = `${v.progress?.i ?? ''}|${L(v.title)}|${L(v.prompt)}|${v.focus ?? ''}|${v.input?.kind ?? ''}`;
  return (
    <section className="game party">
      {v.progress && <p className="progress">{t('rdProgress', v.progress.i, v.progress.n)}</p>}
      {v.title && <p className="ptitle">{L(v.title)}</p>}
      {v.prompt && <h2 className="question">{L(v.prompt)}</h2>}
      {v.context.length > 0 && <Blocks blocks={v.context} {...ctx} />}

      {v.phase === 'input' ? (
        <>
          {v.input ? <InputArea key={stepKey} input={v.input} submit={submit} {...ctx} /> : <p className="waitbox">{L(v.wait)}</p>}
          {v.expected > 1 && <p className="muted center">{t('rdAnswered', v.answered, v.expected)}</p>}
          {isHost && v.answered < v.expected && v.answered > 0 && (
            <button className="btn ghost center-block" onClick={() => act({ type: 'close' })}>{t('ptClose')}</button>
          )}
        </>
      ) : (
        <>
          <Blocks blocks={v.reveal ?? []} {...ctx} />
          {isHost ? (
            <button className="btn primary big" onClick={() => act({ type: 'next' })}>{v.last ? t('rdResults') : t('rdNext')}</button>
          ) : (
            <p className="muted center">{t('rdWaitHost')}</p>
          )}
        </>
      )}
    </section>
  );
}

interface Ctx {
  L: (x: Label | null | undefined) => string;
  nameOf: (id: string | null | undefined) => string;
  isBot: (id: string) => boolean;
  you: string;
}

/* ---------------- 輸入 ---------------- */

function InputArea({ input, submit, L, nameOf, isBot }: Ctx & { input: Input; submit: (v: unknown) => void }) {
  const { t } = useT();
  switch (input.kind) {
    case 'choice':
      return (
        <div className="choices">
          {input.options.map((o, i) => (
            <button key={i} className={`choice c${i % 6} ${input.mine === i ? 'on' : ''}`} aria-pressed={input.mine === i} onClick={() => submit(i)}>
              {L(o)}
            </button>
          ))}
        </div>
      );
    case 'player':
      return (
        <div className="pickers">
          {input.candidates.map((id) => (
            <button key={id} className={`picker ${input.mine === id ? 'on' : ''}`} aria-pressed={input.mine === id} onClick={() => submit(id)}>
              <Avatar name={nameOf(id)} bot={isBot(id)} />
              <span>{nameOf(id)}</span>
            </button>
          ))}
        </div>
      );
    case 'entry':
      return (
        <div className="entries">
          {input.entries.map((e) => (
            <button key={e.id} className={`entry ${input.mine === e.id ? 'on' : ''}`} aria-pressed={input.mine === e.id} onClick={() => submit(e.id)}>
              {e.text}
            </button>
          ))}
          {input.entries.length === 0 && <p className="muted center">{t('ptNoEntries')}</p>}
        </div>
      );
    case 'number':
      return <NumberInput input={input} submit={submit} L={L} />;
    case 'text':
      return <TextInput input={input} submit={submit} L={L} />;
    case 'rank':
      return <RankInput input={input} submit={submit} L={L} />;
    case 'dual':
      return <DualInput input={input} submit={submit} L={L} />;
    case 'statements':
      return <StatementsInput input={input} submit={submit} />;
    case 'match':
      return <MatchInput input={input} submit={submit} L={L} nameOf={nameOf} />;
  }
}

function Sent({ show }: { show: boolean }) {
  const { t } = useT();
  return show ? <p className="sent">{t('ptSent')}</p> : null;
}

function NumberInput({ input, submit, L }: { input: Extract<Input, { kind: 'number' }>; submit: (v: unknown) => void; L: Ctx['L'] }) {
  const { t } = useT();
  const [val, setVal] = useState(input.mine === null ? '' : String(input.mine));
  const n = Number(val.replace(/,/g, ''));
  const hasMin = input.min !== undefined;
  const inRange = hasMin ? n >= input.min! && (input.max === undefined || n <= input.max) && Number.isInteger(n) : n > 0;
  const ok = val.trim() !== '' && Number.isFinite(n) && inRange;
  const step = (d: number) => {
    const cur = Number.isFinite(n) && val.trim() !== '' ? n : 0;
    let next = cur + d;
    if (hasMin) next = Math.max(input.min!, next);
    if (input.max !== undefined) next = Math.min(input.max, next);
    setVal(String(next));
  };
  const onSubmit = (e: FormEvent) => (e.preventDefault(), ok && submit(n));
  return (
    <form className="answerform" onSubmit={onSubmit}>
      {hasMin && (
        <div className="stepper">
          {[-10, -1].map((d) => <button key={d} type="button" className="btn ghost" onClick={() => step(d)}>{d}</button>)}
          <span className="stepval">{val.trim() === '' ? 0 : val}</span>
          {[1, 10].map((d) => <button key={d} type="button" className="btn ghost" onClick={() => step(d)}>+{d}</button>)}
        </div>
      )}
      <div className="row">
        <input inputMode={hasMin ? 'numeric' : 'decimal'} value={val} onChange={(e) => setVal(e.target.value)} placeholder={hasMin ? t('ptBidPh') : t('ptNumberPh')} aria-label={hasMin ? t('ptBidPh') : t('ptNumberPh')} />
        {input.unit && L(input.unit) && <span className="unit">{L(input.unit)}</span>}
      </div>
      {input.max !== undefined && <p className="muted small center">{t('ptMax', input.max)}</p>}
      <button className="btn primary" disabled={!ok}>{t('ptSubmit')}</button>
      <Sent show={input.mine !== null} />
    </form>
  );
}

function TextInput({ input, submit, L }: { input: Extract<Input, { kind: 'text' }>; submit: (v: unknown) => void; L: Ctx['L'] }) {
  const { t } = useT();
  const [val, setVal] = useState(input.mine ?? '');
  const len = [...val.trim()].length;
  const ok = len > 0 && len <= input.max;
  return (
    <form className="answerform" onSubmit={(e) => (e.preventDefault(), ok && submit(val.trim()))}>
      <textarea rows={2} value={val} onChange={(e) => setVal(e.target.value)} placeholder={L(input.placeholder)} aria-label={L(input.placeholder) || t('ptSubmit')} />
      <div className="row between">
        <span className={`muted ${len > input.max ? 'over' : ''}`}>{len}/{input.max}</span>
        <button className="btn primary" disabled={!ok}>{t('ptSubmit')}</button>
      </div>
      <Sent show={input.mine !== null} />
    </form>
  );
}

function RankInput({ input, submit, L }: { input: Extract<Input, { kind: 'rank' }>; submit: (v: unknown) => void; L: Ctx['L'] }) {
  const { t } = useT();
  const [sel, setSel] = useState<number[]>(input.mine ?? []);
  const toggle = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < input.pick ? [...s, i] : s));
  return (
    <div className="answerform">
      <p className="muted center">{t('ptRankHint', input.pick)}</p>
      <div className="rankgrid">
        {input.options.map((o, i) => {
          const pos = sel.indexOf(i);
          return (
            <button key={i} className={`rankcard ${pos >= 0 ? 'on' : ''}`} aria-pressed={pos >= 0} onClick={() => toggle(i)}>
              {pos >= 0 && <b className="rankno">{pos + 1}</b>}
              {L(o)}
            </button>
          );
        })}
      </div>
      <button className="btn primary big" disabled={sel.length !== input.pick} onClick={() => submit(sel)}>{t('ptSubmit')}</button>
      <Sent show={input.mine !== null} />
    </div>
  );
}

function DualInput({ input, submit, L }: { input: Extract<Input, { kind: 'dual' }>; submit: (v: unknown) => void; L: Ctx['L'] }) {
  const { t } = useT();
  const [a, setA] = useState<number | null>(input.mine?.[0] ?? null);
  const [b, setB] = useState<number | null>(input.mine?.[1] ?? null);
  const row = (label: Label, cur: number | null, set: (i: number) => void) => (
    <fieldset className="dualrow">
      <legend>{L(label)}</legend>
      <div className="chips">
        {input.options.map((o, i) => (
          <button key={i} type="button" className={`chip ${cur === i ? 'on' : ''}`} aria-pressed={cur === i} onClick={() => set(i)}>{L(o)}</button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="answerform">
      {row(input.a, a, setA)}
      {row(input.b, b, setB)}
      <button className="btn primary big" disabled={a === null || b === null} onClick={() => submit([a, b])}>{t('ptSubmit')}</button>
      <Sent show={input.mine !== null} />
    </div>
  );
}

function StatementsInput({ input, submit }: { input: Extract<Input, { kind: 'statements' }>; submit: (v: unknown) => void }) {
  const { t } = useT();
  const [texts, setTexts] = useState<string[]>(input.mine?.texts ?? ['', '', '']);
  const [lie, setLie] = useState<number | null>(input.mine?.lie ?? null);
  const ok = lie !== null && texts.every((x) => x.trim() && [...x.trim()].length <= input.max);
  return (
    <form className="answerform" onSubmit={(e) => (e.preventDefault(), ok && submit({ texts: texts.map((x) => x.trim()), lie }))}>
      {texts.map((x, i) => (
        <div key={i} className={`stmt ${lie === i ? 'lie' : ''}`}>
          <input value={x} maxLength={input.max} placeholder={t('ptStatement', i + 1)} aria-label={t('ptStatement', i + 1)} onChange={(e) => setTexts((s) => s.map((y, j) => (j === i ? e.target.value : y)))} />
          <label className="liebox">
            <input type="radio" name="lie" checked={lie === i} onChange={() => setLie(i)} />
            {t('ptThisIsLie')}
          </label>
        </div>
      ))}
      <button className="btn primary big" disabled={!ok}>{t('ptSubmit')}</button>
      <Sent show={input.mine !== null} />
    </form>
  );
}

function MatchInput({ input, submit, L, nameOf }: { input: Extract<Input, { kind: 'match' }>; submit: (v: unknown) => void; L: Ctx['L']; nameOf: Ctx['nameOf'] }) {
  const { t } = useT();
  const [map, setMap] = useState<Record<string, number>>(input.mine ?? {});
  const ok = input.targets.every((id) => map[id] !== undefined);
  return (
    <div className="answerform">
      {input.targets.map((id) => (
        <label key={id} className="matchrow">
          <span>{nameOf(id)}</span>
          <select value={map[id] ?? ''} onChange={(e) => setMap((m) => ({ ...m, [id]: Number(e.target.value) }))}>
            <option value="" disabled>{t('ptPickWord')}</option>
            {input.words.map((w, i) => (
              <option key={i} value={i}>{L(w)}</option>
            ))}
          </select>
        </label>
      ))}
      <button className="btn primary big" disabled={!ok} onClick={() => submit(map)}>{t('ptSubmit')}</button>
      <Sent show={input.mine !== null} />
    </div>
  );
}

/* ---------------- 公布與結果區塊 ---------------- */

function Blocks({ blocks, L, nameOf, isBot, you }: Ctx & { blocks: Block[] }) {
  const { t } = useT();
  const names = (pids?: string[]) => (pids ?? []).map((id) => nameOf(id)).join('、');
  return (
    <div className="blocks">
      {blocks.map((b, k) => {
        switch (b.t) {
          case 'answer':
            return (
              <div key={k} className="answerbox">
                <span>{L(b.label)}</span>
                <b>{L(b.value)}</b>
              </div>
            );
          case 'note':
            return <p key={k} className="pnote">{L(b.text)}</p>;
          case 'speak':
            return <p key={k} className="speakonly">{L(b.text)}</p>;
          case 'chips':
            return (
              <div key={k} className="chipline">
                <span className="muted">{L(b.label)}</span>
                <div className="chips">{b.items.map((x, i) => <span key={i} className="chip static">{L(x)}</span>)}</div>
              </div>
            );
          case 'story':
            return b.lines.length ? (
              <ol key={k} className="storylines">
                {b.lines.map((l, i) => (
                  <li key={i}>
                    <b>{nameOf(l.pid)}</b>
                    <span>{l.text}</span>
                  </li>
                ))}
              </ol>
            ) : null;
          case 'bars': {
            const max = Math.max(1, ...b.rows.map((r) => r.count));
            return (
              <div key={k} className="bars">
                {b.rows.map((r, i) => (
                  <div key={i} className={`bar ${r.good ? 'good' : ''} ${r.mine ? 'mine' : ''}`}>
                    <div className="barhead">
                      <span>{L(r.label)}</span>
                      <b>{r.count}</b>
                    </div>
                    <div className="track"><i style={{ width: `${(r.count / max) * 100}%` }} /></div>
                    {r.pids && r.pids.length > 0 && <div className="barnames">{names(r.pids)}</div>}
                  </div>
                ))}
              </div>
            );
          }
          case 'rows':
            return (
              <ul key={k} className="prows">
                {b.rows.map((r, i) => (
                  <li key={i} className={`${r.good ? 'good' : ''} ${r.mine ? 'mine' : ''}`}>
                    {r.label && <span className="plabel">{L(r.label)}</span>}
                    {r.pids && r.pids.length > 0 && <b className="pnames">{names(r.pids)}</b>}
                    {L(r.text) && <span className="ptext">{L(r.text)}</span>}
                    {r.value && <span className="pval">{L(r.value)}</span>}
                    {r.pids && r.pids.length === 0 && <span className="muted">{t('rdNobody')}</span>}
                  </li>
                ))}
              </ul>
            );
          case 'board':
            return (
              <div key={k} className="clueboard">
                {b.cells.map((c, i) => (
                  <span key={i} className={`cluecell ${c.color ?? ''} ${c.open ? 'open' : ''}`}>{L(c.text)}</span>
                ))}
              </div>
            );
          case 'scores':
            return <Ranking key={k} rows={b.rows.map((r) => ({ id: r.pid, name: nameOf(r.pid), isBot: r.bot || isBot(r.pid), score: r.score, rank: r.rank }))} you={you} mine={b.mine} />;
        }
      })}
    </div>
  );
}
