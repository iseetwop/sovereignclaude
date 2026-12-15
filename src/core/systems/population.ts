/**
 * Население: три возрастные когорты (0–14, 15–64, 65+), рождаемость, смертность, миграция,
 * здоровье, образованность, урбанизация, продовольствие. Расчёт ежемесячный.
 */
import type { Country, GameState } from '../types';
import { MODERN_DEMOGRAPHY } from '../content';
import { geoByCode } from '../content';
import { clamp, homeProvs, colonyProvs, warsOf } from '../state';
import { WORLD } from '../content';
import { prov } from '../map/world';
import { lawSum, techSum, gdpPerCapita, type Factor } from './economy';

export function birthFactors(s: GameState, c: Country): Factor[] {
  const g = geoByCode(c.id);
  const base = MODERN_DEMOGRAPHY[g?.region ?? 'weur']?.birth ?? 0.012;
  const f: Factor[] = [{ label: 'Демографическая традиция', value: base }];
  if (warsOf(s, c.id).length) f.push({ label: 'Война', value: -base * 0.12 });
  if (c.eco.growth < 0) f.push({ label: 'Экономический спад', value: -base * 0.05 });
  if (c.demo.food < 0.95) f.push({ label: 'Нехватка продовольствия', value: -base * (0.95 - c.demo.food) });
  const social = c.eco.budget.social - c.expect.budget.social;
  if (Math.abs(social) > 0.002) f.push({ label: 'Социальная поддержка семей', value: clamp(social * 0.08, -0.002, 0.002) });
  return f;
}

export function deathRates(c: Country): { d0: number; d1: number; d2: number } {
  const g = geoByCode(c.id);
  const d = MODERN_DEMOGRAPHY[g?.region ?? 'weur'] ?? MODERN_DEMOGRAPHY.weur;
  const h = c.demo.health;
  const food = c.demo.food;
  const hunger = food < 0.9 ? (0.9 - food) * 0.05 : 0;
  return {
    d0: d.d0 * (1.6 - h * 0.6) + hunger,
    d1: (d.d1 ?? 0.0025) * (1.8 - h) + hunger * 0.5,
    d2: (d.d2 ?? 0.045) * (1.35 - h * 0.4) + hunger,
  };
}

/** Уровень здоровья, к которому ведут доход, расходы на медицину, законы и наука (без поправки на страну). */
function healthBase(c: Country): number {
  const pc = gdpPerCapita(c);
  return 0.35 + Math.log10(Math.max(500, pc) / 500) * 0.2 + (c.eco.budget.health - 0.04) * 4 + lawSum(c, 'health') * 10 + techSum(c, 'health');
}
function literacyBase(c: Country): number {
  const pc = gdpPerCapita(c);
  return 0.4 + Math.log10(Math.max(500, pc) / 500) * 0.2 + (c.eco.budget.education - 0.04) * 3 + lawSum(c, 'literacy') * 20;
}
/**
 * Стартовое равновесие: здоровье и грамотность на дату старта — факт или оценка эпохи, поэтому
 * разница с расчётной целью запоминается как устойчивая особенность страны. Дальше их меняют
 * только доход, бюджет, законы и наука — мир не «съезжает» к значениям другой эпохи без причин.
 */
export function initDemography(c: Country) {
  c.flags.hBias = c.demo.health - healthBase(c);
  c.flags.lBias = c.demo.literacy - literacyBase(c);
}

