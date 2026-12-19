/**
 * Типы состояния SOVEREIGN 2.0. Состояние — чистый JSON (без Map/Set/классов):
 * оно же и есть сохранение (формат SOVEREIGN, версия SAVE_VERSION).
 * Все даты внутри — юлианский день (целое число, см. calendar.ts).
 */
import type { GovForm, Regime, MacroRegion } from './content';
import type { Terrain } from '../content/terrain';
import type { TurnRecord } from './turn';

export type CountryId = string;
export type ProvinceId = number;
export type Day = number;
export type Mode = 'arcade' | 'realistic' | 'hardcore';
export type Calendar = 'julian' | 'gregorian';
export type StepUnit = 'day' | 'week' | 'month' | 'year';

/** Метка достоверности сведений (§2 оригинала). */
export type Certainty = 'fact' | 'estimate' | 'simulation' | 'rumor';

export interface Ruler {
  name: string;
  title: string;
  /** год рождения (астрономический) или null, если руководство коллективное/безымянное */
  born: number | null;
  since: Day;
  /** способности 0..1 — влияют на легитимность и эффективность аппарата */
  skill: number;
  heir: string | null;
}

export interface Group {
  id: string;
  /** доля населения 0..1 */
  share: number;
  /** политический вес 0..1 (сумма по стране ≈ 1) */
  influence: number;
  /** одобрение 0..100 */
  approval: number;
  /** организованность и радикальность 0..1 */
  radical: number;
}

export interface Loan {
  id: string;
  lender: string;
  principal: number;
  /** годовая ставка */
  rate: number;
  start: Day;
  maturity: Day;
  /** ежемесячное погашение основного долга (0 — погашение в срок целиком) */
  amortize: number;
}

export interface LedgerMonth {
  /** ключ месяца "y-m" — проводка один раз */
  key: string;
  revenue: Record<string, number>;
  expense: Record<string, number>;
  financing: number;
  principalRepaid: number;
  start: number;
  end: number;
}

export interface Economy {
  /** ВВП, ед./год (расчётная единица сценария) */
  gdp: number;
  /** доходы казны, ед./год (последний месяц × 12) */
  revenue: number;
  expense: number;
  treasury: number;
  /** часть остатка, зарезервированная под обязательства */
  reserved: number;
  debt: number;
  loans: Loan[];
  /** число дефолтов в истории — влияет на условия займов */
  defaults: number;
  /** просроченные обязательства (недоплаты) */
  arrears: number;
  inflation: number;
  priceIndex: number;
  /** эмиссия, ед./мес. (решение игрока) */
  printing: number;
  printed12: number;
  tax: { direct: number; indirect: number; tariff: number };
  /** расходы по статьям в долях ВВП в год */
  budget: Budget;
  /** открытость торговли (импорт / ВВП) */
  openness: number;
  /** торговый доход (выигрыш от торговли), доля ВВП */
  tradeGain: number;
  growth: number;
  ledger: LedgerMonth[];
  /** эффективность сбора налогов 0..1 */
  collection: number;
  /** средняя ставка по рыночному долгу и текущая рыночная ставка для новых заимствований */
  avgRate: number;
  marketRate: number;
  /** потенциальный рост выпуска (структурный), в год */
  potential: number;
  /** доходы от прочих источников (ренты, субсидии), ед./год — последний месяц × 12 */
  other: number;
  /** валютные резервы центрального банка, ед. */
  reserves: number;
  /** безработица 0..1 */
  unemployment: number;
  /** накопитель потоков текущего месяца (разовые операции между расчётами) */
  acc: { rev: Record<string, number>; exp: Record<string, number>; fin: number; principal: number };
  /** казна на начало текущего месяца */
  monthStart: number;
}

export interface Budget {
  admin: number; military: number; infra: number; education: number; health: number; social: number; research: number; court: number;
}
export type BudgetLine = keyof Budget;

export interface Demography {
  total: number;
  /** доли когорт 0–14, 15–64, 65+ */
  c0: number; c1: number; c2: number;
  birth: number;
  death: number;
  growth: number;
  urban: number;
  literacy: number;
  /** индекс здоровья 0..1 */
  health: number;
  /** продовольственная обеспеченность 0..1.2 */
  food: number;
}

export interface MilitaryState {
  /** доступный призывной резерв, чел. */
  manpower: number;
  /** флот: условная боевая мощь кораблей */
  navy: number;
  navyReady: number;
  /** мобилизация 0..1 */
  mobilization: number;
  /** военная усталость 0..1 */
  exhaustion: number;
  /** требуемое содержание войск, ед./год */
  upkeep: number;
}

