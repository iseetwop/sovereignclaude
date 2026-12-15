/**
 * Экономика: выпуск провинций, налоги, бюджет, долг, инфляция, рост.
 * Главное уравнение (§6 оригинала), проверяется тестами для каждого месяца:
 *   казна_на_конец = казна_на_начало + доходы − расходы + заимствования − погашение основного долга
 * Все суммы — в млрд $; ставки и доли — в долях единицы в год.
 */
import type { Country, GameState, LedgerMonth, BudgetLine, ProvinceId } from '../types';
import {
  WORLD, REVENUE_SHARE, DEFICIT, DEBT, MILSPEND, GROWTH, OTHER_REVENUE, OIL_IMPORT, RATE_ADJ, RESERVE_CURRENCY,
} from '../content';
import { lawOption } from '../content';
import { TECH } from '../content';
import { PROJECT_TYPE } from '../content';
import { clamp, ctrlProvs, ownedProvs, colonyProvs, warsOf, treatiesOf, isPlayer, news, nextId, sum } from '../state';
import { formatMonth, ymdArray, toJDN } from '../calendar';
import { money, pct } from '../format';
import { moduleHook } from '../modules';

export const BASE_DIRECT = 0.6;
export const BASE_INDIRECT = 0.6;
export const TARIFF_REF = 0.05;
export const BUDGET_LINES: BudgetLine[] = ['admin', 'military', 'infra', 'education', 'health', 'social', 'research', 'court'];
export const BUDGET_NAMES: Record<BudgetLine, string> = {
  admin: 'Государственное управление', military: 'Оборона', infra: 'Инфраструктура', education: 'Образование', health: 'Здравоохранение',
  social: 'Социальная защита и пенсии', research: 'Наука', court: 'Суды и правопорядок',
};
export const REV_NAMES: Record<string, string> = {
  direct: 'Прямые налоги', indirect: 'Косвенные налоги', tariff: 'Пошлины', other: 'Ренты и прочие доходы', aid: 'Субсидии от других стран',
  emission: 'Эмиссия', transit: 'Транзитные сборы', reserves: 'Продажа резервов', colonies: 'Доходы от колоний', misc: 'Прочее',
};
export const EXP_NAMES: Record<string, string> = {
  ...BUDGET_NAMES, interest: 'Проценты по долгу', aid: 'Субсидии другим странам', projects: 'Государственные проекты',
  recruit: 'Набор и снаряжение войск', relief: 'Чрезвычайные расходы', diplomacy: 'Дипломатия', reserves: 'Покупка резервов',
  colonial: 'Колониальное управление и гарнизоны', misc: 'Прочее',
};

export interface Factor { label: string; value: number }

// ---------------------------------------------------------------------------
export function provinceOutput(s: GameState, id: ProvinceId): number {
  const p = s.provinces[id];
  return ((p.pop * p.pc) / 1e9) * (1 - p.dmg);
}

/**
 * ВВП страны: выпуск подконтрольных провинций метрополии; с оккупированных чужих — половина
 * (реквизиции, разруха). Колонии в ВВП метрополии не входят: у них своё хозяйство (`colonyGdp`).
 */
export function countryGdp(s: GameState, c: Country): number {
  let g = 0;
  for (const id of ctrlProvs(s, c.id)) {
    const p = s.provinces[id];
    if (p.o === c.id && p.colony) continue;
    const out = provinceOutput(s, id);
    g += p.o === c.id ? out : out * 0.5;
  }
  return g;
}

/** Выпуск собственных колоний под нашим контролем. */
export function colonyGdp(s: GameState, c: Country): number {
  let g = 0;
  for (const id of colonyProvs(s, c.id)) if (s.provinces[id].c === c.id) g += provinceOutput(s, id);
  return g;
}

/**
 * Колонии: доход метрополии (налоги колониальных администраций, «домашние расходы», концессии) и
 * расходы на колониальное управление и гарнизоны. Доли — оценка по британской Индии 1930-х годов
 * (переводы в метрополию около 1% выпуска колонии); законы об управлении колониями их меняют.
 */
export function colonyFlows(s: GameState, c: Country): { rev: number; exp: number; gdp: number } {
  const gdp = colonyGdp(s, c);
  if (gdp <= 0) return { rev: 0, exp: 0, gdp: 0 };
  return { rev: gdp * 0.012 * Math.max(0, 1 + lawSum(c, 'colonyRevenue')), exp: gdp * 0.004, gdp };
}

export const gdpPerCapita = (c: Country) => (c.eco.gdp * 1e9) / Math.max(1, c.demo.total);

