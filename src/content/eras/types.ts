/**
 * Пакет эпохи (AGENTS.md, решение 7): данные и правила стартовой эпохи. Ядро получает их только
 * через порт `src/core/content.ts`; сам пакет может пользоваться ядром, как дополнения.
 *
 * Здесь — общие для всех эпох формы данных. Пакет эпохи заполняет их своим содержанием.
 */
import type { GameState, BudgetLine } from '../../core/types';
import type { NewGameOptions } from '../../core/scenario';
import type { CityRow } from '../cities';
import type { RegionRow } from '../regions';

export type { CityRow } from '../cities';
export type { RegionRow } from '../regions';

// ---------------------------------------------------------------------------
// Государства и единицы карты

export type MacroRegion =
  | 'weur' | 'neur' | 'seur' | 'ceur' | 'eeur' | 'sib' | 'cauc' | 'anat' | 'levant' | 'iran'
  | 'arab' | 'egypt' | 'maghreb' | 'casia' | 'sasia' | 'china' | 'mongolia' | 'korea' | 'japan'
  | 'seasia' | 'wafr' | 'eafr' | 'cafr' | 'safr' | 'nam' | 'mesoam' | 'carib' | 'andes' | 'soam' | 'oce';

export type GovForm =
  | 'absmon' | 'constmon' | 'feudal' | 'imperial' | 'pres' | 'parl' | 'onepart' | 'junta'
  | 'theocracy' | 'oligarchic' | 'tribal' | 'provisional';

export type Regime = 'dem' | 'hyb' | 'aut';

/** Государство эпохи (или единица карты, из которой нарезаны провинции). */
export interface GeoDef {
  /** ключ объекта в world-atlas (только у единиц карты) */
  key: string;
  code: string;
  name: string;
  region: MacroRegion;
  /** население на дату старта, млн */
  pop: number;
  /** ВВП на дату старта, млрд расчётных единиц эпохи (реальные доллары, см. `WorldParams.money`) */
  gdp: number;
  gov: GovForm;
  regime: Regime;
  /** вооружённые силы, тыс. чел. */
  mil: number;
  /** владелец для несамостоятельных территорий */
  owner?: string;
  capital?: string;
  culture: string;
  religion: string;
}

// ---------------------------------------------------------------------------
// Общество и законы

/**
 * Ядро знает девять общественных ролей (слотов) — по ним считаются доли населения, вес в политике
 * и явка. Эпоха даёт ролям своё название, описание и предпочтения.
 */
export type GroupId = 'business' | 'workers' | 'specialists' | 'pensioners' | 'youth' | 'rural' | 'security' | 'clergy' | 'officials';

export interface GroupDef {
  id: GroupId;
  name: string;
  desc: string;
  /** чувствительность к статьям бюджета: +1 — сильно хотят больше, −1 — хотят меньше */
  budget: Partial<Record<BudgetLine, number>>;
  /** чувствительность к налогам (положительная — против повышения) */
  tax: { direct: number; indirect: number; tariff: number };
  /** чувствительность к росту, инфляции, безработице */
  growth: number;
  inflation: number;
  unemployment: number;
  /** отношение к войне: >0 — поддерживают (при успехах), <0 — против */
  war: number;
  /** отношение к репрессиям и цензуре */
  freedom: number;
}

export interface LawEffects {
  /** к потенциальному росту, в год */
  growth?: number;
  /** множитель собираемости налогов (+0.05 = +5%) */
  collection?: number;
  /** к стабильности (пункты) и легитимности */
  stability?: number;
  legitimacy?: number;
  /** подавление: снижает радикальность и беспорядки, но злит сторонников свобод */
  repression?: number;
  /** доля трудоспособных, доступных для призыва */
  manpower?: number;
  /** к рыночной ставке по займам (доля, 0.005 = +0,5 п.п.) */
  rate?: number;
  /** к годовому приросту населения от миграции */
  migration?: number;
  /** к открытости торговли (доля ВВП) */
  openness?: number;
  /** множитель эффективности науки */
  research?: number;
  /** к индексу здоровья, в год */
  health?: number;
  /** к грамотности/образованности, в год */
  literacy?: number;
  /** к беспорядкам в провинциях с другой культурой */
  minorityUnrest?: number;
  /** к инфляционным ожиданиям */
  inflation?: number;
  /** к пенсионной нагрузке: множитель социальных расходов, необходимых для выполнения закона */
  pensionCost?: number;
  /** к безработице */
  unemployment?: number;
  /** к ёмкости аппарата (доля) */
  admin?: number;
  /** к доходу метрополии от колоний (доля, +0.2 = +20%) */
  colonyRevenue?: number;
  /** к силе национальных движений в колониях */
  colonyUnrest?: number;
}

