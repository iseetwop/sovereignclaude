/** Пакет эпохи «Мир 2026» (отложена решением владельца; остаётся рабочей основой и материалом для тестов). */
import type { EraPackage } from '../types';
import * as geo from './geo';
import * as cities from './cities';
import * as regions from './regions';
import * as params from './params';
import * as groups from './groups';
import * as laws from './laws';
import * as tech from './tech';
import * as projects from './projects';
import { ORGS_2026, RIVALS_2026, FRIENDS_2026 } from './world2026';
import { buildStart, playableCountries } from './scenario';

export const modern2026: EraPackage = {
  id: 'modern2026',
  version: '1',
  title: 'Мир 2026',
  startYear: 2026,
  worldUrl: 'data/world.json',
  data: { geo, cities, regions, params, groups, laws, tech, projects, world: { ORGS: ORGS_2026, RIVALS: RIVALS_2026, FRIENDS: FRIENDS_2026 } },
  newGame: buildStart,
  playable: playableCountries,
};