export function monthlyPopulation(s: GameState, c: Country) {
  // Колонии: население растёт по демографии своего края и в население метрополии не входит
  const colGrowth = WORLD.colonyGrowth as Record<string, number | undefined>;
  for (const id of colonyProvs(s, c.id)) s.provinces[id].pop *= 1 + (colGrowth[prov(id).mr] ?? 0.01) / 12;
  const d = c.demo;
  const total = d.total;
  if (total <= 0) return;
  const birth = clamp(birthFactors(s, c).reduce((a, x) => a + x.value, 0), 0.004, 0.06);
  const { d0, d1, d2 } = deathRates(c);
  const death = d.c0 * d0 + d.c1 * d1 + d.c2 * d2;
  // Миграция: привлекательность богатых и стабильных стран при открытой политике
  const pc = gdpPerCapita(c);
  const attract = clamp(Math.log10(Math.max(500, pc) / 12000), -1, 1);
  const lawMig = lawSum(c, 'migration');
  let migration = attract > 0 ? lawMig * attract : attract * 0.001 * (c.stability < 40 ? 2 : 1);
  if (warsOf(s, c.id).length) migration -= 0.004 * (0.5 + c.mil.exhaustion);
  migration += c.flags.refugees ?? 0;
  c.flags.refugees = (c.flags.refugees ?? 0) * 0.8;
  const growth = birth - death + migration;
  d.birth = birth;
  d.death = death;
  d.growth = growth;
  // Когорты: дети взрослеют за 15 лет, трудоспособные выходят на пенсию ~1/50 в год
  const n0 = total * d.c0, n1 = total * d.c1, n2 = total * d.c2;
  const age01 = n0 / 15 / 12, age12 = (n1 * 0.021) / 12;
  const b = (total * birth) / 12, mig = (total * migration) / 12;
  const m0 = n0 + b - age01 - (n0 * d0) / 12 + mig * 0.2;
  const m1 = n1 + age01 - age12 - (n1 * d1) / 12 + mig * 0.75;
  const m2 = n2 + age12 - (n2 * d2) / 12 + mig * 0.05;
  const nt = Math.max(1, m0 + m1 + m2);
  d.c0 = m0 / nt; d.c1 = m1 / nt; d.c2 = m2 / nt;
  const ratio = nt / total;
  for (const id of homeProvs(s, c.id)) s.provinces[id].pop *= ratio;
  d.total = nt;
  // Здоровье, образованность, урбанизация
  const hTarget = clamp(healthBase(c) + (c.flags.hBias ?? 0) + (c.flags.epidemic ? -0.1 : 0), 0.1, 0.98);
  d.health = clamp(d.health + (hTarget - d.health) / 60, 0.05, 0.99);
  const lTarget = clamp(literacyBase(c) + (c.flags.lBias ?? 0), 0.03, 0.995);
  d.literacy = clamp(d.literacy + (lTarget - d.literacy) / 120, 0.02, 0.995);
  d.urban = clamp(d.urban + 0.003 / 12 * (1 - d.urban) * 2, 0, 0.99);
  // Продовольствие возвращается к норме, если нет засухи; технологии добавляют запас
  const foodTarget = 1 + techSum(c, 'food') + (c.flags.drought ? -0.15 : 0);
  d.food = clamp(d.food + (foodTarget - d.food) * 0.15, 0.4, 1.2);
  if (c.flags.drought) c.flags.drought = Math.max(0, c.flags.drought - 1);
  if (c.flags.epidemic) c.flags.epidemic = Math.max(0, c.flags.epidemic - 1);
}

/** Призывной резерв: доля трудоспособных по закону о комплектовании плюс мобилизация. */
export function manpowerPool(c: Country): number {
  const share = 0.02 + lawSum(c, 'manpower') + c.mil.mobilization * 0.12;
  return c.demo.total * c.demo.c1 * share;
}

/** Уменьшение населения от военных потерь (в провинции и когорте 15–64). */
export function applyLosses(s: GameState, c: Country, prov: number, killed: number) {
  if (killed <= 0) return;
  const p = s.provinces[prov];
  if (p.o === c.id) p.pop = Math.max(0, p.pop - killed * 0.3);
  const total = c.demo.total;
  if (total <= 0) return;
  const n1 = total * c.demo.c1 - killed;
  const nt = total - killed;
  c.demo.c1 = Math.max(0.2, n1 / nt);
  c.demo.c0 = c.demo.c0 * total / nt;
  c.demo.c2 = 1 - c.demo.c0 - c.demo.c1;
  c.demo.total = nt;
  // Остальные потери распределены по стране
  const rest = killed * 0.7;
  const owned = homeProvs(s, c.id);
  const sumPop = owned.reduce((a, i) => a + s.provinces[i].pop, 0) || 1;
  for (const i of owned) s.provinces[i].pop = Math.max(0, s.provinces[i].pop - (rest * s.provinces[i].pop) / sumPop);
}
