/**
 * Подключение установленных модулей (DLC). Новый модуль: создать папку src/modules/<id>
 * с объектом ModuleDef и добавить его сюда. Ядро от модулей не зависит.
 */
import { registerModule, allModules } from '../core/modules';
import { treasuryCredit } from './treasury_credit';
import { citiesTrade } from './cities_trade';
import { lawsJustice } from './laws_justice';

let done = false;
export function registerAllModules() {
  if (done) return;
  registerModule(treasuryCredit);
  registerModule(citiesTrade);
  registerModule(lawsJustice);
  done = true;
}
registerAllModules();
export { allModules };
