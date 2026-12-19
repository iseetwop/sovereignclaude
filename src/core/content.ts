/**
 * Порт данных эпохи. Ядро, дополнения и интерфейс берут справочники (страны, законы, группы, науку,
 * проекты, параметры старта) только отсюда; данные конкретной эпохи сюда подставляет `useEra()`.
 *
 * Экспорты — «живые» привязки модулей ES: после смены эпохи все импортёры видят новые значения,
 * поэтому код систем пишет `POLICIES`, `geoByCode(...)` и т. п., не зная, какая эпоха активна.
 * До вызова `useEra()` значения не определены: справочники нельзя читать при загрузке модулей.
 */
import type { EraData, EraPackage } from '../content/eras/types';

export type {
  EraPackage, EraData, GeoDef, GovForm, Regime, MacroRegion, GroupId, GroupDef, Policy, LawOption, LawEffects,
  TechDef, TechEffects, ProjectType, CityRow, OrgDef, WorldParams, StoryDef, StoryCtx, StoryStage, StoryOption, StoryRubric, PressDir,
} from '../content/eras/types';

type D = EraData;

// ---------- география и население ----------
export let allGeo: D['geo']['allGeo'];
export let geoByCode: D['geo']['geoByCode'];
export let unitName: D['geo']['unitName'];
export let CULTURE_GROUP: D['geo']['CULTURE_GROUP'];
export let CULTURE_NAME: D['geo']['CULTURE_NAME'];
export let CITIES: D['cities']['CITIES'];
export let cityNameAt: D['cities']['cityNameAt'];
export let REGIONS: D['regions']['REGIONS'];
// ---------- параметры старта ----------
export let START_YEAR: D['params']['START_YEAR'];
export let UNIT: D['params']['UNIT'];
export let UNIT_SHORT: D['params']['UNIT_SHORT'];
export let WORLD: D['params']['WORLD'];
export let TAX_NAMES: D['params']['TAX_NAMES'];
export let REVENUE_SHARE: D['params']['REVENUE_SHARE'];
export let DEFICIT: D['params']['DEFICIT'];
export let DEBT: D['params']['DEBT'];
export let MILSPEND: D['params']['MILSPEND'];
export let INFLATION: D['params']['INFLATION'];
export let GROWTH: D['params']['GROWTH'];
export let RESERVE_CURRENCY: D['params']['RESERVE_CURRENCY'];
export let NUCLEAR: D['params']['NUCLEAR'];
export let RULER_TITLE: D['params']['RULER_TITLE'];
export let MODERN_DEMOGRAPHY: D['params']['MODERN_DEMOGRAPHY'];
export let OTHER_REVENUE: D['params']['OTHER_REVENUE'];
export let OIL_IMPORT: D['params']['OIL_IMPORT'];
export let OPENNESS: D['params']['OPENNESS'];
export let RATE_ADJ: D['params']['RATE_ADJ'];
export let RESERVES: D['params']['RESERVES'];
export let UNEMPLOYMENT: D['params']['UNEMPLOYMENT'];
export let LEGISLATURES: D['params']['LEGISLATURES'];
export let COLORS: D['params']['COLORS'];
// ---------- общество, законы, наука, проекты ----------
export let GROUPS: D['groups']['GROUPS'];
export let GROUP_IDS: D['groups']['GROUP_IDS'];
export let POLICIES: D['laws']['POLICIES'];
export let POLICY: D['laws']['POLICY'];
export let lawOption: D['laws']['lawOption'];
export let STAGES: D['tech']['STAGES'];
export let TECHS: D['tech']['TECHS'];
export let TECH: D['tech']['TECH'];
export let TECH_FIELDS: D['tech']['TECH_FIELDS'];
export let PROJECT_TYPES: D['projects']['PROJECT_TYPES'];
export let PROJECT_TYPE: D['projects']['PROJECT_TYPE'];
// ---------- связи мира на старт ----------
export let ORGS: D['world']['ORGS'];
export let RIVALS: D['world']['RIVALS'];
export let FRIENDS: D['world']['FRIENDS'];
// ---------- сюжеты и справочники текста ----------
export let STORIES: D['stories']['STORIES'];
export let STORY_PRESS: D['stories']['PRESS'];
export let STORY_TITLES: D['stories']['TITLES'];

function bind(d: D) {
  ({ allGeo, geoByCode, unitName, CULTURE_GROUP, CULTURE_NAME } = d.geo);
  ({ CITIES, cityNameAt } = d.cities);
  ({ REGIONS } = d.regions);
  ({
    START_YEAR, UNIT, UNIT_SHORT, WORLD, TAX_NAMES, REVENUE_SHARE, DEFICIT, DEBT, MILSPEND, INFLATION, GROWTH, RESERVE_CURRENCY,
    NUCLEAR, RULER_TITLE, MODERN_DEMOGRAPHY, OTHER_REVENUE, OIL_IMPORT, OPENNESS, RATE_ADJ, RESERVES, UNEMPLOYMENT, LEGISLATURES, COLORS,
  } = d.params);
  ({ GROUPS, GROUP_IDS } = d.groups);
  ({ POLICIES, POLICY, lawOption } = d.laws);
  ({ STAGES, TECHS, TECH, TECH_FIELDS } = d.tech);
  ({ PROJECT_TYPES, PROJECT_TYPE } = d.projects);
  ({ ORGS, RIVALS, FRIENDS } = d.world);
  ({ STORIES, PRESS: STORY_PRESS, TITLES: STORY_TITLES } = d.stories);
}

// ---------- реестр эпох ----------
const ERAS = new Map<string, EraPackage>();
let defaultId: string | null = null;
let active: EraPackage | null = null;
let generation = 0;

export function registerEra(p: EraPackage, opts: { default?: boolean } = {}) {
  ERAS.set(p.id, p);
  if (opts.default || !defaultId) defaultId = p.id;
}

/** Сделать эпоху активной: подставить её справочники во все привязки порта. */
export function useEra(id?: string): EraPackage {
  const want = id ?? defaultId;
  const p = want ? ERAS.get(want) : undefined;
  if (!p) throw new Error(want ? `Эпоха «${want}» не установлена.` : 'Не зарегистрировано ни одной эпохи.');
  if (active !== p) {
    bind(p.data);
    active = p;
    generation++;
  }
  return p;
}

export const activeEra = (): EraPackage => active ?? useEra();
export const eraInstalled = (id: string) => ERAS.has(id);
export const eraList = (): EraPackage[] => [...ERAS.values()].sort((a, b) => a.order - b.order);
/** Растёт при каждой смене эпохи: кэши, построенные по справочникам, сверяют её. */
export const eraGeneration = () => generation;
