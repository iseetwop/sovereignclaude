/** Пакет эпохи «Мир 1936» — основная эпоха разработки (AGENTS.md, решение 7). */
import type { EraPackage } from '../types';
import * as cities from '../../cities';
import * as regions from '../../regions';
import { allGeo, geoByCode, unitName, CULTURE_GROUP, CULTURE_NAME } from './states';
import * as params from './params';
import * as groups from './groups';
import * as laws from './laws';
import * as tech from './tech';
import * as projects from './projects';
import { ORGS_1936, RIVALS_1936, FRIENDS_1936 } from './world';
import { buildStart1936, playable1936 } from './scenario';
import * as stories from './stories';

export const era1936: EraPackage = {
  id: 'era1936',
  version: '1',
  title: 'Мир 1936',
  summary: '1 января 1936 г.: Великая депрессия отступает, Германия перевооружается, Италия воюет в Эфиопии, Китай расколот.',
  startYear: 1936,
  order: 1,
  worldUrl: 'data/world.json',
  data: {
    geo: { allGeo, geoByCode, unitName, CULTURE_GROUP, CULTURE_NAME },
    cities, regions, params, groups, laws, tech, projects,
    world: { ORGS: ORGS_1936, RIVALS: RIVALS_1936, FRIENDS: FRIENDS_1936 },
    stories: { STORIES: stories.STORIES, PRESS: stories.PRESS, TITLES: stories.TITLES },
  },
  newGame: buildStart1936,
  playable: playable1936,
  featured: ['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP', 'ETH', 'CSK', 'TUR', 'ROU', 'MAN', 'GXI'],
};
