/**
 * Внутренняя политика: группы интересов, одобрение, стабильность, легитимность, аппарат,
 * парламент и голосования, выборы, беспорядки.
 * Ограничения — естественные (деньги, кадры, голоса, недовольство), без «очков влияния».
 */
import type { Country, GameState, Group } from '../types';
import { GROUPS, GROUP_IDS, type GroupId } from '../content';
import { POLICY, lawOption, POLICIES } from '../content';
import { RULER_TITLE } from '../content';
import { CULTURE_GROUP } from '../content';
import { prov } from '../map/world';
import { clamp, ctrlProvs, ownedProvs, homeProvs, colonyProvs, warsOf, isPlayer, news, chronicle, sum, modeFactor } from '../state';
import { lawSum, gdpPerCapita, BUDGET_LINES, BUDGET_NAMES, occupiedShare, type Factor } from './economy';
import { ymdArray, toJDN, formatDate } from '../calendar';
import { initDemography } from './population';
import { pct } from '../format';

export const GROUP_NAME = (id: string) => GROUPS[id as GroupId]?.name ?? id;

// ---------------------------------------------------------------------------
export function computeGroupShares(c: Country, milK?: number) {
  const d = c.demo;
  const adults = d.c1 + d.c2;
  const youth = d.c1 * 0.3;
  const work = d.c1 - youth;
  const rural = work * (1 - d.urban) * 0.85;
  const urbanWork = work - rural;
  const pc = gdpPerCapita(c);
  const specShare = clamp(0.2 + Math.log10(Math.max(500, pc) / 2000) * 0.15, 0.08, 0.45);
  const raw: Record<GroupId, number> = {
    business: urbanWork * 0.04,
    workers: urbanWork * (1 - specShare - 0.08),
    specialists: urbanWork * specShare,
    pensioners: d.c2,
    youth,
    rural,
    security: milK !== undefined ? Math.max(0.002, (milK * 1000 * 2.5) / Math.max(1, d.total)) : (c.groups.find((g) => g.id === 'security')?.share ?? 0.01) * adults,
    clergy: ['sunni', 'shia', 'catholic', 'orthodox'].includes(c.religion) ? 0.012 : 0.006,
    officials: 0.025 + (c.laws.property === 'state' ? 0.02 : 0),
  };
  const tot = sum(Object.values(raw));
  for (const g of c.groups) g.share = raw[g.id as GroupId] / tot;
}

/** Политический вес групп зависит от устройства власти. */
export function computeInfluence(c: Country) {
  const dem = c.laws.elections === 'free' ? 1 : c.laws.elections === 'managed' ? 0.4 : 0;
  const theo = c.laws.constitution === 'theocracy';
  const junta = c.laws.constitution === 'junta';
  const mon = c.laws.constitution === 'absmon';
  const w: Record<string, number> = {};
  for (const g of c.groups) {
    const popular = Math.pow(g.share, 0.9) * (g.id === 'pensioners' ? 1.25 : g.id === 'youth' ? 0.75 : 1);
    const elite: Record<string, number> = {
      security: junta ? 0.45 : 0.22, officials: c.laws.constitution === 'onepart' ? 0.3 : 0.2, business: 0.15,
      clergy: theo ? 0.35 : mon ? 0.12 : 0.04, specialists: 0.03, workers: 0.03, rural: 0.02, pensioners: 0.01, youth: 0.01,
    };
    const demW: Record<string, number> = { business: 0.1, security: 0.02, officials: 0.03, clergy: 0.02, specialists: 0.04 };
    w[g.id] = dem * (popular + (demW[g.id] ?? 0)) + (1 - dem) * (elite[g.id] ?? 0.02);
  }
  const tot = sum(Object.values(w));
  for (const g of c.groups) g.influence = w[g.id] / tot;
}

export function buildLegislature(c: Country, name?: string, total?: number): Country['legislature'] {
  if (['absmon', 'junta'].includes(c.laws.constitution) && c.laws.elections === 'none') return null;
  if (c.laws.constitution === 'theocracy' && !name) return null;
  const seats = total ?? clamp(Math.round(Math.cbrt(c.demo.total) * 1.1), 40, 700);
  const legName = name ?? (c.laws.constitution === 'parl' || c.laws.constitution === 'constmon' ? 'Парламент' : 'Национальное собрание');
  const free = c.laws.elections === 'free';
  const weights: Record<string, number> = {};
  for (const g of c.groups) {
    // При несвободных выборах места достаются лояльным группам
    weights[g.id] = free ? g.influence : g.influence * (['officials', 'security', 'business'].includes(g.id) ? 2.2 : 0.5);
  }
  return { name: legName, seats: apportion(weights, seats), total: seats };
}

