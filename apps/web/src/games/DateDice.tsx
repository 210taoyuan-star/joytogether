import type { Text } from '../../../../packages/game-rules/src/client.ts';
import { useT } from '../i18n.ts';
import type { GameProps } from './common.ts';

interface DDView {
  dice: { label: Text; face: Text | null }[];
  canReroll: boolean;
  rolls: number;
  saved: Text[][];
}

export function DateDice({ view, room, act }: GameProps) {
  const v = view as DDView;
  const { t, tx } = useT();
  const playing = room.players.some((p) => p.id === room.you && !p.spectator && !p.isBot);
  const rolled = v.dice.some((d) => d.face);
  return (
    <section className="game dd">
      <div className="dicerow" key={v.rolls}>
        {v.dice.map((d, i) => (
          <div key={i} className={`die d${i}`}>
            <span className="muted">{tx(d.label)}</span>
            <b>{d.face ? tx(d.face) : '?'}</b>
            {playing && rolled && v.canReroll && (
              <button className="link" onClick={() => act({ type: 'reroll', die: i })}>{t('ddReroll')}</button>
            )}
          </div>
        ))}
      </div>
      {!rolled && <p className="muted center">{t('ddEmpty')}</p>}
      {playing && rolled && !v.canReroll && <p className="muted center">{t('ddRerollUsed')}</p>}
      {playing && (
        <div className="row center-row">
          <button className="btn primary big" onClick={() => act({ type: 'roll' })}>{t('ddRoll')}</button>
          {rolled && <button className="btn ghost" onClick={() => act({ type: 'save' })}>{t('ddSave')}</button>}
        </div>
      )}
      {v.saved.length > 0 && (
        <div className="card">
          <h3>{t('ddSaved')}</h3>
          <ol className="savedlist">
            {v.saved.map((plan, i) => (
              <li key={i}>{plan.map((f) => tx(f)).join('・')}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