export function lawSum(c: Country, key: keyof import('../content').LawEffects): number {
  let v = 0;
  for (const [pid, oid] of Object.entries(c.laws)) {
    const o = lawOption(pid, oid);
    const e = o?.effects[key];
    if (e) v += e * (c.lawImpl[pid] ?? 1);
  }
  return v;
}
export function techSum(c: Country, key: keyof import('../content').TechEffects): number {
  let v = 0;
  for (const [tid, lvl] of Object.entries(c.tech.known)) {
    const e = TECH[tid]?.effects[key];
    if (e && lvl >= 1) v += e;
  }
  return v;
}

export function collectionRate(s: GameState, c: Country): number {
  const base = c.eco.collection * (1 + lawSum(c, 'collection') + techSum(c, 'collection'));
  const occupied = occupiedShare(s, c);
  return clamp(base * (0.8 + 0.2 * (c.stability / 100)) * (1 - occupied * 0.5), 0.2, 1.1);
}

export function opennessEff(c: Country): number {
  return clamp(c.eco.openness + lawSum(c, 'openness'), 0.03, 2);
}
export function importsYear(c: Country): number {
  const t = c.eco.tax.tariff;
  return opennessEff(c) * c.eco.gdp * clamp((1 - 1.2 * t) / (1 - 1.2 * TARIFF_REF), 0.2, 1.2);
}

/** Доля собственного выпуска под чужим контролем. */
export function occupiedShare(s: GameState, c: Country): number {
  let all = 0, lost = 0;
  for (const id of ownedProvs(s, c.id)) {
    const out = provinceOutput(s, id);
    all += out;
    if (s.provinces[id].c !== c.id) lost += out;
  }
  return all > 0 ? lost / all : 0;
}

export function sanctionPressure(s: GameState, c: Country): number {
  let v = 0;
  for (const t of s.treaties) {
    if (t.type !== 'sanction' || t.status !== 'in_force') continue;
    if (t.parties[1] === c.id) v += c.trade[t.parties[0]] ?? 0.004;
    else if (t.parties[0] === c.id) v += (c.trade[t.parties[1]] ?? 0) * 0.3;
  }
  return clamp(v, 0, 0.9);
}

// ---------------------------------------------------------------------------
/** Годовые потоки бюджета при текущих параметрах (для интерфейса и прогноза). */
export function annualFlows(s: GameState, c: Country): { rev: Record<string, number>; exp: Record<string, number> } {
  const e = c.eco, gdp = e.gdp, coll = collectionRate(s, c);
  const o = OTHER_REVENUE[c.id];
  const rev: Record<string, number> = {
    direct: e.tax.direct * BASE_DIRECT * gdp * coll,
    indirect: e.tax.indirect * BASE_INDIRECT * gdp * coll,
    tariff: e.tax.tariff * importsYear(c) * coll,
    other: o ? o.share * gdp * (1 - o.oil + o.oil * s.world.oil) : (c.flags.microGrants ?? 0.01) * gdp,
    aid: 0,
    emission: e.printing * 12,
  };
  const exp: Record<string, number> = {};
  for (const l of BUDGET_LINES) exp[l] = e.budget[l] * gdp;
  exp.interest = interestYear(c);
  exp.aid = 0;
  for (const t of treatiesOf(s, c.id, 'subsidy')) {
    if (t.status !== 'in_force') continue;
    const amt = Number(t.terms.amount) || 0;
    if (t.parties[0] === c.id) exp.aid += amt;
    else if (t.parties[1] === c.id) rev.aid += amt;
  }
  exp.projects = projectSpendMonthly(s, c) * 12;
  const col = colonyFlows(s, c);
  if (col.gdp > 0) { rev.colonies = col.rev; exp.colonial = col.exp; }
  const extra = moduleHook(s, 'annualFlows', c) as { rev?: Record<string, number>; exp?: Record<string, number> }[];
  for (const x of extra) {
    for (const [k, v] of Object.entries(x.rev ?? {})) rev[k] = (rev[k] ?? 0) + v;
    for (const [k, v] of Object.entries(x.exp ?? {})) exp[k] = (exp[k] ?? 0) + v;
  }
  return { rev, exp };
}

export function interestYear(c: Country): number {
  const loanP = sum(c.eco.loans.map((l) => l.principal));
  const market = Math.max(0, c.eco.debt - loanP);
  return market * c.eco.avgRate + sum(c.eco.loans.map((l) => l.principal * l.rate));
}