export interface TechState {
  /** освоение технологии 0..1 */
  known: Record<string, number>;
  programs: ResearchProgram[];
}

export interface ResearchProgram {
  id: string;
  tech: string;
  /** прогресс 0..1, стадии: гипотеза, эксперимент, прототип, образец, производство, массовое применение */
  progress: number;
  /** доля научного бюджета 0..1 */
  share: number;
  started: Day;
  status: 'active' | 'paused' | 'done' | 'blocked';
}

export interface AIState {
  aggression: number;
  caution: number;
  trade: number;
  rivals: CountryId[];
  /** провинции, на которые есть притязания */
  claims: ProvinceId[];
  lastWar: Day;
  /** день месяца для ежемесячного расчёта — разносит нагрузку */
  phase: number;
  /** уровень детализации: 2 — полный, 1 — упрощённый, 0 — фон */
  depth: number;
  plan: string | null;
  /** цель военного плана */
  target: CountryId | null;
}

export interface Country {
  id: CountryId;
  name: string;
  color: string;
  capital: ProvinceId;
  exists: boolean;
  gov: GovForm;
  regime: Regime;
  ruler: Ruler;
  culture: string;
  religion: string;
  currency: { name: string; perUnit: number };
  eco: Economy;
  demo: Demography;
  groups: Group[];
  /** законы: id политики → id варианта */
  laws: Record<string, string>;
  /** внедрение законов 0..1 */
  lawImpl: Record<string, number>;
  mil: MilitaryState;
  tech: TechState;
  stability: number;
  legitimacy: number;
  /** административная ёмкость (кадры), условные единицы */
  adminCap: number;
  adminLoad: number;
  ai: AIState;
  /** очередные выборы */
  nextElection: Day | null;
  /** законодательный орган: места по группам */
  legislature: { name: string; seats: Record<string, number>; total: number } | null;
  organizations: string[];
  flags: Record<string, number>;
  /** ядерный статус */
  nuclear: boolean;
  /** доли торговли с партнёрами (гравитационная оценка), сумма ≈ 1 */
  trade: Record<CountryId, number>;
  /** ожидания общества: к каким налогам и расходам привыкли (медленно подстраиваются к факту) */
  expect: { budget: Budget; tax: { direct: number; indirect: number; tariff: number } };
  /** признано ли государство мировым сообществом */
  recognized: boolean;
  /** повстанческое движение: против какого государства воюет */
  faction?: { of: CountryId; kind: 'rebels' | 'separatists' };
  /**
   * Зависимость от другого государства: доминион (общий монарх, особые связи), номинальное
   * подчинение (группировка признаёт центральное правительство на словах), марионетка.
   * loyalty 0..100 — насколько зависимое государство следует за покровителем.
   */
  overlord?: Overlord;
  /** облик государства (вариант названия и титулов из пакета эпохи); нет — облик по умолчанию */
  look?: string;
  /** репутация государства в мире 0..100 (соблюдение договоров, агрессия) */
  reputation: number;
  /** историческое примечание и метка достоверности стартовых данных */
  origin: { certainty: Certainty; note: string };
}

export interface Overlord { id: CountryId; kind: 'dominion' | 'nominal' | 'puppet'; loyalty: number }

export interface ProvinceState {
  /** владелец (признанная принадлежность) */
  o: CountryId | null;
  /** фактический контроль */
  c: CountryId | null;
  pop: number;
  /** выпуск на душу, ед./год */
  pc: number;
  infra: number;
  fort: number;
  /** разорение 0..1 */
  dmg: number;
  unrest: number;
  /** интеграция в государство 0..1 */
  integ: number;
  colony: boolean;
  culture: string;
  religion: string;
  /** постройки: id → уровень */
  b: Record<string, number>;
}

export interface Army {
  id: string;
  owner: CountryId;
  name: string;
  prov: ProvinceId;
  path: ProvinceId[];
  /** прогресс перехода к path[0], 0..1 */
  move: number;
  men: number;
  /** доля боеготовых */
  ready: number;
  morale: number;
  supply: number;
  equip: number;
  training: number;
  /** раненые на излечении */
  wounded: number;
  siege: number;
  status: 'idle' | 'moving' | 'battle' | 'siege' | 'training' | 'retreat';
  commander: { name: string; skill: number };
  /** приказ: удерживать / наступать */
  stance: 'hold' | 'advance';
  rebel?: boolean;
}