/** Распределение мест методом наибольших остатков. */
export function apportion(weights: Record<string, number>, total: number): Record<string, number> {
  const tot = sum(Object.values(weights)) || 1;
  const quotas = Object.entries(weights).map(([k, w]) => [k, (w / tot) * total] as [string, number]);
  const out: Record<string, number> = {};
  let used = 0;
  for (const [k, q] of quotas) { out[k] = Math.floor(q); used += out[k]; }
  const rem = quotas.map(([k, q]) => [k, q - Math.floor(q)] as [string, number]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  for (let i = 0; used < total; i = (i + 1) % rem.length) { out[rem[i][0]]++; used++; }
  return out;
}

// ---------------------------------------------------------------------------
/** Объяснимые факторы одобрения группы — используются и для расчёта, и для подсказок интерфейса. */
export function approvalFactors(s: GameState, c: Country, gid: GroupId): Factor[] {
  const def = GROUPS[gid];
  const e = c.eco;
  const f: Factor[] = [];
  // Бюджет относительно ожиданий
  for (const line of BUDGET_LINES) {
    const w = def.budget[line];
    if (!w) continue;
    const exp = Math.max(0.002, c.expect.budget[line]);
    const rel = clamp((e.budget[line] - exp) / exp, -1, 1.5);
    const v = w * rel * 18;
    if (Math.abs(v) >= 0.3) f.push({ label: `${BUDGET_NAMES[line]}: ${rel >= 0 ? 'больше' : 'меньше'} привычного`, value: v });
  }
  // Налоги относительно ожиданий
  const tn: Record<string, string> = { direct: 'Прямые налоги', indirect: 'Косвенные налоги', tariff: 'Пошлины' };
  for (const k of ['direct', 'indirect', 'tariff'] as const) {
    const w = def.tax[k];
    if (!w) continue;
    const dlt = e.tax[k] - c.expect.tax[k];
    const v = -w * dlt * 120;
    if (Math.abs(v) >= 0.3) f.push({ label: `${tn[k]} ${dlt > 0 ? 'выше' : 'ниже'} привычного`, value: v });
  }
  // Экономика
  f.push({ label: `Рост экономики ${pct(e.growth, 1)}`, value: clamp((e.growth - 0.02) * 350 * def.growth, -15, 10) });
  if (e.inflation > 0.04) f.push({ label: `Инфляция ${pct(e.inflation, 0)}`, value: -clamp((e.inflation - 0.04) * 120 * def.inflation, 0, 25) });
  const uNorm = 0.06;
  f.push({ label: `Безработица ${pct(e.unemployment, 1)}`, value: clamp(-(e.unemployment - uNorm) * 150 * def.unemployment, -20, 5) });
  if (e.arrears > 0) f.push({ label: 'Задержки выплат из бюджета', value: -6 * (gid === 'pensioners' || gid === 'officials' || gid === 'security' ? 1.5 : 0.6) });
  // Законы: отношение к действующим вариантам
  for (const [pid, oid] of Object.entries(c.laws)) {
    const o = lawOption(pid, oid);
    const st = o?.stances[gid];
    if (st) f.push({ label: `${POLICY[pid].name}: ${o!.name}`, value: st * 5 * (c.lawImpl[pid] ?? 1) });
    if (o?.requires) {
      const short = o.requires.min - e.budget[o.requires.line];
      if (short > 0.002 && (o.stances[gid] ?? 0) > 0) f.push({ label: `Обещание закона «${o.name}» не профинансировано`, value: -clamp(short * 400, 0, 12) });
    }
  }
  // Свободы и репрессии
  const rep = lawSum(c, 'repression');
  if (rep) f.push({ label: 'Давление на общество', value: -rep * 12 * def.freedom });
  // Война
  const wars = warsOf(s, c.id);
  if (wars.length) {
    const ex = c.mil.exhaustion;
    let score = 0;
    for (const w of wars) score += w.attackers.members.includes(c.id) ? w.score : -w.score;
    score /= wars.length;
    const defensive = wars.every((w) => w.defenders.members.includes(c.id));
    // Оборонительная война сплачивает общество, наступательная — раскалывает; усталость копится
    const v = defensive
      ? 6 - ex * 20 * Math.max(0.3, Math.abs(def.war)) + score / 15
      : def.war >= 0 ? def.war * (score / 10 + 4) - ex * 10 : def.war * (6 + ex * 25) + score / 12;
    f.push({ label: defensive ? 'Оборонительная война: сплочение и усталость' : 'Война', value: clamp(v, -30, 15) });
  }
  if (gid === 'security' && c.mil.upkeep > 0) {
    const fund = (e.budget.military * e.gdp) / c.mil.upkeep;
    if (fund < 0.9) f.push({ label: 'Армия недофинансирована', value: -clamp((0.9 - fund) * 30, 0, 20) });
  }
  // Временные модификаторы (события, решения)
  const mods = (c.flags as Record<string, number>)[`mod:${gid}`];
  if (mods) f.push({ label: 'Недавние события и решения', value: mods });
  return f;
}

export function targetApproval(s: GameState, c: Country, gid: GroupId): number {
  return clamp(55 + sum(approvalFactors(s, c, gid).map((x) => x.value)), 0, 100);
}

/** Временный сдвиг одобрения группы (затухает ~10% в месяц). */
export function bumpGroup(c: Country, gid: GroupId, v: number) {
  const k = `mod:${gid}`;
  c.flags[k] = clamp((c.flags[k] ?? 0) + v, -40, 40);
}

// ---------------------------------------------------------------------------
export function stabilityFactors(s: GameState, c: Country): Factor[] {
  const f: Factor[] = [];
  const weighted = sum(c.groups.map((g) => g.influence * g.approval));
  f.push({ label: 'Одобрение влиятельных групп', value: weighted * 0.75 });
  f.push({ label: 'Легитимность власти', value: c.legitimacy * 0.25 });
  const ls = lawSum(c, 'stability');
  if (ls) f.push({ label: 'Законы', value: ls });
  const rep = lawSum(c, 'repression');
  if (rep) f.push({ label: 'Силовое подавление', value: rep * 6 });
  const wars = warsOf(s, c.id);
  if (wars.length) {
    f.push({ label: 'Военная усталость', value: -c.mil.exhaustion * 22 });
    if (wars.every((w) => w.defenders.members.includes(c.id))) f.push({ label: 'Сплочение перед угрозой', value: 12 * (1 - c.mil.exhaustion) });
  }
  const occ = occupiedShare(s, c);
  if (occ > 0.01) f.push({ label: 'Потеря территорий', value: -occ * 30 });
  const radical = sum(c.groups.map((g) => g.influence * g.radical));
  f.push({ label: 'Радикализация', value: -radical * 15 });
  if (c.eco.arrears > 0) f.push({ label: 'Неплатежи государства', value: -5 });
  const unrest = avgUnrest(s, c);
  if (unrest > 0.2) f.push({ label: 'Беспорядки в провинциях', value: -(unrest - 0.2) * 25 });
  const colUnrest = colonialUnrest(s, c);
  if (colUnrest > 0.3) f.push({ label: 'Национальные движения в колониях', value: -(colUnrest - 0.3) * 10 });
  const shock = c.flags.stabShock ?? 0;
  if (shock) f.push({ label: 'Потрясения', value: shock });
  return f;
}

export function legitimacyFactors(s: GameState, c: Country): Factor[] {
  const f: Factor[] = [];
  const el = c.laws.elections;
  f.push({ label: el === 'free' ? 'Мандат свободных выборов' : el === 'managed' ? 'Управляемые выборы' : 'Власть без выборов', value: el === 'free' ? 50 : 47 });
  const cons = c.laws.constitution;
  if (cons === 'absmon' || cons === 'constmon') f.push({ label: 'Династическая традиция', value: cons === 'absmon' ? 10 : 4 });
  if (cons === 'theocracy') f.push({ label: 'Религиозный авторитет', value: 10 });
  if (cons === 'onepart') f.push({ label: 'Идеология правящей партии', value: 8 });
  const avg = sum(c.groups.map((g) => g.share * g.approval));
  f.push({ label: 'Одобрение населения', value: (avg - 50) * 0.5 });
  const lg = lawSum(c, 'legitimacy');
  if (lg) f.push({ label: 'Законы и институты', value: lg });
  f.push({ label: 'Экономические результаты', value: clamp((c.eco.growth - 0.015) * 300, -10, 8) });
  if (c.ruler.skill) f.push({ label: 'Авторитет руководства', value: (c.ruler.skill - 0.5) * 10 });
  const honey = c.flags.honeymoon ?? 0;
  if (honey) f.push({ label: 'Новый мандат', value: honey });
  if (!c.recognized) f.push({ label: 'Ограниченное признание', value: -8 });
  return f;
}

/** Средние беспорядки в метрополии (взвешенные по населению). */
export function avgUnrest(s: GameState, c: Country): number {
  return weightedUnrest(s, homeProvs(s, c.id));
}
/** Сила национальных движений в колониях (взвешенная по населению). */
export function colonialUnrest(s: GameState, c: Country): number {
  return weightedUnrest(s, colonyProvs(s, c.id));
}
function weightedUnrest(s: GameState, ids: number[]): number {
  let tot = 0, u = 0;
  for (const id of ids) { const p = s.provinces[id]; tot += p.pop; u += p.pop * p.unrest; }
  return tot > 0 ? u / tot : 0;
}

/** Административная ёмкость и нагрузка: перегрузка замедляет всё, но не запрещает. */
export function adminCapacity(c: Country): number {
  const base = Math.sqrt(Math.max(0.002, c.eco.budget.admin) / 0.04) * 100;
  return base * (0.7 + 0.3 * c.stability / 100) * (1 + lawSum(c, 'admin')) * (0.8 + 0.4 * c.ruler.skill) * (1 - (c.flags.cadreLoss ?? 0));
}
export function adminLoad(s: GameState, c: Country): { total: number; parts: Factor[] } {
  const parts: Factor[] = [];
  const provs = homeProvs(s, c.id).length;
  parts.push({ label: 'Текущее управление', value: 30 + Math.sqrt(provs) * 4 });
  const cols = colonyProvs(s, c.id).length;
  if (cols) parts.push({ label: 'Колониальное управление', value: Math.sqrt(cols) * 2 });
  let laws = 0;
  for (const [pid, impl] of Object.entries(c.lawImpl)) if (impl < 1) laws += POLICY[pid]?.load ?? 2;
  if (laws) parts.push({ label: 'Внедрение законов', value: laws * 3 });
  const projects = s.projects.filter((p) => p.country === c.id && p.status === 'executing').reduce((a, p) => a + p.load, 0);
  if (projects) parts.push({ label: 'Государственные проекты', value: projects * 3 });
  const programs = c.tech.programs.filter((p) => p.status === 'active').length;
  if (programs) parts.push({ label: 'Научные программы', value: programs * 2 });
  if (warsOf(s, c.id).length) parts.push({ label: 'Управление войной', value: 15 });
  const occupied = ctrlProvs(s, c.id).filter((p) => s.provinces[p].o !== c.id).length;
  if (occupied) parts.push({ label: 'Оккупационная администрация', value: occupied * 2 });
  return { total: sum(parts.map((p) => p.value)), parts };
}
/** Эффективность аппарата: 1 — без перегрузки; при перегрузке падает пропорционально. */
export function adminEfficiency(c: Country): number {
  return c.adminLoad > 0 ? clamp(c.adminCap / c.adminLoad, 0.15, 1) : 1;
}

// ---------------------------------------------------------------------------
export function initPolitics(s: GameState, c: Country) {
  initDemography(c);
  c.adminCap = adminCapacity(c);
  c.adminLoad = adminLoad(s, c).total;
  for (const g of c.groups) g.approval = targetApproval(s, c, g.id as GroupId);
  c.legitimacy = clamp(sum(legitimacyFactors(s, c).map((x) => x.value)), 5, 95);
  c.stability = clamp(sum(stabilityFactors(s, c).map((x) => x.value)), 5, 100);
  for (const g of c.groups) g.radical = clamp(0.15 + (50 - g.approval) / 150, 0.02, 0.9);
  for (const id of ownedProvs(s, c.id)) s.provinces[id].unrest = provinceUnrestTarget(s, c, id);
  // Повторный проход: стабильность зависит от беспорядков
  c.stability = clamp(sum(stabilityFactors(s, c).map((x) => x.value)), 5, 100);
}

export function provinceUnrestTarget(s: GameState, c: Country, id: number): number {
  const p = s.provinces[id];
  if (p.colony && p.o === c.id) return colonyUnrestTarget(s, c, id);
  let u = Math.max(0, (60 - c.stability) / 60) * 0.8;
  u += sum(c.groups.map((g) => g.influence * g.radical)) * 0.25;
  const wars = warsOf(s, c.id);
  if (wars.length && wars.every((w) => w.defenders.members.includes(c.id)) && p.culture === c.culture) u -= 0.15;
  const cg = CULTURE_GROUP[p.culture], ccg = CULTURE_GROUP[c.culture];
  if (p.culture !== c.culture) u += (cg && cg === ccg ? 0.05 : 0.15) * (1 + lawSum(c, 'minorityUnrest') * 2);
  if (p.c !== p.o) u += 0.35;
  u += p.dmg * 0.3;
  u -= lawSum(c, 'repression') * 0.15;
  u -= (p.b.housing ?? 0) * 0.03;
  if (c.demo.food < 0.9) u += (0.9 - c.demo.food) * 0.8;
  return clamp(u, 0, 1);
}

/**
 * Национальное движение в колонии: растёт от чужой власти, слабости метрополии, разорения и голода,
 * слабеет от уступок (самоуправление, косвенное управление) и подавления — с ценой по законам.
 */
export function colonyUnrestTarget(s: GameState, c: Country, id: number): number {
  const p = s.provinces[id];
  let u = 0.12;
  if (p.culture !== c.culture) u += 0.12;
  u += Math.max(0, (60 - c.stability) / 60) * 0.25;
  u += lawSum(c, 'colonyUnrest');
  if (p.c !== p.o) u += 0.35;
  u += p.dmg * 0.3;
  u -= lawSum(c, 'repression') * 0.1;
  if (warsOf(s, c.id).length) u += c.mil.exhaustion * 0.2;
  return clamp(u, 0, 1);
}

export function monthlyPolitics(s: GameState, c: Country) {
  // Группы
  const [, m] = ymdArray(s.clock.day, s.clock.calendar);
  if (m === 1) { computeGroupShares(c); }
  computeInfluence(c);
  for (const g of c.groups) {
    const t = targetApproval(s, c, g.id as GroupId);
    g.approval = clamp(g.approval + (t - g.approval) * 0.15, 0, 100);
    const rep = lawSum(c, 'repression');
    const radTarget = clamp(0.12 + (50 - g.approval) / 120 - rep * 0.25, 0.02, 0.95);
    g.radical = clamp(g.radical + (radTarget - g.radical) * 0.08, 0, 1);
    const k = `mod:${g.id}`;
    if (c.flags[k]) { c.flags[k] *= 0.9; if (Math.abs(c.flags[k]) < 0.3) delete c.flags[k]; }
  }
  // Потерянные кадры (аресты, эмиграция) возвращаются медленно: годы, а не месяцы
  if (c.flags.cadreLoss) { c.flags.cadreLoss *= 0.98; if (c.flags.cadreLoss < 0.005) delete c.flags.cadreLoss; }
  // Аппарат
  c.adminCap = adminCapacity(c);
  c.adminLoad = adminLoad(s, c).total;
  const eff = adminEfficiency(c);
  // Внедрение законов
  for (const [pid, impl] of Object.entries(c.lawImpl)) {
    if (impl >= 1) continue;
    const pol = POLICY[pid];
    c.lawImpl[pid] = Math.min(1, impl + (eff * modeFactor(s, 'laws')) / Math.max(1, pol?.months ?? 6));
    if (c.lawImpl[pid] >= 1 && isPlayer(s, c.id)) {
      const opt = lawOption(pid, c.laws[pid]);
      news(s, 'national', `Закон внедрён: ${opt?.name ?? pid}`, `Реформа «${pol?.name}» полностью вступила в силу.`, { scope: c.id, importance: 1 });
    }
  }
  // Легитимность и стабильность
  const lt = clamp(sum(legitimacyFactors(s, c).map((x) => x.value)), 0, 95);
  c.legitimacy = clamp(c.legitimacy + (lt - c.legitimacy) * 0.06, 0, 100);
  const st = clamp(sum(stabilityFactors(s, c).map((x) => x.value)), 0, 100);
  c.stability = clamp(c.stability + (st - c.stability) * 0.12, 0, 100);
  for (const k of ['stabShock', 'honeymoon'] as const) {
    if (c.flags[k]) { c.flags[k] *= 0.85; if (Math.abs(c.flags[k]) < 0.3) delete c.flags[k]; }
  }
  // Беспорядки в провинциях
  for (const id of ownedProvs(s, c.id)) {
    const p = s.provinces[id];
    const t = provinceUnrestTarget(s, c, id);
    p.unrest = clamp(p.unrest + (t - p.unrest) * 0.1, 0, 1);
    if (p.integ < 1) p.integ = Math.min(1, p.integ + 0.01);
  }
  // Выборы
  if (c.nextElection !== null && s.clock.day >= c.nextElection) holdElection(s, c);
}

// ---------------------------------------------------------------------------
export function holdElection(s: GameState, c: Country) {
  const free = c.laws.elections === 'free';
  const managed = c.laws.elections === 'managed';
  const [y, mm, dd] = ymdArray(s.clock.day, s.clock.calendar);
  // Поддержка власти — одобрение, взвешенное по доле населения (избиратели), пенсионеры голосуют активнее
  let support = 0, w = 0;
  for (const g of c.groups) {
    const turnout = g.id === 'pensioners' ? 1.3 : g.id === 'youth' ? 0.7 : 1;
    support += g.share * turnout * g.approval;
    w += g.share * turnout;
  }
  support /= w;
  // Сдвиг от предвыборной кампании (сюжет «Выборы»): обещания, союзы, запреты, столкновения
  support += c.flags.electionSwing ?? 0;
  c.flags.electionSwing = 0;
  const result = managed ? clamp(60 + (support - 50) * 0.3, 50, 85) : clamp(support + (c.legitimacy - 50) * 0.1, 15, 80);
  const won = managed ? true : result >= 47;
  if (c.legislature) {
    const weights: Record<string, number> = {};
    for (const g of c.groups) {
      const base = free ? g.influence * (0.6 + g.approval / 100) : g.influence * (['officials', 'security', 'business'].includes(g.id) ? 2.2 : 0.5);
      weights[g.id] = base;
    }
    c.legislature.seats = apportion(weights, c.legislature.total);
  }
  c.flags.electionWon = won ? 1 : 0;
  c.flags.electionDay = s.clock.day;
  c.flags.electionResult = result;
  const term = c.id === 'USA' ? 2 : 4;
  c.nextElection = toJDN(y + term, mm, Math.min(dd, 28), s.clock.calendar);
  if (free && !won) {
    c.flags.honeymoon = 8;
    c.stability = clamp(c.stability + 3, 0, 100);
    for (const g of c.groups) bumpGroup(c, g.id as GroupId, (50 - g.approval) * 0.2);
  } else if (free) {
    c.flags.honeymoon = 5;
  } else {
    c.flags.honeymoon = 2;
  }
  const title = free
    ? won ? `${c.name}: правящая коалиция сохранила власть` : `${c.name}: смена правительства по итогам выборов`
    : `${c.name}: прошли выборы`;
  const text = free
    ? won
      ? `Курс правительства поддержали около ${Math.round(result)}% избирателей. Состав законодательного органа обновлён.`
      : `Правящая коалиция набрала лишь ${Math.round(result)}%. Новое правительство пришло к власти; ${isPlayer(s, c.id) ? 'вы продолжаете руководить государством, но состав парламента изменился — новые законы потребуют иных союзников.' : 'внешнеполитический курс может измениться.'}`
    : `Официально за власть проголосовали ${Math.round(result)}%. Независимые наблюдатели указывают на ограниченную конкуренцию.`;
  news(s, isPlayer(s, c.id) ? 'national' : 'world', title, text, { scope: c.id, importance: isPlayer(s, c.id) ? 3 : c.eco.gdp > 1000 ? 2 : 1, certainty: managed ? 'estimate' : 'fact' });
  chronicle(s, title, 'election', c.id);
}

// ---------------------------------------------------------------------------
export interface VoteResult {
  yes: number; no: number; abstain: number; total: number; needed: number; passed: boolean;
  blocs: { group: string; seats: number; yes: number; no: number; abstain: number; support: number }[];
}

/** Поддержка законопроекта группой: желательность перемены + лояльность власти + партийная дисциплина. */
export function groupSupport(c: Country, gid: string, policy: string, option: string): number {
  const cur = lawOption(policy, c.laws[policy]);
  const next = lawOption(policy, option);
  const want = (next?.stances[gid as GroupId] ?? 0) - (cur?.stances[gid as GroupId] ?? 0);
  const g = c.groups.find((x) => x.id === gid);
  const loyalty = g ? (g.approval - 50) / 40 : 0;
  const discipline = c.laws.elections === 'free' ? 0.15 : c.laws.elections === 'managed' ? 0.9 : 1.4;
  const ruling = ['officials', 'security'].includes(gid) && c.laws.elections !== 'free' ? discipline : discipline * 0.3;
  return want + loyalty * 0.6 + ruling;
}

/**
 * Голосование: «за» нужно больше половины всех мест (для конституционных законов — две трети).
 * Пример из DLC «Законы и правосудие»: 120 мест, 60 за / 40 против / 20 воздержались → закон не принят; 61 за — принят.
 */
export function tallyVote(seats: Record<string, number>, total: number, support: Record<string, number>, constitutional = false): VoteResult {
  const blocs: VoteResult['blocs'] = [];
  let yes = 0, no = 0, abstain = 0;
  for (const [gid, n] of Object.entries(seats)) {
    if (n <= 0) continue;
    const sp = support[gid] ?? 0;
    const y = Math.round(n * clamp(0.5 + sp * 0.35, 0, 1));
    const nn = Math.round(n * clamp(0.5 - sp * 0.35 - 0.08, 0, 1));
    const a = Math.max(0, n - y - nn);
    blocs.push({ group: gid, seats: n, yes: y, no: nn, abstain: a, support: sp });
    yes += y; no += nn; abstain += a;
  }
  return { yes, no, abstain, total, ...decide(yes, total, constitutional), blocs };
}

export function decide(yes: number, total: number, constitutional = false): { needed: number; passed: boolean } {
  const needed = constitutional ? Math.ceil((total * 2) / 3) : Math.floor(total / 2) + 1;
  return { needed, passed: yes >= needed };
}

export function voteOnLaw(c: Country, policy: string, option: string): VoteResult | null {
  if (!c.legislature) return null;
  const support: Record<string, number> = {};
  for (const g of c.groups) support[g.id] = groupSupport(c, g.id, policy, option);
  return tallyVote(c.legislature.seats, c.legislature.total, support, !!POLICY[policy]?.constitutional);
}

/** Применить изменение закона (после принятия). */
export function enactLaw(s: GameState, c: Country, policy: string, option: string) {
  const prev = c.laws[policy];
  c.laws[policy] = option;
  c.lawImpl[policy] = 0;
  // Резкая смена вызывает разовую реакцию групп сверх постоянного отношения
  const prevO = lawOption(policy, prev), nextO = lawOption(policy, option);
  for (const gid of GROUP_IDS) {
    const d = (nextO?.stances[gid] ?? 0) - (prevO?.stances[gid] ?? 0);
    if (d) bumpGroup(c, gid, d * 3);
  }
  if (policy === 'constitution') {
    c.gov = option as Country['gov'];
    c.ruler.title = RULER_TITLE[option] ?? c.ruler.title;
    c.flags.stabShock = (c.flags.stabShock ?? 0) - 8;
  }
  if (['elections', 'press', 'courts', 'constitution'].includes(policy)) c.regime = regimeOf(c);
  if (policy === 'elections' || policy === 'constitution') {
    computeInfluence(c);
    const leg = c.legislature;
    c.legislature = buildLegislature(c, leg?.name, leg?.total);
    if (c.laws.elections === 'none') c.nextElection = null;
    else if (c.nextElection === null) c.nextElection = s.clock.day + 365;
  }
}

export function regimeOf(c: Country): Country['regime'] {
  const free = c.laws.elections === 'free', press = c.laws.press, courts = c.laws.courts;
  if (free && press === 'free' && courts === 'independent') return 'dem';
  if (c.laws.elections === 'none' || press === 'state') return 'aut';
  return 'hyb';
}

export { POLICIES };
export const electionLabel = (c: Country) => (c.nextElection ? formatDate(c.nextElection, 'gregorian') : 'не проводятся');
export const provName = (id: number) => prov(id);
