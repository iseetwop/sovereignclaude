/**
 * Государственные стройки 1930-х годов. Идентификаторы типов знает ядро; эпоха даёт названия,
 * этапы, сроки и стоимость (в расчётной единице ядра; стройки эпохи дешевле и дольше).
 */
import type { ProjectType } from '../types';
export type { ProjectType } from '../types';

export const PROJECT_TYPES: ProjectType[] = [
  { id: 'infra', name: 'Железные и шоссейные дороги', desc: 'Новые линии, мосты, вторые пути.', costShare: 0.06, minCost: 0.1, months: 30, load: 2, scope: 'province', stages: ['Изыскания', 'Земляные работы', 'Укладка пути', 'Сдача в эксплуатацию'], effect: '+10% к инфраструктуре: выпуск провинции, скорость войск, снабжение', maxLevel: 5 },
  { id: 'industry', name: 'Промышленное строительство', desc: 'Металлургический или машиностроительный завод.', costShare: 0.08, minCost: 0.15, months: 36, load: 2, scope: 'province', stages: ['Проект', 'Строительство корпусов', 'Монтаж оборудования', 'Пуск'], effect: '+4% к выпуску на душу в провинции, −безработица', maxLevel: 5 },
  { id: 'power', name: 'Электростанция', desc: 'Тепловая станция или плотина с гидростанцией.', costShare: 0.05, minCost: 0.2, months: 42, load: 2, scope: 'province', stages: ['Изыскания', 'Строительство', 'Пуск агрегатов', 'Ввод в эксплуатацию'], effect: '+2% к выпуску провинции и +0,02% к росту страны', maxLevel: 3 },
  { id: 'university', name: 'Университет или институт', desc: 'Учебный и исследовательский институт.', costShare: 0.02, minCost: 0.08, months: 36, load: 1, scope: 'province', stages: ['Проект', 'Строительство', 'Набор профессоров', 'Открытие'], effect: '+эффективность науки и рост образованности', maxLevel: 3 },
  { id: 'hospital', name: 'Больница', desc: 'Губернская больница с родильным отделением.', costShare: 0.015, minCost: 0.05, months: 24, load: 1, scope: 'province', stages: ['Проект', 'Строительство', 'Открытие'], effect: '+здоровье населения', maxLevel: 3 },
  { id: 'housing', name: 'Рабочие посёлки и жильё', desc: 'Дешёвые дома для рабочих и переселенцев.', costShare: 0.04, minCost: 0.1, months: 24, load: 2, scope: 'province', stages: ['Отвод земли', 'Строительство', 'Заселение'], effect: '−беспорядки в провинции, одобрение рабочих', maxLevel: 5 },
  { id: 'fort', name: 'Укреплённый район', desc: 'Долговременные огневые точки, рвы, заграждения.', costShare: 0.03, minCost: 0.06, months: 18, load: 1, scope: 'province', stages: ['Рекогносцировка', 'Бетонные работы', 'Вооружение'], effect: '+оборона провинции, дольше осада', maxLevel: 5 },
  { id: 'base', name: 'Военная база', desc: 'Казармы, склады, аэродром.', costShare: 0.02, minCost: 0.1, months: 18, load: 1, scope: 'province', stages: ['Проект', 'Строительство', 'Ввод в эксплуатацию'], effect: '+снабжение войск в провинции и соседних', maxLevel: 2 },
  { id: 'port', name: 'Морской порт', desc: 'Причалы, краны, склады и железнодорожные подъезды.', costShare: 0.04, minCost: 0.2, months: 36, load: 2, scope: 'province', stages: ['Изыскания', 'Дноуглубление', 'Строительство причалов', 'Ввод в эксплуатацию'], effect: '+пропускная способность торговых путей, +выпуск прибрежной провинции', maxLevel: 3, module: 'cities_trade' },
  { id: 'shipyard', name: 'Судостроительная программа', desc: 'Закладка серии крейсеров, эсминцев или линкоров.', costShare: 0, minCost: 2, months: 48, load: 2, scope: 'country', stages: ['Проект', 'Закладка', 'Спуск на воду', 'Достройка и испытания', 'Ввод в строй'], effect: '+боевая мощь флота', maxLevel: 99 },
];

export const PROJECT_TYPE = Object.fromEntries(PROJECT_TYPES.map((p) => [p.id, p])) as Record<string, ProjectType>;