export function projectSpendMonthly(s: GameState, c: Country): number {
  let v = 0;
  for (const p of s.projects) {
    if (p.country !== c.id || p.status !== 'executing') continue;
    v += p.cost / Math.max(1, p.duration / 30.4);
  }
  return v;
}

// ---------------------------------------------------------------------------
export function rateFactors(s: GameState, c: Country): Factor[] {
  const e = c.eco, gdp = Math.max(1e-6, e.gdp);
  const f: Factor[] = [];
  f.push({ label: 'Мировая реальная ставка', value: 0.015 + s.world.cycle * 0.005 });
  f.push({ label: 'Ожидаемая инфляция', value: clamp(e.inflation, -0.01, 3) * 0.9 });
  const reserve = RESERVE_CURRENCY[c.id] ?? 0;
  const dr = e.debt / gdp;
  if (dr > 0.6) f.push({ label: `Госдолг ${pct(dr, 0)} ВВП`, value: (dr - 0.6) * 0.02 * (1 - reserve * 0.7) });
  const def = (e.expense - e.revenue) / gdp;
  if (def > 0.03) f.push({ label: `Дефицит ${pct(def, 1)} ВВП`, value: (def - 0.03) * 0.25 });
  const recentDefault = (c.flags.defaultDay ?? -1e9) > s.clock.day - 3 * 365;
  if (e.defaults > 0) f.push({ label: 'Кредитная история (дефолты)', value: e.defaults * 0.01 + (recentDefault ? 0.05 : 0) });
  if (c.stability < 50) f.push({ label: 'Политическая нестабильность', value: (50 - c.stability) * 0.0004 });
  if (warsOf(s, c.id).length) f.push({ label: 'Война', value: 0.01 + occupiedShare(s, c) * 0.05 });
  const sp = sanctionPressure(s, c);
  if (sp > 0.05) f.push({ label: 'Санкции', value: sp * 0.04 });
  const pc = gdpPerCapita(c);
  if (pc < 15000) f.push({ label: 'Развивающийся рынок', value: pc < 5000 ? 0.025 : 0.01 });
  const law = lawSum(c, 'rate');
  if (law) f.push({ label: 'Институты (законы)', value: law });
  if (RATE_ADJ[c.id]) f.push({ label: 'Структура рынка капитала', value: RATE_ADJ[c.id] });
  if (reserve) f.push({ label: 'Резервная валюта', value: -0.006 * reserve });
  if (e.printing > 0 && c.laws.cbank === 'independent') f.push({ label: 'Эмиссия вопреки ЦБ', value: 0.01 });
  if (e.arrears > 0) f.push({ label: 'Просрочки платежей', value: 0.02 });
  return f;
}
export const marketRate = (s: GameState, c: Country) => Math.max(0.002, sum(rateFactors(s, c).map((x) => x.value)));

/** Есть ли доступ к рынку заимствований. */
export function marketAccess(s: GameState, c: Country): { ok: boolean; reason: string } {
  const e = c.eco, reserve = RESERVE_CURRENCY[c.id] ?? 0;
  const limit = 1.4 + reserve * 1.6 + (c.id === 'JPN' ? 1.2 : 0);
  if ((c.flags.defaultDay ?? -1e9) > s.clock.day - 2 * 365) return { ok: false, reason: 'после дефолта рынки закрыты на два года' };
  if (e.debt / Math.max(1e-6, e.gdp) > limit) return { ok: false, reason: `долг выше ${pct(limit, 0)} ВВП — инвесторы не покупают новые бумаги` };
  if (e.marketRate > 0.35) return { ok: false, reason: 'ставка выше 35% — рынок фактически закрыт' };
  return { ok: true, reason: '' };
}

