/**
 * Пакет эпохи (AGENTS.md, решение 7): данные и правила стартовой эпохи. Ядро получает их только
 * через порт `src/core/content.ts`; сам пакет может пользоваться ядром, как дополнения.
 *
 * Здесь — общие для всех эпох формы данных. Пакет эпохи заполняет их своим содержанием.
 */
import type { GameState, BudgetLine, Country, CountryId, DocKind, StoryRun, Day, ProvinceId } from '../../core/types';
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
// Сюжеты (AGENTS.md, решение 15)

export type StoryRubric = 'политика' | 'экономика' | 'общество' | 'внешняя' | 'армия' | 'колонии' | 'местность';
export type PressDir = 'правит' | 'оппоз' | 'делов' | 'эмигр' | 'агент' | 'радио' | 'колония';

/**
 * Контекст сюжета: состояние и действия, которыми сюжет меняет мир. Все последствия идут через
 * механики ядра (бюджет, группы, законы, отношения, армия), поэтому их видно в «Почему так?».
 */
export interface StoryCtx {
  s: GameState;
  /** государство, с которым идёт сюжет */
  c: Country;
  run: StoryRun;
  isPlayer: boolean;
  // ---------- случайность (через ГПСЧ кампании) ----------
  rand(): number;
  chance(p: number): boolean;
  pick<T>(list: T[]): T;
  between(a: number, b: number): number;
  // ---------- чтение состояния ----------
  /** время года (не дата!): сезонные события допустимы, исторические даты — нет */
  season(): 'зима' | 'весна' | 'лето' | 'осень';
  /** дней с начала сюжета и с начала текущей стадии */
  age(): number;
  stageAge(): number;
  approval(group: GroupId): number;
  law(policy: string): string | undefined;
  /** государство по роли сюжета (страна, сосед, агрессор…) */
  role(name: string): Country | undefined;
  /** переменная сюжета */
  v(name: string): number | string | undefined;
  num(name: string): number;
  set(name: string, value: number | string): void;
  /** память страны и мира (флаги цепочек) */
  flag(name: string, country?: CountryId): number | string | undefined;
  setFlag(name: string, value?: number | string, country?: CountryId): void;
  worldFlag(name: string): number | string | undefined;
  setWorldFlag(name: string, value?: number | string): void;
  /** выбирали ли в этом сюжете вариант */
  picked(option: string): boolean;
  atWar(other?: CountryId): boolean;
  opinionOf(other: CountryId): number;
  gdp(): number;
  /** дней до назначенных по закону выборов (null — выборов нет) */
  daysToElection(): number | null;
  member(org: string, country?: CountryId): boolean;
  /** колонии страны по единицам карты: название, провинции, население, сила национального движения */
  colonies(country?: CountryId): { unit: string; name: string; provinces: ProvinceId[]; pop: number; unrest: number }[];
  // ---------- последствия ----------
  group(group: GroupId, delta: number): void;
  stab(delta: number): void;
  legit(delta: number): void;
  /** разовый толчок к росту, доля в год (−0,01 = −1 п.п.) */
  growth(delta: number): void;
  /** разовый расход казны, доля ВВП; возвращает сумму */
  spend(share: number, line?: string): number;
  earn(share: number, line?: string): number;
  /** постоянное изменение статьи бюджета, доля ВВП */
  budget(line: BudgetLine, delta: number): void;
  tax(kind: 'direct' | 'indirect' | 'tariff', delta: number): void;
  /** закон меняется с постепенным внедрением (impl — доля внедрения сразу) */
  setLaw(policy: string, option: string, impl?: number): void;
  opinion(other: CountryId, delta: number, mutual?: boolean): void;
  /** беспорядки в провинциях страны (или в списке провинций) */
  unrest(delta: number, provinces?: ProvinceId[]): void;
  reputation(delta: number): void;
  /** мобилизация армии, доля */
  mobilize(delta: number): void;
  /** сила армий страны: снаряжение и боеготовность, множитель */
  armyShock(equip: number, ready?: number): void;
  inflation(delta: number): void;
  unemployment(delta: number): void;
  /** лояльность зависимого государства покровителю */
  loyalty(delta: number, country?: CountryId): void;
  /** потеря кадров аппарата, науки и командиров (доля; восстанавливается годами) */
  cadres(delta: number): void;
  /** новый глава правительства или государства: исторический (имя) или безымянный; должность — по желанию */
  setRuler(name: string, title?: string, born?: number | null): void;
  /** досрочные выборы через указанное число дней */
  callElection(days: number): void;
  joinOrg(org: string, country?: CountryId): void;
  leaveOrg(org: string, country?: CountryId): void;
  /** мир на условиях статус-кво с противником (война кончается) */
  peace(other: CountryId): boolean;
  // ---------- крупные исходы ----------
  /** объявить войну (через правила ядра: союзники, договоры, репутация) */
  war(attacker: CountryId, defender: CountryId, goal: string): boolean;
  /** мятеж: часть провинций переходит под власть повстанцев (механика повстанцев ядра) */
  revolt(provinces: ProvinceId[], name: string, menShare?: number): CountryId | null;
  /** передать провинции другому государству (мирное присоединение) */
  cede(provinces: ProvinceId[], to: CountryId): void;
  treaty(type: 'alliance' | 'nap' | 'trade' | 'access' | 'guarantee', other: CountryId, years?: number): void;
  sanction(on: CountryId, enable: boolean): void;
  // ---------- сюжет ----------
  /** отложенное последствие через [min, max] дней */
  later(key: string, days: [number, number]): void;
  /** запустить другой сюжет (у этой или другой страны) */
  start(story: string, country?: CountryId, roles?: Record<string, CountryId>, vars?: Record<string, number | string>): boolean;
  news(title: string, text: string, world?: boolean): void;
  money(amount: number): string;
  // ---------- география ----------
  /** главный город крупнейшей провинции страны */
  bigCity(country?: CountryId): string;
  port(country?: CountryId): string | undefined;
  capitalCity(country?: CountryId): string;
  /** провинции страны (метрополия), крупнейшие сначала */
  provinces(country?: CountryId): ProvinceId[];
  /** провинции страны у границы с соседом */
  borderWith(other: CountryId, country?: CountryId): ProvinceId[];
  neighbors(country?: CountryId): CountryId[];
  provName(p: ProvinceId): string;
}

