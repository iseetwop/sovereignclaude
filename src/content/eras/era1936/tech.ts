/**
 * Программы науки и производства эпохи 1936 г. (docs/eras/1936/SYSTEMS.md, §6; §10 оригинала):
 * программы с предпосылками и этапами, без фиксированного дерева. Открытия не привязаны к датам:
 * ядерная физика ведёт к атомному проекту только через накопленные знания.
 *
 * Стоимость — в расчётной единице ядра (реальные доллары) при эффективности науки 1.0;
 * срок — минимальный при полном финансировании.
 */
import type { TechDef } from '../types';
export type { TechDef, TechEffects } from '../types';

export const TECH_FIELDS: Record<string, string> = {
  military: 'Вооружение', industry: 'Промышленность', energy: 'Энергетика и топливо', bio: 'Медицина',
  digital: 'Связь и счётные машины', space: 'Ракеты', science: 'Фундаментальная наука',
};

export const STAGES = ['Замысел', 'Опыты', 'Прототип', 'Опытная партия', 'Серийное производство', 'Массовое применение'];

export const TECHS: TechDef[] = [
  { id: 'electrification', name: 'Электрификация', desc: 'Районные электростанции и сети: электропривод на заводах, свет в деревне.', field: 'energy', cost: 20, years: 6, requires: [], effects: { growth: 0.003 }, knownAt: 12000 },
  { id: 'radio_broadcast', name: 'Радиовещание и телевидение', desc: 'Радио в каждом доме и первые телепередачи: связь власти с населением.', field: 'digital', cost: 6, years: 3, requires: [], effects: { collection: 0.005, growth: 0.001 }, knownAt: 9000 },
  { id: 'radio_army', name: 'Радиосвязь в войсках', desc: 'Рации в штабах, танках и самолётах — управление подвижными соединениями.', field: 'digital', cost: 8, years: 3, requires: [], effects: { military: 0.05 } },
  { id: 'radar', name: 'Радиолокация', desc: 'Раннее обнаружение самолётов и кораблей: противовоздушная оборона и флот.', field: 'digital', cost: 15, years: 4, requires: ['radio_army'], effects: { military: 0.04, navy: 0.06 } },
  { id: 'cipher', name: 'Шифровальные и счётные машины', desc: 'Защита своей связи и вскрытие чужих шифров; механизация учёта.', field: 'digital', cost: 6, years: 3, requires: [], effects: { military: 0.03, research: 0.03, collection: 0.005 } },
  { id: 'monoplanes', name: 'Цельнометаллические монопланы', desc: 'Современные истребители и бомбардировщики с убирающимся шасси.', field: 'military', cost: 12, years: 3, requires: [], effects: { military: 0.06 } },
  { id: 'jet', name: 'Реактивный двигатель', desc: 'Авиация нового поколения. Долгая и рискованная программа.', field: 'military', cost: 40, years: 8, requires: ['monoplanes'], effects: { military: 0.06 } },
  { id: 'rockets', name: 'Ракетная техника', desc: 'Жидкостные ракеты: от опытов к оружию.', field: 'space', cost: 30, years: 8, requires: [], effects: { military: 0.02, research: 0.03 } },
  { id: 'motorization', name: 'Моторизация транспорта', desc: 'Грузовики и тягачи в хозяйстве и в снабжении армии.', field: 'industry', cost: 15, years: 4, requires: [], effects: { growth: 0.002, military: 0.03 } },
  { id: 'medium_tank', name: 'Средний танк с противоснарядной бронёй', desc: 'Основа новых бронетанковых войск.', field: 'military', cost: 14, years: 3, requires: ['motorization'], effects: { military: 0.08 } },
  { id: 'carriers', name: 'Авианосцы и палубная авиация', desc: 'Морская мощь нового типа.', field: 'military', cost: 25, years: 5, requires: ['monoplanes'], effects: { navy: 0.15 } },
  { id: 'submarines', name: 'Подводные лодки дальнего действия и гидроакустика', desc: 'Война на коммуникациях и борьба с ней.', field: 'military', cost: 12, years: 4, requires: [], effects: { navy: 0.1 } },
  { id: 'synth_fuel', name: 'Синтетическое топливо', desc: 'Бензин из угля: меньше зависимости от привозной нефти, но дорого.', field: 'energy', cost: 18, years: 4, requires: [], effects: { growth: 0.001, military: 0.01 } },
  { id: 'synth_rubber', name: 'Синтетический каучук', desc: 'Меньше зависимости от каучука колоний.', field: 'industry', cost: 14, years: 4, requires: [], effects: { growth: 0.001, military: 0.01 } },
  { id: 'mech_agri', name: 'Механизация сельского хозяйства', desc: 'Тракторы и комбайны высвобождают рабочие руки и поднимают урожаи.', field: 'industry', cost: 12, years: 5, requires: [], effects: { food: 0.08, growth: 0.002 } },
  { id: 'antibiotics', name: 'Антибактериальные препараты', desc: 'Сульфаниламиды и новые лекарства: меньше смертей от ран и инфекций.', field: 'bio', cost: 10, years: 5, requires: [], effects: { health: 0.03 } },
  { id: 'nuclear_physics', name: 'Ядерная физика', desc: 'Исследования атомного ядра. Практическая отдача неизвестна; без них атомного проекта не будет.', field: 'science', cost: 20, years: 6, requires: [], effects: { research: 0.05 } },
  { id: 'nuclear_weapons', name: 'Атомный проект', desc: 'Оружие на основе деления ядра — если накопленные знания покажут, что это возможно. Вызовет тревогу и санкции.', field: 'military', cost: 120, years: 6, requires: ['nuclear_physics', 'electrification'], effects: {}, special: 'nuclear' },
];

export const TECH = Object.fromEntries(TECHS.map((t) => [t.id, t])) as Record<string, TechDef>;

/** Чем государства уже владеют на 1 января 1936 г. (оценка по состоянию вооружений и хозяйства). */
export const KNOWN_1936: Record<string, string[]> = {
  USA: ['electrification', 'radio_broadcast', 'motorization', 'mech_agri', 'monoplanes', 'carriers', 'submarines'],
  GBR: ['electrification', 'radio_broadcast', 'carriers', 'submarines'],
  FRA: ['radio_broadcast', 'submarines'],
  DEU: ['radio_broadcast', 'cipher', 'synth_fuel'],
  ITA: ['radio_broadcast', 'submarines'],
  JPN: ['carriers', 'submarines'],
  SOV: ['monoplanes'],
  CAN: ['electrification', 'motorization'], AUS: ['radio_broadcast'], NZL: ['radio_broadcast'],
  NLD: ['radio_broadcast'], SWE: ['electrification', 'radio_broadcast'], CHE: ['electrification', 'radio_broadcast'],
};

/** Программы, которые уже ведутся на 1 января 1936 г.: [технология, достигнутый прогресс 0..1]. */
export const PROGRAMS_1936: Record<string, [string, number][]> = {
  GBR: [['radar', 0.3], ['monoplanes', 0.6], ['radio_army', 0.4]],
  DEU: [['monoplanes', 0.7], ['medium_tank', 0.25], ['synth_rubber', 0.45], ['radar', 0.25], ['motorization', 0.4]],
  SOV: [['medium_tank', 0.2], ['mech_agri', 0.5], ['electrification', 0.6], ['rockets', 0.15]],
  USA: [['radar', 0.15], ['radio_army', 0.3]],
  FRA: [['monoplanes', 0.45], ['medium_tank', 0.3]],
  JPN: [['monoplanes', 0.6]],
  ITA: [['monoplanes', 0.4]],
};