// ---------------------------------------------------------------------------
export function growthFactors(s: GameState, c: Country): Factor[] {
  const e = c.eco, gdp = Math.max(1e-6, e.gdp);
  const f: Factor[] = [{ label: 'Потенциал экономики', value: e.potential }];
  f.push({ label: 'Стабильность', value: (c.stability - 60) * 0.0003 });
  const wars = warsOf(s, c.id);
  if (wars.length) f.push({ label: 'Война', value: -0.008 - c.mil.exhaustion * 0.02 });
  const occ = occupiedShare(s, c);
  if (occ > 0.005) f.push({ label: 'Оккупация территорий', value: -occ * 0.05 });
  const dmg = damageShare(s, c);
  if (dmg > 0.005) f.push({ label: 'Разрушения', value: -dmg * 0.1 });
  const sp = sanctionPressure(s, c);
  if (sp > 0.003) f.push({ label: 'Санкции и разрыв торговли', value: -sp * Math.min(1, opennessEff(c)) * 0.12 });
  let tr = 0;
  for (const t of treatiesOf(s, c.id, 'trade')) for (const p of t.parties) if (p !== c.id) tr += c.trade[p] ?? 0.005;
  if (tr > 0) f.push({ label: 'Торговые соглашения', value: tr * opennessEff(c) * 0.03 });
  f.push({ label: 'Мировая конъюнктура', value: s.world.cycle * 0.012 * (0.5 + Math.min(1, opennessEff(c))) });
  const o = OTHER_REVENUE[c.id];
  if (o && o.oil > 0) f.push({ label: 'Цены на нефть', value: (s.world.oil - 1) * o.share * o.oil * 0.3 });
  if (OIL_IMPORT[c.id]) f.push({ label: 'Цены на нефть (импорт)', value: -(s.world.oil - 1) * OIL_IMPORT[c.id] * 0.8 });
  const dr = e.debt / gdp;
  if (dr > 0.9) f.push({ label: 'Бремя госдолга', value: -(dr - 0.9) * 0.006 });
  if (e.inflation > 0.08) f.push({ label: 'Высокая инфляция', value: -Math.min(0.08, (e.inflation - 0.08) * 0.08) });
  const burden = (e.tax.direct * BASE_DIRECT + e.tax.indirect * BASE_INDIRECT) * e.collection + e.tax.tariff * opennessEff(c) + (OTHER_REVENUE[c.id]?.share ?? 0);
  if (burden > 0.4) f.push({ label: 'Налоговая нагрузка', value: -(burden - 0.4) * 0.06 });
  if (e.tax.tariff > TARIFF_REF) f.push({ label: 'Пошлины', value: -(e.tax.tariff - TARIFF_REF) * 0.06 * Math.min(1, opennessEff(c)) });
  f.push({ label: 'Инфраструктура (бюджет)', value: (e.budget.infra - 0.025) * 0.25 });
  f.push({ label: 'Образование (бюджет)', value: (e.budget.education - 0.045) * 0.1 });
  f.push({ label: 'Наука (бюджет)', value: (e.budget.research - 0.01) * 0.3 });
  const lg = lawSum(c, 'growth');
  if (lg) f.push({ label: 'Законы', value: lg });
  const tg = techSum(c, 'growth');
  if (tg) f.push({ label: 'Технологии', value: tg });
  if (c.mil.mobilization > 0.02) f.push({ label: 'Мобилизация', value: -c.mil.mobilization * 0.03 });
  if (e.arrears > 0) f.push({ label: 'Неплатежи государства', value: -Math.min(0.03, (e.arrears / gdp) * 0.5) });
  const aging = c.demo.c2 - 0.1;
  if (aging > 0) f.push({ label: 'Старение населения', value: -aging * 0.03 * (1 - Math.min(1, techSum(c, 'aging'))) });
  const shock = c.flags.growthShock ?? 0;
  if (shock) f.push({ label: 'Кризисные явления', value: shock });
  for (const extra of moduleHook(s, 'growthFactors', c) as Factor[][]) f.push(...extra);
  return f;
}
export const realGrowth = (s: GameState, c: Country) => sum(growthFactors(s, c).map((x) => x.value));

export function damageShare(s: GameState, c: Country): number {
  let all = 0, d = 0;
  for (const id of ownedProvs(s, c.id)) {
    const p = s.provinces[id];
    const out = (p.pop * p.pc) / 1e9;
    all += out;
    d += out * p.dmg;
  }
  return all > 0 ? d / all : 0;
}

// ---------------------------------------------------------------------------
export function inflationFactors(s: GameState, c: Country): Factor[] {
  const e = c.eco, gdp = Math.max(1e-6, e.gdp);
  const f: Factor[] = [{ label: 'Цель денежных властей', value: WORLD.inflationTarget }];
  if (e.printed12 > 0) f.push({ label: 'Эмиссия за 12 месяцев', value: (e.printed12 / gdp) * 2.2 });
  const def = (e.expense - e.revenue + e.printing * 12) / gdp;
  if (c.laws.cbank === 'government' && def > 0.05) f.push({ label: 'Монетизация дефицита', value: (def - 0.05) * 0.3 });
  if (warsOf(s, c.id).length) f.push({ label: 'Война', value: 0.015 + occupiedShare(s, c) * 0.05 });
  const sp = sanctionPressure(s, c);
  if (sp > 0.05) f.push({ label: 'Санкции', value: sp * 0.03 });
  if (OIL_IMPORT[c.id]) f.push({ label: 'Нефть', value: (s.world.oil - 1) * 0.02 });
  if (e.tax.tariff > TARIFF_REF) f.push({ label: 'Пошлины', value: (e.tax.tariff - TARIFF_REF) * 0.12 });
  const li = lawSum(c, 'inflation');
  if (li) f.push({ label: 'Законы', value: li });
  const bias = c.flags.inflBias ?? 0;
  if (Math.abs(bias) > 0.001) f.push({ label: 'Инерция цен', value: bias });
  if (c.demo.food < 0.9) f.push({ label: 'Нехватка продовольствия', value: (0.9 - c.demo.food) * 0.5 });
  for (const extra of moduleHook(s, 'inflationFactors', c) as Factor[][]) f.push(...extra);
  return f;
}

