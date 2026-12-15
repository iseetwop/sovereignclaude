/**
 * Группы интересов мира 2026 г. Группа — это не партия, а слой общества с общими интересами.
 * Отношение группы к политике складывается из объяснимых факторов (см. core/systems/politics.ts).
 */
import type { BudgetLine } from '../../../core/types';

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

export const GROUPS: Record<GroupId, GroupDef> = {
  business: {
    id: 'business', name: 'Деловые круги', desc: 'Владельцы и менеджеры компаний, финансисты. Ценят предсказуемость, низкие налоги на прибыль и открытые рынки.',
    budget: { infra: 0.5, research: 0.3, social: -0.3 }, tax: { direct: 1.5, indirect: 0.3, tariff: 0.4 },
    growth: 1.4, inflation: 0.8, unemployment: 0.1, war: -0.4, freedom: 0.3,
  },
  workers: {
    id: 'workers', name: 'Наёмные работники', desc: 'Занятые в промышленности, торговле и услугах. Чувствительны к ценам, занятости и социальным гарантиям.',
    budget: { social: 0.8, health: 0.6, infra: 0.2 }, tax: { direct: 0.6, indirect: 1.2, tariff: 0.3 },
    growth: 0.8, inflation: 1.3, unemployment: 1.5, war: -0.8, freedom: 0.3,
  },
  specialists: {
    id: 'specialists', name: 'Специалисты и средний класс', desc: 'Инженеры, врачи, учителя, ИТ-специалисты. Ценят образование, науку, свободы и верховенство права.',
    budget: { education: 0.8, research: 0.8, health: 0.4, court: 0.3 }, tax: { direct: 1.0, indirect: 0.6, tariff: 0.2 },
    growth: 1.0, inflation: 0.9, unemployment: 0.6, war: -0.8, freedom: 1.4,
  },
  pensioners: {
    id: 'pensioners', name: 'Пенсионеры', desc: 'Население старше 65 лет. Зависят от пенсий и здравоохранения; голосуют активнее других.',
    budget: { social: 1.4, health: 1.2 }, tax: { direct: 0.2, indirect: 1.0, tariff: 0.2 },
    growth: 0.3, inflation: 1.6, unemployment: 0.1, war: -0.3, freedom: 0.2,
  },
  youth: {
    id: 'youth', name: 'Молодёжь', desc: 'Люди 15–29 лет. Нуждаются в образовании, работе и жилье; первыми выходят на улицы.',
    budget: { education: 1.2, research: 0.3, social: 0.2 }, tax: { direct: 0.4, indirect: 0.7, tariff: 0.2 },
    growth: 0.9, inflation: 0.7, unemployment: 1.6, war: -1.0, freedom: 1.6,
  },
  rural: {
    id: 'rural', name: 'Сельские жители', desc: 'Фермеры и жители малых поселений. Зависят от аграрной поддержки, дорог и цен на топливо и продовольствие.',
    budget: { infra: 0.6, social: 0.6, health: 0.3 }, tax: { direct: 0.3, indirect: 1.0, tariff: -0.6 },
    growth: 0.5, inflation: 1.2, unemployment: 0.6, war: -0.3, freedom: 0.2,
  },
  security: {
    id: 'security', name: 'Силовые структуры', desc: 'Армия, спецслужбы, полиция. Ценят финансирование, статус и порядок; решающая сила в недемократических режимах.',
    budget: { military: 1.6, court: 0.3, education: -0.1, social: -0.2 }, tax: { direct: 0, indirect: 0, tariff: 0 },
    growth: 0.3, inflation: 0.3, unemployment: 0, war: 0.6, freedom: -1.0,
  },
  clergy: {
    id: 'clergy', name: 'Религиозные общины', desc: 'Духовенство и активные верующие. Отстаивают роль религии в обществе и традиционные ценности.',
    budget: { social: 0.4, education: 0.2 }, tax: { direct: 0.2, indirect: 0.4, tariff: 0 },
    growth: 0.2, inflation: 0.5, unemployment: 0.3, war: -0.2, freedom: -0.3,
  },
  officials: {
    id: 'officials', name: 'Государственный аппарат', desc: 'Чиновники всех уровней. Поддерживают сильное государство, ценят бюджет управления и не любят перемены.',
    budget: { admin: 1.5, court: 0.3 }, tax: { direct: -0.3, indirect: -0.3, tariff: -0.2 },
    growth: 0.3, inflation: 0.5, unemployment: 0, war: 0, freedom: -0.4,
  },
};

export const GROUP_IDS = Object.keys(GROUPS) as GroupId[];
