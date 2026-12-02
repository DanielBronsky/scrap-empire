import { BALANCE } from './config';
import { nextSaleTxId, saleValue, type Action } from './state/logic';
import { dispatch, gameStore, toast } from './state/store';
import { WHEELS } from './state/types';
import type { Actionable } from './scene/World';
import { gameplayAction } from './startup';

export type Intent = Actionable | { kind: 'receive' } | { kind: 'sell' } | { kind: 'upgrade' };

/** Explains a tap that can't do anything yet (no state change). */
function hint(text: string): false {
  toast(text);
  return false;
}

/**
 * Feedback for state changes the scene finishes on its own (crush result, upgrade effect).
 * Wraps the dispatch the World uses; returns the dispatch result unchanged.
 */
export function sceneDispatch(a: Action): boolean {
  const before = gameStore.getState();
  const ok = dispatch(a);
  if (!ok) return ok;
  const after = gameStore.getState();
  const auto = after.stats.wheelsRemoved - before.stats.wheelsRemoved;
  if (a.type === 'completeCrush') toast(`Кузов спрессован в блок металла (+$${BALANCE.balePrice} при продаже)`);
  else if (a.type === 'carArrived' && auto > 0) toast(`${BALANCE.upgrades.autoWheels.title} сам снял колёса: ${auto} шт.`);
  return ok;
}

/** Maps a player input (3D tap or HUD button) to a game action + short feedback. */
export function perform(i: Intent): boolean {
  const ok = act(i);
  if (ok) gameplayAction(i.kind); // Task 014: first accepted command of the page (hints / refusals don't count)
  return ok;
}

function act(i: Intent): boolean {
  const s = gameStore.getState();
  const car = s.car;
  switch (i.kind) {
    case 'receive':
      return dispatch({ type: 'receiveCar' });
    case 'wheel': {
      if (car?.stage === 'arriving') return hint('Подожди, машина ещё едет');
      if (!car || !dispatch({ type: 'removeWheel', carId: car.id, wheel: i.wheel })) return false;
      const left = WHEELS.length - gameStore.getState().car!.wheelsRemoved.length;
      toast(left ? `Колесо снято (+$${BALANCE.wheelPrice} при продаже) · осталось ${left}` : 'Все колёса сняты!');
      return true;
    }
    // Car and press are one target for the player: "move the body on" / "crush it", whichever fits.
    case 'car':
    case 'press':
      if (!car) return i.kind === 'press' ? hint('Пресс пуст — сначала прими машину') : false;
      if (car.stage === 'parked') {
        const left = WHEELS.length - car.wheelsRemoved.length;
        if (left) return hint(`Сначала сними колёса (осталось ${left})`);
        return dispatch({ type: 'loadPress', carId: car.id });
      }
      return dispatch({ type: 'startCrush', carId: car.id });
    case 'terminal':
    case 'sell': {
      const amount = saleValue(s);
      if (amount <= 0) return hint('Продавать пока нечего — сними колёса и спрессуй кузов');
      if (!dispatch({ type: 'sell', txId: nextSaleTxId(s) })) return false;
      toast(`Продано: +$${amount}`);
      return true;
    }
    case 'upgrade': {
      const up = BALANCE.upgrades.autoWheels;
      if (!s.upgrades.autoWheels && s.money < up.cost) return hint(`${up.title}: колёса будут сниматься сами. Нужно $${up.cost}, не хватает $${up.cost - s.money}`);
      if (!dispatch({ type: 'buyUpgrade', upgrade: 'autoWheels' })) return false;
      toast(`${BALANCE.upgrades.autoWheels.title} куплен — колёса будут сниматься сами`);
      return true;
    }
  }
}
