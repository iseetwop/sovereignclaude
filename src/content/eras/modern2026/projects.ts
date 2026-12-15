/**
 * Типы государственных проектов. Проект проходит этапы и вводится в эксплуатацию,
 * только после этого действует его эффект (§8 оригинала: «не мгновенно»).
 * cost — множитель к годовому выпуску провинции (не меньше minCost), months — срок при полном финансировании.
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
  /** область применения */
  scope: 'province' | 'country';
  stages: string[];
  effect: string;
  /** максимум уровней в провинции */
  maxLevel: number;
  module?: string;
}

export const PROJECT_TYPES: ProjectType[] = [
  { id: 'infra', name: 'Транспортная инфраструктура', desc: 'Дороги, железные дороги, мосты.', costShare: 0.06, minCost: 0.3, months: 24, load: 2, scope: 'province', stages: ['Проектирование', 'Строительство', 'Ввод в эксплуатацию'], effect: '+10% к инфраструктуре: выпуск провинции, скорость войск, снабжение', maxLevel: 5 },
  { id: 'industry', name: 'Индустриальный парк', desc: 'Промышленная зона с подведёнными сетями.', costShare: 0.08, minCost: 0.5, months: 30, load: 2, scope: 'province', stages: ['Проектирование', 'Строительство', 'Привлечение резидентов', 'Ввод в эксплуатацию'], effect: '+4% к выпуску на душу в провинции, −безработица', maxLevel: 5 },
  { id: 'power', name: 'Электростанция', desc: 'Генерирующие мощности для промышленности и городов.', costShare: 0.05, minCost: 0.8, months: 36, load: 2, scope: 'province', stages: ['Проектирование', 'Строительство', 'Пусконаладка', 'Ввод в эксплуатацию'], effect: '+2% к выпуску провинции и +0,02% к росту страны', maxLevel: 3 },
  { id: 'university', name: 'Университет', desc: 'Исследовательский университет.', costShare: 0.02, minCost: 0.3, months: 36, load: 1, scope: 'province', stages: ['Проектирование', 'Строительство', 'Набор преподавателей', 'Ввод в эксплуатацию'], effect: '+эффективность науки и рост образованности', maxLevel: 3 },
  { id: 'hospital', name: 'Медицинский центр', desc: 'Региональная клиническая больница.', costShare: 0.015, minCost: 0.15, months: 24, load: 1, scope: 'province', stages: ['Проектирование', 'Строительство', 'Ввод в эксплуатацию'], effect: '+здоровье населения, одобрение пенсионеров', maxLevel: 3 },
  { id: 'housing', name: 'Жилищная программа', desc: 'Массовое строительство доступного жилья.', costShare: 0.04, minCost: 0.3, months: 24, load: 2, scope: 'province', stages: ['Отвод земли', 'Строительство', 'Заселение'], effect: '−беспорядки в провинции, одобрение молодёжи и работников', maxLevel: 5 },
  { id: 'fort', name: 'Укреплённый район', desc: 'Оборонительные позиции, бункеры, минные поля.', costShare: 0.03, minCost: 0.2, months: 12, load: 1, scope: 'province', stages: ['Рекогносцировка', 'Строительство', 'Оснащение'], effect: '+оборона провинции, дольше осада', maxLevel: 5 },
  { id: 'base', name: 'Военная база', desc: 'Пункт базирования и склады.', costShare: 0.02, minCost: 0.3, months: 18, load: 1, scope: 'province', stages: ['Проектирование', 'Строительство', 'Ввод в эксплуатацию'], effect: '+снабжение войск в провинции и соседних', maxLevel: 2 },
  { id: 'port', name: 'Морской порт', desc: 'Глубоководный порт и терминалы.', costShare: 0.04, minCost: 0.6, months: 36, load: 2, scope: 'province', stages: ['Проектирование', 'Дноуглубление', 'Строительство терминалов', 'Ввод в эксплуатацию'], effect: '+пропускная способность торговых путей, +выпуск прибрежной провинции', maxLevel: 3, module: 'cities_trade' },
  { id: 'shipyard', name: 'Судостроительная программа', desc: 'Закладка серии боевых кораблей.', costShare: 0, minCost: 8, months: 48, load: 2, scope: 'country', stages: ['Проектирование', 'Закладка', 'Достройка на плаву', 'Ходовые испытания', 'Ввод в строй'], effect: '+боевая мощь флота', maxLevel: 99 },
];

export const PROJECT_TYPE = Object.fromEntries(PROJECT_TYPES.map((p) => [p.id, p])) as Record<string, ProjectType>;
