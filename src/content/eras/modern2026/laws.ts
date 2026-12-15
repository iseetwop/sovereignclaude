/**
 * Каталог законов (политик). Каждая политика имеет несколько вариантов; у государства всегда
 * действует ровно один вариант. Смена варианта — законопроект: голосование в парламенте
 * (если он есть) или указ, затем постепенное внедрение, нагружающее государственный аппарат.
 * Отношение групп: −2 (резко против) … +2 (горячо за).
 */
import type { GroupId } from './groups';
import type { BudgetLine } from '../../../core/types';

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
}

export const POLICIES: Policy[] = [
  {
    id: 'constitution', name: 'Форма правления', category: 'state', constitutional: true, months: 18, load: 8,
    options: [
      { id: 'pres', name: 'Президентская республика', desc: 'Сильный избранный глава государства и правительство, подотчётное ему.', effects: { legitimacy: 0 }, stances: { officials: 0.5, security: 0.3 } },
      { id: 'parl', name: 'Парламентская республика', desc: 'Правительство формирует парламент; власть распределена.', effects: { legitimacy: 2, collection: -0.02 }, stances: { specialists: 1, youth: 0.5, officials: -0.5 } },
      { id: 'constmon', name: 'Конституционная монархия', desc: 'Монарх как символ преемственности, реальная власть у парламента.', effects: { stability: 3 }, stances: { clergy: 0.5, pensioners: 0.5, youth: -0.5 } },
      { id: 'absmon', name: 'Абсолютная монархия', desc: 'Вся полнота власти у монарха и династии.', effects: { stability: 2, growth: -0.002 }, stances: { clergy: 0.5, security: 0.5, specialists: -2, youth: -1.5 } },
      { id: 'onepart', name: 'Однопартийное государство', desc: 'Правящая партия срастается с государством.', effects: { collection: 0.04, growth: -0.002, repression: 0.3 }, stances: { officials: 1.5, security: 0.5, specialists: -1.5, business: -0.5 } },
      { id: 'junta', name: 'Военное правление', desc: 'Власть принадлежит военному совету.', effects: { repression: 0.5, legitimacy: -10, growth: -0.006, rate: 0.01 }, stances: { security: 2, specialists: -2, youth: -2, business: -1, workers: -1 } },
      { id: 'theocracy', name: 'Теократия', desc: 'Высшая власть у духовного руководства, законы основаны на религиозных нормах.', effects: { repression: 0.3, growth: -0.004, stability: 2 }, stances: { clergy: 2, specialists: -2, youth: -1.5, business: -0.5 } },
    ],
  },
  {
    id: 'elections', name: 'Выборы', category: 'state', constitutional: true, months: 6, load: 3,
    options: [
      { id: 'free', name: 'Свободные выборы', desc: 'Конкурентные выборы с непредсказуемым исходом. Высокая легитимность, но власть может смениться.', effects: { legitimacy: 8, stability: -2 }, stances: { specialists: 1.5, youth: 1.5, workers: 0.5, officials: -0.5, security: -0.5 } },
      { id: 'managed', name: 'Управляемые выборы', desc: 'Выборы проводятся, но исход предрешён административным ресурсом.', effects: { legitimacy: 0, stability: 2 }, stances: { officials: 1, specialists: -1, youth: -1 } },
      { id: 'none', name: 'Без выборов', desc: 'Власть не проходит через выборы.', effects: { legitimacy: -3, stability: 0 }, stances: { security: 0.5, officials: 0.5, specialists: -2, youth: -2, workers: -0.5 } },
    ],
  },
  {
    id: 'press', name: 'Свобода прессы', category: 'rights', months: 6, load: 2,
    options: [
      { id: 'free', name: 'Свободная пресса', desc: 'Независимые СМИ критикуют власть; скандалы становятся публичными.', effects: { legitimacy: 4, growth: 0.002, research: 0.05 }, stances: { specialists: 1.5, youth: 1.5, officials: -1, security: -0.5 } },
      { id: 'restricted', name: 'Ограниченная пресса', desc: 'Крупные СМИ лояльны, независимые существуют на периферии.', effects: { stability: 2 }, stances: { specialists: -0.5, youth: -0.5, officials: 0.5 } },
      { id: 'state', name: 'Государственные СМИ', desc: 'Цензура и монополия государства на информацию.', effects: { stability: 4, legitimacy: -2, repression: 0.2, research: -0.08 }, stances: { specialists: -2, youth: -1.5, security: 1, officials: 1 } },
    ],
  },
  {
    id: 'courts', name: 'Судебная система', category: 'rights', months: 12, load: 4,
    options: [
      { id: 'independent', name: 'Независимые суды', desc: 'Суды могут отменять решения власти. Защищённая собственность снижает стоимость займов.', effects: { growth: 0.003, rate: -0.004, collection: 0.02 }, stances: { business: 1.5, specialists: 1.5, officials: -1, security: -1 } },
      { id: 'dependent', name: 'Подконтрольные суды', desc: 'Суды следуют линии власти.', effects: { rate: 0.006, growth: -0.002, repression: 0.1 }, stances: { officials: 1, security: 1, business: -1, specialists: -1 } },
    ],
  },
  {
    id: 'police', name: 'Полиция и спецслужбы', category: 'security', months: 6, load: 3,
    options: [
      { id: 'limited', name: 'Ограниченные полномочия', desc: 'Строгий судебный контроль над силовиками.', effects: { repression: -0.2, legitimacy: 2 }, stances: { specialists: 1, youth: 1, security: -1.5 } },
      { id: 'standard', name: 'Обычные полномочия', desc: 'Баланс безопасности и прав.', effects: {}, stances: {} },
      { id: 'repressive', name: 'Широкие полномочия', desc: 'Слежка, превентивные аресты, подавление протестов.', effects: { repression: 0.5, legitimacy: -3, growth: -0.002 }, stances: { security: 2, officials: 0.5, specialists: -2, youth: -2, workers: -0.5 } },
    ],
  },
  {
    id: 'conscription', name: 'Комплектование армии', category: 'security', months: 12, load: 3,
    options: [
      { id: 'volunteer', name: 'Контрактная армия', desc: 'Только добровольцы. Небольшой, но подготовленный резерв.', effects: { manpower: 0.03 }, stances: { youth: 1, specialists: 0.5, security: -0.5 } },
      { id: 'selective', name: 'Выборочный призыв', desc: 'Призыв части молодых мужчин.', effects: { manpower: 0.08, growth: -0.001 }, stances: { youth: -0.5, security: 0.5 } },
      { id: 'universal', name: 'Всеобщая воинская обязанность', desc: 'Каждый годный служит. Большой резерв ценой выбытия молодёжи из экономики.', effects: { manpower: 0.16, growth: -0.003 }, stances: { youth: -1.5, security: 1.5, workers: -0.5 } },
    ],
  },
  {
    id: 'pension', name: 'Пенсионный возраст', category: 'social', months: 24, load: 3,
    options: [
      { id: 'early', name: '60 лет', desc: 'Ранний выход на пенсию. Дорого для бюджета.', effects: { pensionCost: 0.2, growth: -0.002 }, stances: { pensioners: 1.5, workers: 1, business: -1, youth: -0.5 } },
      { id: 'standard', name: '65 лет', desc: 'Обычный пенсионный возраст.', effects: {}, stances: {} },
      { id: 'late', name: '67 лет', desc: 'Поздний выход на пенсию снижает нагрузку на бюджет.', effects: { pensionCost: -0.12, growth: 0.002 }, stances: { pensioners: -1, workers: -1.5, business: 1 } },
    ],
  },
  {
    id: 'labor', name: 'Трудовое законодательство', category: 'economy', months: 9, load: 2,
    options: [
      { id: 'flexible', name: 'Гибкий рынок труда', desc: 'Лёгкий найм и увольнение.', effects: { growth: 0.003, unemployment: -0.01 }, stances: { business: 1.5, workers: -1.5 } },
      { id: 'standard', name: 'Обычные гарантии', desc: 'Трудовые договоры, минимальная оплата.', effects: {}, stances: {} },
      { id: 'protective', name: 'Сильная защита работников', desc: 'Профсоюзы, высокие пособия, трудно уволить.', effects: { growth: -0.003, unemployment: 0.01 }, stances: { workers: 1.5, business: -1.5 } },
    ],
  },
  {
    id: 'healthcare', name: 'Здравоохранение', category: 'social', months: 18, load: 4,
    options: [
      { id: 'private', name: 'Частная медицина', desc: 'Лечение оплачивают граждане и страховки.', effects: { health: -0.003 }, stances: { business: 0.5, pensioners: -1.5, workers: -1 } },
      { id: 'mixed', name: 'Смешанная система', desc: 'Базовая помощь бесплатна, остальное — по страховке.', effects: {}, stances: {}, requires: { line: 'health', min: 0.025 } },
      { id: 'universal', name: 'Всеобщее бесплатное', desc: 'Государство гарантирует лечение каждому.', effects: { health: 0.004 }, stances: { pensioners: 1.5, workers: 1, business: -0.5 }, requires: { line: 'health', min: 0.05 } },
    ],
  },
  {
    id: 'education', name: 'Образование', category: 'social', months: 24, load: 3,
    options: [
      { id: 'paid', name: 'Платное высшее образование', desc: 'Школа бесплатна, университеты — платные.', effects: { literacy: -0.001 }, stances: { youth: -1, business: 0.3 } },
      { id: 'public', name: 'Государственное образование', desc: 'Бюджетные места и стипендии.', effects: {}, stances: {}, requires: { line: 'education', min: 0.03 } },
      { id: 'free', name: 'Бесплатное высшее для всех', desc: 'Массовое высшее образование за счёт бюджета.', effects: { literacy: 0.002, research: 0.08 }, stances: { youth: 1.5, specialists: 1 }, requires: { line: 'education', min: 0.05 } },
    ],
  },
  {
    id: 'religion', name: 'Религия и государство', category: 'rights', months: 12, load: 2,
    options: [
      { id: 'secular', name: 'Светское государство', desc: 'Религия отделена от государства.', effects: {}, stances: { specialists: 0.5, clergy: -1.5 } },
      { id: 'tolerant', name: 'Признанные конфессии', desc: 'Традиционные религии пользуются поддержкой государства.', effects: { stability: 1 }, stances: { clergy: 0.5 } },
      { id: 'state', name: 'Государственная религия', desc: 'Одна религия закреплена законом, остальные ограничены.', effects: { stability: 2, minorityUnrest: 0.1, repression: 0.1 }, stances: { clergy: 2, specialists: -1.5, youth: -1 } },
    ],
  },
  {
    id: 'migration', name: 'Миграционная политика', category: 'social', months: 6, load: 2,
    options: [
      { id: 'open', name: 'Открытая миграция', desc: 'Рабочие визы и лёгкая натурализация.', effects: { migration: 0.004, growth: 0.002 }, stances: { business: 1.5, workers: -1, rural: -1, clergy: -0.5 } },
      { id: 'controlled', name: 'Контролируемая миграция', desc: 'Квоты и отбор.', effects: { migration: 0.0015 }, stances: {} },
      { id: 'closed', name: 'Закрытые границы', desc: 'Почти полный запрет въезда на работу.', effects: { migration: -0.0005, growth: -0.002 }, stances: { workers: 0.5, rural: 1, business: -1.5, security: 0.5 } },
    ],
  },
  {
    id: 'trade', name: 'Торговая политика', category: 'economy', months: 6, load: 2,
    options: [
      { id: 'free', name: 'Свободная торговля', desc: 'Минимум барьеров; выигрыш от специализации.', effects: { openness: 0.06, growth: 0.002 }, stances: { business: 1, rural: -1, workers: -0.5 } },
      { id: 'moderate', name: 'Умеренный протекционизм', desc: 'Защита чувствительных отраслей.', effects: {}, stances: {} },
      { id: 'protectionist', name: 'Протекционизм', desc: 'Высокие барьеры, импортозамещение.', effects: { openness: -0.08, growth: -0.003, inflation: 0.01 }, stances: { rural: 1, workers: 0.5, business: -1 } },
    ],
  },
  {
    id: 'capital', name: 'Движение капитала', category: 'economy', months: 3, load: 1,
    options: [
      { id: 'open', name: 'Свободное движение капитала', desc: 'Иностранные инвесторы приходят и уходят свободно.', effects: { growth: 0.002, rate: -0.003 }, stances: { business: 1 } },
      { id: 'partial', name: 'Частичный контроль', desc: 'Ограничения на спекулятивные потоки.', effects: {}, stances: {} },
      { id: 'controls', name: 'Валютный контроль', desc: 'Жёсткие ограничения на вывод капитала.', effects: { growth: -0.003, rate: 0.008, collection: 0.02 }, stances: { business: -1.5, officials: 0.5 } },
    ],
  },
  {
    id: 'cbank', name: 'Центральный банк', category: 'economy', months: 6, load: 1,
    options: [
      { id: 'independent', name: 'Независимый ЦБ', desc: 'Центробанк сам таргетирует инфляцию. Эмиссия на нужды бюджета подрывает доверие рынков.', effects: { rate: -0.005, inflation: -0.01 }, stances: { business: 1, specialists: 0.5, officials: -0.5 } },
      { id: 'government', name: 'ЦБ под контролем правительства', desc: 'Правительство вправе финансировать дефицит эмиссией.', effects: { rate: 0.008, inflation: 0.01 }, stances: { officials: 0.5, business: -1 } },
    ],
  },
  {
    id: 'property', name: 'Собственность', category: 'economy', months: 12, load: 4,
    options: [
      { id: 'market', name: 'Рыночная экономика', desc: 'Частная собственность защищена, государство — регулятор.', effects: { growth: 0.003 }, stances: { business: 1.5, workers: -0.3 } },
      { id: 'mixed', name: 'Смешанная экономика', desc: 'Госкорпорации в ключевых отраслях.', effects: {}, stances: {} },
      { id: 'state', name: 'Государственная экономика', desc: 'Командные высоты в руках государства.', effects: { growth: -0.006, collection: 0.06 }, stances: { business: -2, officials: 1.5, workers: 0.5 } },
    ],
  },
  {
    id: 'corruption', name: 'Борьба с коррупцией', category: 'state', months: 12, load: 4,
    options: [
      { id: 'lax', name: 'Попустительство', desc: 'Коррупция встроена в систему.', effects: { collection: -0.08, growth: -0.004 }, stances: { officials: 1.5, business: -0.5, specialists: -1 } },
      { id: 'standard', name: 'Обычный контроль', desc: 'Проверки и выборочные дела.', effects: {}, stances: {} },
      { id: 'strict', name: 'Жёсткая антикоррупционная политика', desc: 'Независимые органы расследований, декларации, суды.', effects: { collection: 0.06, growth: 0.003, admin: -0.05 }, stances: { officials: -2, specialists: 1.5, youth: 1, business: 0.5 } },
    ],
  },
  {
    id: 'environment', name: 'Экология', category: 'economy', months: 18, load: 2,
    options: [
      { id: 'lax', name: 'Минимальные нормы', desc: 'Промышленность без ограничений.', effects: { growth: 0.002, health: -0.002 }, stances: { business: 1, youth: -1, specialists: -0.5 } },
      { id: 'moderate', name: 'Умеренные нормы', desc: 'Стандарты выбросов.', effects: {}, stances: {} },
      { id: 'strict', name: 'Жёсткая климатическая политика', desc: 'Квоты на выбросы, переход на чистую энергию.', effects: { growth: -0.003, health: 0.002 }, stances: { youth: 1.5, specialists: 1, business: -1, rural: -1, workers: -0.5 } },
    ],
  },
  {
    id: 'minorities', name: 'Национальные меньшинства', category: 'rights', months: 12, load: 3,
    options: [
      { id: 'assimilation', name: 'Ассимиляция', desc: 'Один государственный язык, ограничения культурной автономии.', effects: { minorityUnrest: 0.25, stability: 1 }, stances: { security: 0.5, specialists: -0.5 } },
      { id: 'equal', name: 'Равноправие', desc: 'Права меньшинств защищены законом.', effects: {}, stances: {} },
      { id: 'autonomy', name: 'Культурная и территориальная автономия', desc: 'Автономии снижают сепаратизм, но ослабляют центр.', effects: { minorityUnrest: -0.3, collection: -0.02 }, stances: { officials: -0.5, security: -0.5 } },
    ],
  },
  {
    id: 'death_penalty', name: 'Смертная казнь', category: 'rights', months: 3, load: 1, module: 'laws_justice',
    options: [
      { id: 'abolished', name: 'Отменена', desc: 'Высшая мера — пожизненное лишение свободы.', effects: { legitimacy: 1 }, stances: { specialists: 0.5, clergy: 0.3 } },
      { id: 'retained', name: 'Сохраняется', desc: 'Смертная казнь применяется за тяжкие преступления.', effects: { repression: 0.05 }, stances: { security: 0.5, specialists: -0.5 } },
    ],
  },
  {
    id: 'amnesty_policy', name: 'Политические заключённые', category: 'rights', months: 3, load: 1, module: 'laws_justice',
    options: [
      { id: 'none', name: 'Нет политических преследований', desc: 'Уголовные дела за взгляды не возбуждаются.', effects: { legitimacy: 2 }, stances: { specialists: 1, youth: 1, security: -0.5 } },
      { id: 'selective', name: 'Выборочные преследования', desc: 'Против наиболее активных оппонентов.', effects: { repression: 0.15, legitimacy: -2 }, stances: { security: 0.5, specialists: -1, youth: -1 } },
      { id: 'mass', name: 'Массовые преследования', desc: 'Тюремные сроки за участие в протестах и публикации.', effects: { repression: 0.4, legitimacy: -5 }, stances: { security: 1.5, specialists: -2, youth: -2, workers: -0.5 } },
    ],
  },
];

export const POLICY = Object.fromEntries(POLICIES.map((p) => [p.id, p])) as Record<string, Policy>;

export function lawOption(policy: string, option: string): LawOption | undefined {
  return POLICY[policy]?.options.find((o) => o.id === option);
}