// ---------------------------------------------------------------------------
/** Калибровка экономики на старте: ставки налогов и бюджет подбираются так, чтобы совпасть с оценками 2026 г. */
export function initEconomy(s: GameState, c: Country) {
  const e = c.eco;
  const gdp = countryGdp(s, c);
  e.gdp = gdp;
  const pc = gdpPerCapita(c);
  const income = clamp(Math.log10(Math.max(500, pc) / 1500) / 1.5, 0, 1);
  const revShare = REVENUE_SHARE[c.id] ?? clamp(0.13 + 0.07 * Math.log10(Math.max(500, pc) / 1000) + (c.regime === 'dem' && pc > 20000 ? 0.08 : 0), 0.08, 0.45);
  const o = OTHER_REVENUE[c.id];
  // Малые островные государства живут на гранты и сборы (рыболовные лицензии, договоры о свободной ассоциации)
  const micro = gdp < 5 && !o;
  const floor = WORLD.fiscalFloor ?? 0.08;
  const otherShare = o ? o.share : micro ? 0.2 : 0.01;
  if (micro) c.flags.microGrants = 0.2;
  e.collection = 0.9;
  const coll = collectionRate(s, c);
  e.tax.tariff = pc > 25000 ? 0.03 : pc > 8000 ? 0.06 : 0.1;
  if (c.laws.trade === 'protectionist') e.tax.tariff += 0.06;
  if (c.id === 'USA') e.tax.tariff = 0.15;
  const tariffRev = e.tax.tariff * importsYear(c) * coll;
  const need = Math.max(floor / 2 * gdp, revShare * gdp - otherShare * gdp - tariffRev);
  const directShare = 0.35 + 0.25 * income;
  e.tax.direct = clamp((need * directShare) / (BASE_DIRECT * gdp * coll), 0.02, 0.7);
  e.tax.indirect = clamp((need * (1 - directShare)) / (BASE_INDIRECT * gdp * coll), 0.02, 0.4);
  // Долг и ставки
  e.debt = (DEBT[c.id] ?? (pc < 4000 ? 0.5 : 0.55)) * gdp;
  e.revenue = revShare * gdp;
  const deficit = DEFICIT[c.id] ?? (micro ? 0.005 : pc < 4000 ? 0.04 : 0.03);
  e.expense = e.revenue + deficit * gdp;
  c.flags.inflBias = 0;
  e.marketRate = marketRate(s, c);
  // Средняя ставка по накопленному долгу ниже рыночной: длинные выпуски прошлых лет, льготные кредиты
  e.avgRate = clamp(e.marketRate * 0.75, 0.004, e.inflation > 0.3 ? 0.06 : 0.12);
  // Бюджет
  const interest = interestYear(c);
  const nonInterest = Math.max(floor * gdp, e.expense - interest);
  const mil = Math.min(nonInterest * 0.7, (MILSPEND[c.id] ?? (c.regime === 'aut' ? 0.02 : 0.013)) * gdp);
  const rest = Math.max(floor / 2 * gdp, nonInterest - mil);
  const rich = WORLD.budgetShares?.rich ?? { social: 0.42, health: 0.2, education: 0.14, admin: 0.1, infra: 0.08, research: 0.03, court: 0.03 };
  const poor = WORLD.budgetShares?.poor ?? { social: 0.2, health: 0.12, education: 0.22, admin: 0.2, infra: 0.18, research: 0.01, court: 0.07 };
  for (const k of Object.keys(rich) as (keyof typeof rich)[]) {
    const share = poor[k] + (rich[k] - poor[k]) * income;
    e.budget[k] = (rest * share) / gdp;
  }
  e.budget.military = mil / gdp;
  // Требования законов к минимальному финансированию соблюдены на старте
  for (const [pid, oid] of Object.entries(c.laws)) {
    const req = lawOption(pid, oid)?.requires;
    if (req && e.budget[req.line] < req.min) e.budget[req.line] = req.min;
  }
  for (const l of BUDGET_LINES) e.budget[l] = Math.round(e.budget[l] * 10000) / 10000;
  // Пересчёт фактических потоков и уравнивание дефицита к оценке
  const fl = annualFlows(s, c);
  e.revenue = sum(Object.values(fl.rev));
  e.expense = sum(Object.values(fl.exp));
  e.treasury = Math.max(0.05, (e.expense / 12) * (pc > 15000 ? 2 : 1.2));
  e.monthStart = e.treasury;
  e.acc = { rev: {}, exp: {}, fin: 0, principal: 0 };
  e.marketRate = marketRate(s, c);
  c.expect = { budget: { ...e.budget }, tax: { ...e.tax } };
  // Инфляция: инерционная часть объясняет разрыв между фактом и равновесием
  const eq = sum(inflationFactors(s, c).map((x) => x.value));
  c.flags.inflBias = e.inflation - eq;
  // Потенциал роста: структурная часть так, чтобы стартовый рост совпал с оценкой
  const target = GROWTH[c.id] ?? 0.012 + 0.035 * clamp((Math.log10(40000) - Math.log10(Math.max(500, pc))) / 1.6, 0, 1);
  e.potential = 0;
  const g0 = realGrowth(s, c);
  e.potential = target - g0;
  e.growth = target;
  // Естественная безработица — без вклада законов, чтобы старт был равновесным
  c.flags.uNat = e.unemployment - lawSum(c, 'unemployment');
}