export interface WarSide { leader: CountryId; members: CountryId[]; goals: string[] }
export interface War {
  id: string;
  name: string;
  attackers: WarSide;
  defenders: WarSide;
  start: Day;
  /** счёт войны с точки зрения атакующих, −100..100 */
  score: number;
  /** вклад сражений в счёт (−30..30) */
  battleScore: number;
  casualties: Record<CountryId, { killed: number; wounded: number; captured: number }>;
  battles: number;
  status: 'active' | 'ceasefire' | 'ended';
  ended?: Day;
  result?: string;
  /** спорные провинции — цели атакующих */
  targets: ProvinceId[];
}

export type TreatyType = 'alliance' | 'nap' | 'trade' | 'access' | 'guarantee' | 'subsidy' | 'ceasefire' | 'peace' | 'sanction';
export interface Treaty {
  id: string;
  type: TreatyType;
  parties: CountryId[];
  signed: Day;
  inForce: Day;
  until: Day | null;
  status: 'ratification' | 'in_force' | 'violated' | 'terminated' | 'expired';
  terms: Record<string, any>;
}

/**
 * Динамическая часть отношения a→b. Полное мнение = структурная основа (союзы, режимы, культура,
 * соперничество, войны, санкции — вычисляется) + opinion (накопленные события). Хранится только при отклонениях.
 */
export interface Relation {
  /** накопленное изменение мнения a о b */
  opinion: number;
  /** доверие a к b, 0..100 */
  trust: number;
  /** временные модификаторы мнения, затухают */
  mods: { k: string; v: number; until: Day }[];
  embassy: boolean;
}

export type MessageKind = 'alliance' | 'nap' | 'trade' | 'access' | 'guarantee' | 'peace' | 'ultimatum' | 'embassy' | 'subsidy' | 'demand_peace' | 'call_to_arms' | 'join_org';
export interface DiploMessage {
  id: string;
  kind: MessageKind;
  from: CountryId;
  to: CountryId;
  terms: Record<string, any>;
  sent: Day;
  arrive: Day;
  /** когда получатель примет решение */
  decide: Day | null;
  /** когда ответ дойдёт до отправителя */
  replyArrive: Day | null;
  status: 'in_transit' | 'considering' | 'reply_in_transit' | 'accepted' | 'rejected' | 'expired';
  reasons: string[];
  orderId?: string;
}

export interface ProjectStage { name: string; until: number }
export interface Project {
  id: string;
  country: CountryId;
  type: string;
  title: string;
  prov: ProvinceId | null;
  cost: number;
  spent: number;
  /** доля выполнения 0..1 */
  progress: number;
  /** плановая длительность, дней */
  duration: number;
  started: Day;
  status: 'approved' | 'waiting' | 'executing' | 'suspended' | 'done' | 'cancelled' | 'failed';
  /** нагрузка на аппарат */
  load: number;
  /** ввод в эксплуатацию: день, с которого действует эффект */
  commissioned: Day | null;
  orderId?: string;
  data?: Record<string, any>;
}

export type OrderStatus = 'received' | 'approved' | 'waiting' | 'executing' | 'suspended' | 'done' | 'cancelled' | 'failed' | 'intent';
export interface Order {
  id: string;
  day: Day;
  country: CountryId;
  kind: string;
  title: string;
  detail: string;
  status: OrderStatus;
  consequences: { day: Day; text: string }[];
  /** исходный текст распоряжения игрока (если отдан свободным текстом) */
  text?: string;
}

export interface DecisionOption { id: string; label: string; hint: string }
export interface Decision {
  id: string;
  country: CountryId;
  kind: string;
  title: string;
  text: string;
  options: DecisionOption[];
  created: Day;
  deadline: Day;
  /** вариант по истечении срока */
  fallback: string;
  data: Record<string, any>;
  certainty: Certainty;
}

export type NewsRubric = 'world' | 'national' | 'military' | 'economic' | 'special';
export interface NewsItem {
  id: string;
  day: Day;
  /** день, когда сведения стали известны игроку */
  known: Day;
  rubric: NewsRubric;
  scope: CountryId | null;
  title: string;
  text: string;
  certainty: Certainty;
  importance: number;
}

export interface Chronicle { day: Day; text: string; kind: string; country: CountryId | null }

export interface StatPoint { d: Day; gdp: number; pop: number; tre: number; debt: number; stab: number; army: number; rev: number; exp: number }

export interface Organization {
  id: string;
  name: string;
  kind: 'alliance' | 'economic' | 'political';
  members: CountryId[];
  /** коллективная оборона */
  defense: boolean;
}

export interface ModuleRecord { version: string; data: any }

