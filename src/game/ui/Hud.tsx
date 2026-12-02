import { useEffect, useState } from 'react';
import { BALANCE } from '../config';
import { saleValue } from '../state/logic';
import { useGame, useMeta } from '../state/store';
import { WHEELS } from '../state/types';
import { perform, type Intent } from '../intents';
import { hintFor } from './hints';

function Toast() {
  const toast = useMeta((m) => m.toast);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!toast) return;
    setShown(toast.n);
    const t = setTimeout(() => setShown(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);
  return toast && shown === toast.n ? (
    <div className="toast" key={toast.n}>
      {toast.text}
    </div>
  ) : null;
}

export function Hud() {
  const s = useGame((x) => x);
  const storage = useMeta((m) => m.storage);
  const rolledBack = useMeta((m) => m.rolledBack);
  const goods = saleValue(s);
  const up = BALANCE.upgrades.autoWheels;
  const c = s.car;

  let primary: { label: string; intent: Intent | null } | null = null;
  if (!c) primary = { label: 'Принять машину', intent: { kind: 'receive' } };
  else if (c.stage === 'parked' && c.wheelsRemoved.length === WHEELS.length) primary = { label: 'В пресс', intent: { kind: 'car' } };
  else if (c.stage === 'in_press') primary = { label: 'Пресс!', intent: { kind: 'press' } };
  else if (c.stage === 'crushing') primary = { label: 'Прессуем…', intent: null };

  return (
    <div className="hud">
      <div className="top">
        <div className="stats">
          <div className="money">${s.money}</div>
          <div className="inv">
            Колёса: <b>{s.inventory.wheels}</b> · Блоки: <b>{s.inventory.bales}</b>
          </div>
        </div>
        <div className="hint">{hintFor(s)}</div>
      </div>
      {storage === 'memory' && <div className="notice">Хранилище браузера недоступно — прогресс не сохранится после перезагрузки.</div>}
      {rolledBack && c?.stage === 'in_press' && <div className="notice">Прессование было прервано — запусти пресс ещё раз.</div>}
      <Toast />
      <div className="bottom">
        {primary && (
          <button className="btn primary" disabled={!primary.intent} onClick={() => primary.intent && perform(primary.intent)}>
            {primary.label}
          </button>
        )}
        <button className="btn" disabled={goods <= 0} onClick={() => perform({ kind: 'sell' })}>
          Продать{goods > 0 ? ` +$${goods}` : ''}
        </button>
        <button
          // Not disabled while unaffordable: a tap explains what it does and how much is missing (touch has no tooltip).
          className={`btn upgrade${s.upgrades.autoWheels ? ' owned' : s.money < up.cost ? ' locked' : ''}`}
          disabled={s.upgrades.autoWheels}
          title={up.description}
          onClick={() => perform({ kind: 'upgrade' })}
        >
          {s.upgrades.autoWheels ? `✓ ${up.title}` : `${up.title} · $${up.cost}`}
        </button>
      </div>
    </div>
  );
}
