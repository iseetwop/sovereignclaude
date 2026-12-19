/** Пакет эпохи «Мир 2026» (отложена решением владельца; остаётся рабочей основой и материалом для тестов). */
import type { EraPackage } from '../types';
import * as geo from './geo';
import * as cities from '../../cities';
import * as regions from '../../regions';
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
  summary: 'Современный мир на 1 января 2026 г. Эпоха отложена решением владельца: данные не развиваются.',
  startYear: 2026,
  order: 2,
  worldUrl: 'data/world.json',
  data: {
    geo, cities, regions, params, groups, laws, tech, projects, world: { ORGS: ORGS_2026, RIVALS: RIVALS_2026, FRIENDS: FRIENDS_2026 },
    // Эпоха отложена: сюжетов нет
    stories: { STORIES: [], PRESS: {}, TITLES: {} },
  },
  newGame: buildStart,
  playable: playableCountries,
  featured: ['USA', 'CHN', 'RUS', 'IND', 'DEU', 'GBR', 'FRA', 'JPN', 'BRA', 'TUR', 'UKR', 'IRN', 'SAU', 'POL', 'KAZ', 'ISR', 'EGY', 'NGA', 'IDN', 'MEX'],
};