export interface GameState {
  format: 'SOVEREIGN';
  v: number;
  meta: { engine: string; map: number; scenario: string; seed: number; created: string; unit: string; era: { id: string; version: string } };
  /** настройки кампании, задаваемые игроком */
  settings: { pauseOnImportant: boolean; pauseOnDecisions: boolean };
  campaign: { id: string; branch: string; rev: number; mode: Mode; origin: { scenario: string; startDay: Day; note: string } };
  clock: {
    day: Day;
    calendar: Calendar;
    step: { n: number; unit: StepUnit };
    /** шаг по обстановке: мир — месяц, война — неделя (иначе действует step) */
    auto: boolean;
    anchor: number | null;
    advance: { target: Day; reason: string } | null;
  };
  rng: [number, number, number, number];
  /** мировая конъюнктура: цена нефти (1 = ~70 $/барр.), фаза мирового цикла (−1..1), долларовая инфляция */
  world: { oil: number; cycle: number; inflation: number };
  player: { country: CountryId; role: 'state'; delegation: { autoBudget: boolean; autoBorrow: boolean; autoDecisions: boolean; autoDiplomacy: boolean } };
  countries: Record<CountryId, Country>;
  provinces: ProvinceState[];
  armies: Record<string, Army>;
  wars: War[];
  treaties: Treaty[];
  organizations: Organization[];
  relations: Record<string, Relation>;
  messages: DiploMessage[];
  projects: Project[];
  orders: Order[];
  pending: Decision[];
  /** записи последних ходов — основа сводки хода */
  turns: TurnRecord[];
  news: NewsItem[];
  history: Chronicle[];
  events: Record<string, Day>;
  modules: Record<string, ModuleRecord>;
  stats: Record<CountryId, StatPoint[]>;
  seq: number;
  /** версия карты владений: растёт при смене владельца/контроля провинции (для перерисовки) */
  mapRev: number;
  /** сюжеты: идущие цепочки, память, отложенные последствия, журнал документов */
  stories: StoryState;
}

export interface StaticProvince {
  id: ProvinceId;
  g: string;
  x: number;
  y: number;
  lon: number;
  lat: number;
  a: number;
  t: Terrain;
  coast: 0 | 1;
  nb: ProvinceId[];
  sea: ProvinceId[];
  cities: number[];
  regs: number[];
  mr: MacroRegion;
  pop: number;
}


// ---------------------------------------------------------------------------
// Сюжеты (AGENTS.md, решение 15): цепочки событий с памятью и отложенными последствиями.

/** Вид документа, которым подаётся стадия сюжета (docs/eras/1936/narrative/STYLE.md, §5). */
export type DocKind = 'газета' | 'хроника' | 'бюллетень' | 'телеграмма' | 'радио' | 'доклад' | 'донесение' | 'нота' | 'прошение' | 'сводка';

export interface StoryRun {
  uid: string;
  story: string;
  country: CountryId;
  stage: string;
  /** когда началась текущая стадия (ожидание её условия) */
  since: Day;
  /** когда стадию проверить в следующий раз */
  due: Day;
  started: Day;
  /** участники: роль → государство */
  roles: Record<string, CountryId>;
  /** переменные сюжета: числа и строки для текста и условий */
  vars: Record<string, number | string>;
  /** сделанные выборы */
  picks: { stage: string; option: string; day: Day; by: 'player' | 'ai' | 'deputy' }[];
  /** развилка игрока, ожидающая ответа */
  decision?: string;
}

export interface StoryLater {
  uid: string;
  story: string;
  country: CountryId;
  due: Day;
  key: string;
  roles: Record<string, CountryId>;
  vars: Record<string, number | string>;
}

/** Документ сюжета — то, что видит игрок: стадии своих сюжетов и открытые стадии чужих. */
export interface StoryDoc {
  day: Day;
  country: CountryId;
  story: string;
  uid: string;
  doc: DocKind;
  source: string;
  title: string;
  text: string;
  /** выбор и его итог (если был) */
  choice?: string;
  result?: string;
  /** документ виден всем (мировая пресса), иначе только своей стране */
  public: boolean;
}

export interface StoryState {
  active: StoryRun[];
  /** память: «страна|флаг» → значение (флаги цепочек, счётчики) */
  mem: Record<string, number | string>;
  /** последний запуск: «сюжет|страна» → день; «сюжет» — для однократных в мире */
  last: Record<string, Day>;
  later: StoryLater[];
  /** завершённые сюжеты (последние) */
  done: { story: string; country: CountryId; uid: string; start: Day; end: Day; outcome: string; line: string }[];
  /** журнал документов (последние) */
  docs: StoryDoc[];
  seq: number;
}
