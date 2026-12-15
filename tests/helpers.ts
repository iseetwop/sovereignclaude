import { readFileSync } from 'node:fs';
import { initWorld } from '../src/core/map/world';
import '../src/modules';
import '../src/content/eras';
import { newGame } from '../src/core/scenario';
import type { GameState } from '../src/core/types';

let loaded = false;
export function world() {
  if (!loaded) {
    initWorld(JSON.parse(readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8')));
    loaded = true;
  }
}
export const ALL_MODULES = ['treasury_credit', 'cities_trade', 'laws_justice'];
export function game(country = 'DEU', seed = 7, modules = ALL_MODULES): GameState {
  world();
  return newGame({ country, mode: 'realistic', seed, modules });
}