export interface StoryOption {
  id: string;
  label: string | ((x: StoryCtx) => string);
  /** подсказка последствий: до трёх пунктов через « · »; может содержать вставки */
  hint: string | ((x: StoryCtx) => string);
  /** доступен ли вариант (иначе скрыт) */
  when?: (x: StoryCtx) => boolean;
  /** последствия; строка — итог для журнала */
  apply?: (x: StoryCtx) => string | void;
  /** следующая стадия; null — сюжет окончен */
  next?: string | null | ((x: StoryCtx) => string | null);
  /** исход сюжета для хроники, если на этом варианте он кончается */
  outcome?: string;
}

export interface StoryStage {
  doc: DocKind;
  /** источник: издание, ведомство, агентство; может содержать вставки */
  source?: string | ((x: StoryCtx) => string);
  title: string | ((x: StoryCtx) => string);
  text: string | ((x: StoryCtx) => string);
  /** задержка перед стадией, дни [мин, макс] */
  delay?: [number, number];
  /** условие стадии; пока ложно — стадия ждёт (не дольше wait дней, затем сюжет затухает) */
  when?: (x: StoryCtx) => boolean;
  wait?: number;
  /** срочная развилка: останавливает ход и держит время */
  urgent?: boolean;
  /** срок ответа игрока, дни (по умолчанию 30) */
  deadline?: number;
  /** документ виден всему миру (мировая пресса) */
  public?: boolean;
  onEnter?: (x: StoryCtx) => void;
  options?: StoryOption[];
  /** следующая стадия для стадии без вариантов */
  next?: string | null | ((x: StoryCtx) => string | null);
  /** исход сюжета, если на стадии без вариантов он кончается */
  outcome?: string;
  /** выбор ИИ (по умолчанию — первый доступный вариант) */
  ai?: (x: StoryCtx) => string;
}

export interface StoryDef {
  id: string;
  title: string;
  /** цепочка (несколько стадий) или одиночное событие */
  kind: 'chain' | 'event';
  rubric: StoryRubric;
  /** где описан текст (docs/eras/1936/narrative/…) — для проверки соответствия */
  doc?: string;
  /** вероятность начала в месяц при текущем состоянии страны (0 — невозможно) */
  chance: (x: StoryCtx) => number;
  /** однократный сюжет: для каждой страны или один на весь мир */
  once?: 'country' | 'world';
  /** пауза перед повтором у той же страны, дни */
  cooldown?: number;
  /** подготовить участников и переменные; false — сейчас не начинать */
  setup?: (x: StoryCtx) => boolean | void;
  first: string;
  stages: Record<string, StoryStage>;
  /** отложенные последствия по ключу */
  later?: Record<string, (x: StoryCtx) => void>;
  /** строки хроники по исходу; по умолчанию — заголовок */
  chronicle?: Record<string, string>;
  /** важен для мира: стадии видны мировой прессе */
  public?: boolean;
  /**
   * Сюжет, который не ждёт очереди: выборы в срок, исторические развилки. Проверяется первым и не занимает
   * месячной квоты новых сюжетов; предел одновременных сюжетов на него не действует.
   */
  priority?: boolean;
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
  /** Сюжеты и справочники текста: издания по направлениям, названия должностей по странам. */
  stories: {
    STORIES: StoryDef[];
    PRESS: Record<string, Partial<Record<PressDir, string>>>;
    TITLES: Record<string, Record<string, string>>;
  };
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