// ---------------------------------------------------------------------------
/** Записать разовую операцию в текущем месяце (изменяет казну сразу). */
export function spend(c: Country, line: string, amount: number) {
  c.eco.treasury -= amount;
  c.eco.acc.exp[line] = (c.eco.acc.exp[line] ?? 0) + amount;
}
export function earn(c: Country, line: string, amount: number) {
  c.eco.treasury += amount;
  c.eco.acc.rev[line] = (c.eco.acc.rev[line] ?? 0) + amount;
}
export function borrowMarket(s: GameState, c: Country, amount: number): boolean {
  if (amount <= 0) return false;
  const acc = marketAccess(s, c);
  if (!acc.ok) return false;
  const e = c.eco;
  const rate = marketRate(s, c);
  const market = Math.max(0, e.debt - sum(e.loans.map((l) => l.principal)));
  e.avgRate = (e.avgRate * market + rate * amount) / Math.max(1e-9, market + amount);
  e.debt += amount;
  e.treasury += amount;
  e.acc.fin += amount;
  return true;
}
export function repayMarket(c: Country, amount: number): number {
  const e = c.eco;
  const market = Math.max(0, e.debt - sum(e.loans.map((l) => l.principal)));
  const x = Math.min(amount, market, Math.max(0, e.treasury));
  e.debt -= x;
  e.treasury -= x;
  e.acc.principal += x;
  return x;
}

