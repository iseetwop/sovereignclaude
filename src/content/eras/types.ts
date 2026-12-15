/**
 * Пакет эпохи (AGENTS.md, решение 7): данные и правила стартовой эпохи. Ядро получает их только
 * через порт `src/core/content.ts`; сам пакет может пользоваться ядром, как дополнения.
 *
 * Пока единственная эпоха в коде — `modern2026`, и форма данных задана её модулями. При добавлении
 * эпохи 1936 (ROADMAP, этап 2) общие типы выносятся сюда, а формы данных обеих эпох приводятся к ним.
 */
import type { GameState } from '../../core/types';
import type { NewGameOptions } from '../../core/scenario';
import type * as Geo from './modern2026/geo';
import type * as Cities from './modern2026/cities';
import type * as Regions from './modern2026/regions';
import type * as Params from './modern2026/params';
import type * as Groups from './modern2026/groups';
import type * as Laws from './modern2026/laws';
import type * as Tech from './modern2026/tech';
import type * as Projects from './modern2026/projects';
import type * as World from './modern2026/world2026';

export interface EraData {
  geo: typeof Geo;
  cities: typeof Cities;
  regions: typeof Regions;
  params: typeof Params;
  groups: typeof Groups;
  laws: typeof Laws;
  tech: typeof Tech;
  projects: typeof Projects;
  /** Связи мира на старт: организации, соперники, друзья (имена без привязки к году). */
  world: { ORGS: typeof World.ORGS_2026; RIVALS: typeof World.RIVALS_2026; FRIENDS: typeof World.FRIENDS_2026 };
}

export interface EraPackage {
  id: string;
  /** версия пакета: растёт при несовместимом изменении данных (проверяется при загрузке сохранения) */
  version: string;
  title: string;
  startYear: number;
  /** статические данные провинций эпохи (относительный путь в public/) */
  worldUrl: string;
  data: EraData;
  /** построить стартовое состояние кампании */
  newGame(opts: NewGameOptions): GameState;
  /** государства, доступные игроку */
  playable(): Geo.GeoDef[];
}
