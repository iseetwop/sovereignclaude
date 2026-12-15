/**
 * Научно-технические программы (§9 оригинала: наука — это программы с этапами, а не мгновенные открытия).
 * Стоимость — в млрд $ при эффективности науки 1.0; срок — минимальный при полном финансировании.
 */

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
  field: 'digital' | 'energy' | 'bio' | 'military' | 'space' | 'industry';
  cost: number;
  years: number;
  requires: string[];
  effects: TechEffects;
  /** минимальный ВВП на душу ($), при котором технология считается освоенной на старте */
  knownAt?: number;
  /** особые последствия (санкции и т. п.) обрабатываются в системе науки */
  special?: 'nuclear';
}

export const STAGES = ['Гипотеза', 'Эксперимент', 'Прототип', 'Опытный образец', 'Производство', 'Массовое применение'];

export const TECHS: TechDef[] = [
  { id: 'semis_adv', name: 'Передовые полупроводники', desc: 'Собственное производство чипов по нормам 3 нм и тоньше.', field: 'digital', cost: 120, years: 6, requires: [], effects: { growth: 0.003, military: 0.03 }, knownAt: 999999 },
  { id: 'ai_frontier', name: 'Передовой искусственный интеллект', desc: 'Модели, автоматизирующие интеллектуальный труд.', field: 'digital', cost: 90, years: 4, requires: ['semis_adv'], effects: { growth: 0.006, research: 0.15, collection: 0.02 } },
  { id: 'ai_applied', name: 'Прикладной ИИ', desc: 'Внедрение ИИ в госуправление, медицину и промышленность.', field: 'digital', cost: 18, years: 3, requires: [], effects: { growth: 0.002, collection: 0.01 }, knownAt: 30000 },
  { id: 'quantum', name: 'Квантовые вычисления', desc: 'Квантовые компьютеры, полезные на практике.', field: 'digital', cost: 70, years: 8, requires: ['semis_adv'], effects: { research: 0.1, military: 0.03 } },
  { id: 'cyber', name: 'Киберзащита государства', desc: 'Защищённая инфраструктура и подразделения киберобороны.', field: 'digital', cost: 8, years: 2, requires: [], effects: { military: 0.02, collection: 0.005 }, knownAt: 25000 },
  { id: 'robotics', name: 'Промышленная робототехника', desc: 'Автоматизация производства смягчает нехватку рабочих рук.', field: 'industry', cost: 40, years: 5, requires: [], effects: { growth: 0.003, aging: 0.3 }, knownAt: 45000 },
  { id: 'batteries', name: 'Накопители энергии нового поколения', desc: 'Дешёвое хранение энергии для сетей и транспорта.', field: 'energy', cost: 35, years: 5, requires: [], effects: { growth: 0.002 } },
  { id: 'smr', name: 'Малые модульные реакторы', desc: 'Серийные атомные станции малой мощности.', field: 'energy', cost: 60, years: 7, requires: [], effects: { growth: 0.003 } },
  { id: 'fusion', name: 'Управляемый термоядерный синтез', desc: 'Энергетика с практически неограниченным топливом.', field: 'energy', cost: 400, years: 15, requires: ['smr', 'quantum'], effects: { growth: 0.012 } },
  { id: 'gene_med', name: 'Генная и клеточная медицина', desc: 'Лечение наследственных болезней и рака.', field: 'bio', cost: 45, years: 6, requires: [], effects: { health: 0.03, aging: 0.1 } },
  { id: 'vaccines', name: 'Платформа быстрых вакцин', desc: 'Вакцина от новой инфекции за 100 дней.', field: 'bio', cost: 10, years: 3, requires: [], effects: { health: 0.01 }, knownAt: 35000 },
  { id: 'agro_bio', name: 'Засухоустойчивые культуры', desc: 'Генетически улучшенные сорта для засушливых регионов.', field: 'bio', cost: 6, years: 4, requires: [], effects: { food: 0.08 }, knownAt: 40000 },
  { id: 'drones', name: 'Массовые ударные беспилотники', desc: 'Дешёвые дроны и средства борьбы с ними.', field: 'military', cost: 6, years: 2, requires: [], effects: { military: 0.08 } },
  { id: 'hypersonic', name: 'Гиперзвуковое оружие', desc: 'Манёвренные ракеты, трудные для перехвата.', field: 'military', cost: 30, years: 5, requires: [], effects: { military: 0.05, navy: 0.05 } },
  { id: 'missile_defense', name: 'Эшелонированная ПРО', desc: 'Перехват ракет и беспилотников на всех высотах.', field: 'military', cost: 50, years: 6, requires: ['semis_adv'], effects: { military: 0.05 } },
  { id: 'naval_next', name: 'Флот нового поколения', desc: 'Автономные надводные и подводные аппараты.', field: 'military', cost: 45, years: 7, requires: ['ai_applied'], effects: { navy: 0.2 } },
  { id: 'space_reuse', name: 'Многоразовые ракеты', desc: 'Дешёвый доступ в космос.', field: 'space', cost: 25, years: 5, requires: [], effects: { growth: 0.001, military: 0.02 } },
  { id: 'sat_constellation', name: 'Спутниковые группировки', desc: 'Связь и разведка из космоса в реальном времени.', field: 'space', cost: 30, years: 4, requires: ['space_reuse'], effects: { military: 0.05, growth: 0.001 } },
  { id: 'nuclear_weapons', name: 'Ядерное оружие', desc: 'Создание ядерного арсенала. Вызовет санкции и тревогу соседей.', field: 'military', cost: 25, years: 6, requires: [], effects: {}, special: 'nuclear' },
];

export const TECH = Object.fromEntries(TECHS.map((t) => [t.id, t])) as Record<string, TechDef>;

/** Кто уже владеет передовыми полупроводниками и ИИ на 2026 г. (оценка) */
export const KNOWN_2026: Record<string, string[]> = {
  USA: ['semis_adv', 'ai_frontier', 'space_reuse', 'sat_constellation', 'drones', 'missile_defense', 'quantum', 'hypersonic'],
  CHN: ['ai_frontier', 'space_reuse', 'sat_constellation', 'drones', 'hypersonic'],
  TWN: ['semis_adv'], KOR: ['semis_adv'], JPN: ['missile_defense'], ISR: ['missile_defense', 'drones'],
  RUS: ['hypersonic', 'drones'], UKR: ['drones'], IRN: ['drones'], TUR: ['drones'], GBR: ['ai_frontier'], FRA: ['missile_defense'],
  IND: ['space_reuse'],
};