// ---------------------------------------------------------------------------
/** Ежемесячный расчёт экономики страны. Возвращает запись бухгалтерской книги. */
export function monthlyEconomy(s: GameState, c: Country): LedgerMonth {
  const e = c.eco;
  const [y, m] = ymdArray(s.clock.day, s.clock.calendar);
  // Ключ относится к завершившемуся месяцу
  const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
  const key = `${py}-${pm}`;
  if (e.ledger.length && e.ledger[e.ledger.length - 1].key === key) return e.ledger[e.ledger.length - 1];

  e.gdp = countryGdp(s, c);
  e.marketRate = marketRate(s, c);
  const fl = annualFlows(s, c);
  const rev: Record<string, number> = { ...e.acc.rev };
  const exp: Record<string, number> = { ...e.acc.exp };
  for (const [k, v] of Object.entries(fl.rev)) if (v) rev[k] = (rev[k] ?? 0) + v / 12;
  for (const [k, v] of Object.entries(fl.exp)) if (v) exp[k] = (exp[k] ?? 0) + v / 12;
  const regRev = sum(Object.values(fl.rev)) / 12;
  const regExp = sum(Object.values(fl.exp)) / 12;
  // Субсидии: деньги реально переходят от плательщика (если он способен платить)
  e.treasury += regRev - regExp;
  // Погашение займов по графику; в срок — целиком, а при нехватке денег заём пролонгируется по рыночной ставке
  for (const l of e.loans) {
    if (l.amortize > 0) {
      const x = Math.min(l.amortize, l.principal);
      l.principal -= x; e.debt -= x; e.treasury -= x; e.acc.principal += x;
    }
    if (s.clock.day >= l.maturity && l.principal > 0) {
      if (e.treasury >= l.principal) {
        e.treasury -= l.principal; e.debt -= l.principal; e.acc.principal += l.principal; l.principal = 0;
      } else {
        l.maturity = s.clock.day + 365;
        l.rate = Math.max(l.rate, e.marketRate);
      }
    }
  }
  e.loans = e.loans.filter((l) => l.principal > 1e-6);
  // Финансирование дефицита
  const monthlyNeed = regExp;
  const minCash = monthlyNeed * 0.5;
  const auto = !isPlayer(s, c.id) || s.player.delegation.autoBorrow;
  if (e.treasury < minCash && auto) {
    const need = minCash * 2 - e.treasury;
    borrowMarket(s, c, need);
  }
  // Погашение просрочек из свободных средств
  if (e.arrears > 0 && e.treasury > minCash) {
    const x = Math.min(e.arrears, e.treasury - minCash);
    e.arrears -= x;
    e.treasury -= x;
    exp.arrears = (exp.arrears ?? 0) + x;
  }
  // Кассовый разрыв
  let gap = 0;
  if (e.treasury < 0) {
    gap = -e.treasury;
    e.arrears += gap;
    e.treasury = 0;
    // Невыплаченное — это не расход в этом месяце: уменьшаем учтённые расходы пропорционально
    const totalExp = sum(Object.values(exp));
    for (const k of Object.keys(exp)) exp[k] -= (exp[k] / totalExp) * gap;
    onCashGap(s, c, gap);
  }
  // Ставка по старому долгу постепенно сходится к рыночной (рефинансирование ~6 лет)
  e.avgRate += (e.marketRate - e.avgRate) / 72;
  // Инфляция и обесценение долга в местной валюте
  const infEq = sum(inflationFactors(s, c).map((x) => x.value));
  const speed = c.laws.cbank === 'independent' ? 0.09 : 0.05;
  e.inflation = clamp(e.inflation + (infEq - e.inflation) * speed, -0.03, 6);
  c.flags.inflBias = (c.flags.inflBias ?? 0) * 0.985;
  e.priceIndex *= 1 + e.inflation / 12;
  const excess = Math.max(0, e.inflation - s.world.inflation);
  if (excess > 0) {
    const erosion = e.debt * 0.6 * Math.min(0.08, excess / 12);
    e.debt -= erosion;
  }
  e.printed12 = e.printed12 * (11 / 12) + e.printing;
  // Рост и выпуск провинций
  const g = realGrowth(s, c);
  e.growth = g;
  const popG = c.demo.growth;
  const pcGrowth = (g - popG + s.world.inflation) / 12;
  for (const id of ctrlProvs(s, c.id)) {
    const p = s.provinces[id];
    const local = p.o === c.id ? 0 : -0.02 / 12;
    p.pc *= 1 + pcGrowth + local;
    if (p.dmg > 0) p.dmg = Math.max(0, p.dmg - 0.012 - (c.eco.budget.infra > 0.02 ? 0.006 : 0));
  }
  // Безработица (закон Оукена, упрощённо)
  const uNat = clamp((c.flags.uNat ?? 0.06) + lawSum(c, 'unemployment'), 0.015, 0.45);
  e.unemployment = clamp(e.unemployment + (uNat - e.unemployment) * 0.05 - (g - e.potential) * 0.03 - c.mil.mobilization * 0.002, 0.01, 0.5);
  c.flags.growthShock = Math.abs(c.flags.growthShock ?? 0) < 0.0005 ? 0 : (c.flags.growthShock ?? 0) * 0.85;
  // Ожидания общества медленно подстраиваются под факт
  for (const l of BUDGET_LINES) c.expect.budget[l] += (e.budget[l] - c.expect.budget[l]) / 36;
  for (const k of ['direct', 'indirect', 'tariff'] as const) c.expect.tax[k] += (e.tax[k] - c.expect.tax[k]) / 36;
  // Запись книги
  const totalRev = sum(Object.values(rev));
  const totalExp = sum(Object.values(exp));
  const entry: LedgerMonth = {
    key, revenue: round4(rev), expense: round4(exp), financing: e.acc.fin, principalRepaid: e.acc.principal,
    start: e.monthStart, end: e.treasury,
  };
  // Контроль уравнения баланса: расхождения (ошибки округления) переносим в «прочее»
  const diff = entry.end - (entry.start + totalRev - totalExp + entry.financing - entry.principalRepaid);
  if (Math.abs(diff) > 1e-6) entry.expense.misc = (entry.expense.misc ?? 0) - diff;
  e.ledger.push(entry);
  const keep = isPlayer(s, c.id) ? 60 : 13;
  if (e.ledger.length > keep) e.ledger.splice(0, e.ledger.length - keep);
  e.revenue = totalRev * 12;
  e.expense = (totalExp + gap) * 12;
  e.acc = { rev: {}, exp: {}, fin: 0, principal: 0 };
  e.monthStart = e.treasury;
  return entry;
}

