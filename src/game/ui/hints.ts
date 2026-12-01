import { BALANCE } from '../config';
import { saleValue } from '../state/logic';
import { WHEELS, type GameState } from '../state/types';

/** One short in-game hint for the current state (the tutorial is just this line + the floating arrow). */
export function hintFor(s: GameState): string {
  const c = s.car;
  const goods = saleValue(s);
  const up = BALANCE.upgrades.autoWheels;
  if (c?.stage === 'arriving') return 'Машина едет на приёмку…';
  if (c?.stage === 'parked') {
    const left = WHEELS.length - c.wheelsRemoved.length;
    if (left) return `Нажми на колесо с жёлтым кольцом, чтобы снять его (осталось ${left})`;
    return 'Колёса сняты. Отправь кузов в пресс — нажми на машину или «В пресс»';
  }
  if (c?.stage === 'in_press') return 'Кузов в прессе. Нажми на пресс или «Пресс!»';
  if (c?.stage === 'crushing') return 'Прессуем…';
  if (!s.upgrades.autoWheels && s.money >= up.cost) return `Хватает на «${up.title}» — купи, и колёса будут сниматься сами`;
  if (goods > 0 && s.stats.sales === 0) return `Продай колёса и блок металла на терминале (+$${goods})`;
  if (s.stats.carsReceived === 0) return 'Прими первую машину';
  if (goods > 0) return `Можно продать товар (+$${goods}) или принять следующую машину`;
  return 'Прими следующую машину';
}