export interface LawOption {
  id: string;
  name: string;
  desc: string;
  effects: LawEffects;
  stances: Partial<Record<GroupId, number>>;
  /** закон обещает минимальное финансирование статьи (доля ВВП); при недофинансировании группы, ждущие его, недовольны */
  requires?: { line: BudgetLine; min: number };
}

export interface Policy {
  id: string;
  name: string;
  category: 'state' | 'rights' | 'economy' | 'social' | 'security';
  /** требуется квалифицированное большинство (2/3) */
  constitutional?: boolean;
  /** месяцев на полное внедрение */
  months: number;
  /** нагрузка на аппарат при внедрении */
  load: number;
  options: LawOption[];
  /** модуль, который добавляет политику (DLC) */
  module?: string;
  /** политика имеет смысл только для держав с колониями */
  colonial?: boolean;
}

// ---------------------------------------------------------------------------
// Наука и проекты

export interface TechEffects {
  growth?: number;
  health?: number;
  /** множитель качества армии */
  military?: number;
  /** к эффективности науки */
  research?: number;
  /** к собираемости налогов */
  collection?: number;
  /** к продовольственной обеспеченности */
  food?: number;
  /** к флоту */
  navy?: number;
  /** снижает потери от старения населения */
  aging?: number;
}

export interface TechDef {
  id: string;
  name: string;
  desc: string;
  /** область (названия областей — `TECH_FIELDS` пакета эпохи) */
  field: string;
  cost: number;
  years: number;
  requires: string[];
  effects: TechEffects;
  /** минимальный ВВП на душу (реальные $), при котором технология считается освоенной на старте */
  knownAt?: number;
  /** особые последствия (санкции и т. п.) обрабатываются в системе науки */
  special?: 'nuclear';
}

/**
 * Типы государственных проектов. Проект проходит этапы и вводится в эксплуатацию,
 * только после этого действует его эффект (§8 оригинала: «не мгновенно»).
 * Идентификаторы типов знает ядро; эпоха даёт им название, этапы и стоимость.
 */
export interface ProjectType {
  id: string;
  name: string;
  desc: string;
  /** стоимость = max(minCost, costShare × годовой выпуск провинции) */
  costShare: number;
  minCost: number;
  months: number;
  load: number;
  scope: 'province' | 'country';
  stages: string[];
  effect: string;
  maxLevel: number;
  module?: string;
}

// ---------------------------------------------------------------------------
// Мир на дату старта

export interface OrgDef {
  id: string;
  name: string;
  short: string;
  kind: 'alliance' | 'economic' | 'political';
  defense: boolean;
  members: string[];
  desc: string;
}

/** Общие параметры мира эпохи. */
export interface WorldParams {
  /** базовая ставка по займам для надёжного заёмщика, в год */
  baseRate: number;
  /** целевая инфляция, к которой стремятся экономики без шоков */
  inflationTarget: number;
  /** стоимость содержания солдата в год = k × ВВП на душу страны */
  soldierCostK: number;
  /** минимальная стоимость солдата в год, млрд */
  soldierCostMin: number;
  /** снаряжение нового солдата, млрд */
  equipCost: number;
  trainingDays: number;
  /** темп марша по хорошим дорогам, км/сутки (с учётом логистики) */
  marchKmDay: number;
  /** летальность: потери в сутки на единицу боевой мощи противника */
  lethality: number;
  /** доля трудоспособных, годных к призыву, при добровольной армии */
  draftable: number;
  /**
   * Показ денег. Ядро считает в реальных долларах по ценам 2020-х годов (так пороги и формулы
   * не зависят от эпохи); игрок видит суммы в денежной единице эпохи: показ = расчёт × rate.
   */
  money: { rate: number; unit: string; note: string };
  /** цена нефти при индексе 1, в денежной единице эпохи за баррель */
  oilPrice: number;
  /** кто даёт стабилизационный заём при финансовом кризисе (название кредитора) */
  crisisLender: string;
  /** события ядра, которых нет в эпохе (анахронизмы) */
  eventsOff: string[];
  /** годовой прирост населения колоний по макрорегионам (по умолчанию 1%) */
  colonyGrowth: Partial<Record<MacroRegion, number>>;
  /** нижняя граница расходов государства на старте, доля ВВП (по умолчанию 8%) */
  fiscalFloor?: number;
  /**
   * Структура гражданских расходов на старте (доли от расходов без обороны и процентов) для богатых
   * и бедных стран; промежуточные — по доходу на душу. По умолчанию — структура 2020-х годов.
   */
  budgetShares?: { rich: Record<CivilLine, number>; poor: Record<CivilLine, number> };
}