function round4(o: Record<string, number>) {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) out[k] = Math.round(v * 1e6) / 1e6;
  return out;
}

function onCashGap(s: GameState, c: Country, gap: number) {
  c.stability = clamp(c.stability - 2, 0, 100);
  for (const g of c.groups) if (['officials', 'security', 'pensioners', 'workers'].includes(g.id)) g.approval = clamp(g.approval - 3, 0, 100);
  if (isPlayer(s, c.id)) {
    news(s, 'economic', 'Кассовый разрыв', `Казне не хватило ${money(gap)} на обязательные платежи. Задолженность государства (просрочка) — ${money(c.eco.arrears)}. Зарплаты и пенсии задерживаются.`, { scope: c.id, importance: 3, certainty: 'fact' });
    if (!s.pending.some((d) => d.kind === 'cash_gap' && d.country === c.id)) {
      const acc = marketAccess(s, c);
      s.pending.push({
        id: nextId(s, 'd'), country: c.id, kind: 'cash_gap', title: 'Кассовый разрыв',
        text: `Средств казны не хватает на текущие обязательства: просрочено ${money(c.eco.arrears)}. ${acc.ok ? `Рынок готов дать в долг под ${pct(c.eco.marketRate, 1)} годовых.` : `Рынок закрыт: ${acc.reason}.`}`,
        options: [
          ...(acc.ok ? [{ id: 'borrow', label: 'Занять на рынке', hint: `Выпустить облигации на сумму просрочки и резерв (≈${money(c.eco.arrears * 1.5)}) под ${pct(c.eco.marketRate, 1)}` }] : []),
          { id: 'print', label: 'Покрыть эмиссией', hint: 'Напечатать деньги: разрыв закрыт сразу, инфляция вырастет' },
          { id: 'cut', label: 'Сократить расходы на 10%', hint: 'Все статьи бюджета, кроме обороны, урезаются: недовольство получателей' },
          { id: 'default', label: 'Объявить дефолт', hint: 'Списать 40% долга; рынки закроются на два года, репутация пострадает' },
        ],
        created: s.clock.day, deadline: s.clock.day + 20, fallback: acc.ok ? 'borrow' : 'print', data: { gap }, certainty: 'fact',
      });
    }
  }
}

/** Дефолт: реструктуризация долга (вызывается из решений и ИИ). */
export function declareDefault(s: GameState, c: Country, haircut = 0.4) {
  const e = c.eco;
  const cut = e.debt * haircut;
  e.debt -= cut;
  for (const l of e.loans) l.principal *= 1 - haircut;
  e.defaults += 1;
  c.flags.defaultDay = s.clock.day;
  e.arrears = 0;
  c.reputation = clamp(c.reputation - 15, 0, 100);
  c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.03;
  for (const g of c.groups) if (g.id === 'business' || g.id === 'specialists') g.approval = clamp(g.approval - 10, 0, 100);
  news(s, 'economic', `${c.name}: дефолт по государственному долгу`, `Правительство отказалось платить по обязательствам и реструктурирует ${money(cut)} долга. Рынки капитала для страны закрыты.`, { scope: c.id, importance: isPlayer(s, c.id) ? 3 : c.eco.gdp > 50 ? 2 : 1 });
}

export function monthLabel(s: GameState, key: string): string {
  const [y, m] = key.split('-').map(Number);
  return formatMonth(toJDN(y, m, 1, 'gregorian'), 'gregorian');
}

/** Стоимость проекта в провинции. */
export function projectCost(s: GameState, type: string, provId: ProvinceId | null, c: Country): number {
  const t = PROJECT_TYPE[type];
  if (!t) return 0;
  // Минимальная смета масштабируется размером экономики: малой стране не нужен порт за полмиллиарда
  const minCost = t.minCost * clamp(c.eco.gdp / 200, 0.02, 1);
  if (t.scope === 'country' || provId === null) return Math.max(minCost, c.eco.gdp * 0.0005 + minCost);
  return Math.max(minCost, t.costShare * provinceOutput(s, provId));
}