export type CivilLine = 'social' | 'health' | 'education' | 'admin' | 'infra' | 'research' | 'court';

export interface Demography {
  birth: number; c0: number; c2: number; d0: number; urban: number; literacy: number;
  /** базовая смертность 15–64 и 65+ в год (по умолчанию — уровень 2020-х годов) */
  d1?: number; d2?: number;
}

// ---------------------------------------------------------------------------
// Пакет эпохи

export interface EraData {
  geo: {
    allGeo: () => GeoDef[];
    /** государство эпохи или единица карты по коду */
    geoByCode: (code: string) => GeoDef | undefined;
    /** название единицы карты для имён провинций без города и области (с учётом эпохи) */
    unitName: (code: string) => string;
    CULTURE_GROUP: Record<string, string>;
    CULTURE_NAME: Record<string, string>;
  };
  cities: { CITIES: CityRow[]; cityNameAt: (row: CityRow, year: number) => string | null };
  regions: { REGIONS: RegionRow[] };
  params: {
    START_YEAR: number;
    UNIT: string;
    UNIT_SHORT: string;
    WORLD: WorldParams;
    TAX_NAMES: { direct: string; indirect: string; tariff: string };
    REVENUE_SHARE: Record<string, number>;
    DEFICIT: Record<string, number>;
    DEBT: Record<string, number>;
    MILSPEND: Record<string, number>;
    INFLATION: Record<string, number>;
    GROWTH: Record<string, number>;
    RESERVE_CURRENCY: Record<string, number>;
    NUCLEAR: string[];
    RULER_TITLE: Record<string, string>;
    MODERN_DEMOGRAPHY: Record<string, Demography>;
    OTHER_REVENUE: Record<string, { share: number; oil: number }>;
    OIL_IMPORT: Record<string, number>;
    OPENNESS: Record<string, number>;
    RATE_ADJ: Record<string, number>;
    RESERVES: Record<string, number>;
    UNEMPLOYMENT: Record<string, number>;
    LEGISLATURES: Record<string, [string, number]>;
    COLORS: Record<string, string>;
  };
  groups: { GROUPS: Record<GroupId, GroupDef>; GROUP_IDS: GroupId[] };
  laws: { POLICIES: Policy[]; POLICY: Record<string, Policy>; lawOption: (policy: string, option: string) => LawOption | undefined };
  tech: { STAGES: string[]; TECHS: TechDef[]; TECH: Record<string, TechDef>; TECH_FIELDS: Record<string, string> };
  projects: { PROJECT_TYPES: ProjectType[]; PROJECT_TYPE: Record<string, ProjectType> };
  /** Связи мира на старт: организации, соперники, друзья. */
  world: { ORGS: OrgDef[]; RIVALS: [string, string, number][]; FRIENDS: [string, string, number][] };
}

export interface EraPackage {
  id: string;
  /** версия пакета: растёт при несовместимом изменении данных (проверяется при загрузке сохранения) */
  version: string;
  title: string;
  /** одна строка для экрана выбора эпохи */
  summary: string;
  startYear: number;
  /** порядок в списке эпох (меньше — выше) */
  order: number;
  /** статические данные провинций эпохи (относительный путь в public/) */
  worldUrl: string;
  data: EraData;
  /** построить стартовое состояние кампании */
  newGame(opts: NewGameOptions): GameState;
  /** государства, доступные игроку */
  playable(): GeoDef[];
  /** государства, предлагаемые на экране новой игры первыми */
  featured: string[];
}
