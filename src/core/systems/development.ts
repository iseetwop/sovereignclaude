/**
 * Развитие: научно-технические программы и государственные проекты.
 * Наука идёт этапами и стоит денег; проекты строятся месяцами и действуют только после ввода.
 */
import type { Country, GameState, Project, ProvinceId, ResearchProgram } from '../types';
import { TECH, TECHS, STAGES } from '../content';
import { PROJECT_TYPE } from '../content';
import { clamp, nextId, news, chronicle, isPlayer, living, ownedProvs, addOpinion, modeFactor } from '../state';
import { lawSum, techSum, projectCost } from './economy';
import { adminEfficiency } from './politics';
import { provinceNames, prov } from '../map/world';
import { imposeSanctions } from './diplomacy';
import { money } from '../format';

export function researchEfficiency(c: Country): number {
  const uni = c.flags.universities ?? 0;
  return (0.5 + c.demo.literacy * 0.5) * (1 + lawSum(c, 'research') + techSum(c, 'research') + uni * 0.02) * Math.pow(adminEfficiency(c), 0.3) * (1 - (c.flags.cadreLoss ?? 0));
}

/** Стоимость технологии для страны: дешевле, если ею уже владеют многие (диффузия знаний). */
export function techCost(s: GameState, c: Country, id: string): number {
  const t = TECH[id];
  if (!t) return Infinity;
  const big = living(s).filter((x) => x.eco.gdp > 300);
  const share = big.length ? big.filter((x) => (x.tech.known[id] ?? 0) >= 1).length / big.length : 0;
  return t.cost * (1 - 0.5 * share);
}

export function canResearch(c: Country, id: string): string | null {
  const t = TECH[id];
  if (!t) return 'Нет такой программы.';
  if ((c.tech.known[id] ?? 0) >= 1) return 'Технология уже освоена.';
  if (c.tech.programs.some((p) => p.tech === id && p.status !== 'done')) return 'Программа уже ведётся.';
  const miss = t.requires.filter((r) => (c.tech.known[r] ?? 0) < 1);
  if (miss.length) return `Нужны технологии: ${miss.map((m) => TECH[m]?.name).join(', ')}.`;
  return null;
}

export function startResearch(s: GameState, c: Country, id: string): ResearchProgram | string {
  const err = canResearch(c, id);
  if (err) return err;
  const p: ResearchProgram = { id: nextId(s, 'r'), tech: id, progress: c.tech.known[id] ?? 0, share: 1, started: s.clock.day, status: 'active' };
  c.tech.programs.push(p);
  normalizeShares(c);
  return p;
}

export function normalizeShares(c: Country) {
  const act = c.tech.programs.filter((p) => p.status === 'active');
  const tot = act.reduce((a, p) => a + p.share, 0);
  if (tot > 0) for (const p of act) p.share = p.share / tot;
}

export const stageName = (progress: number) => STAGES[Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length))];

export function monthlyResearch(s: GameState, c: Country) {
  const act = c.tech.programs.filter((p) => p.status === 'active');
  if (!act.length) return;
  const funds = c.eco.budget.research * c.eco.gdp / 12;
  const eff = researchEfficiency(c);
  // Значительная часть научного бюджета уходит на фундаментальные исследования и поддержку инфраструктуры
  const programFunds = funds * 0.5;
  for (const p of act) {
    const t = TECH[p.tech];
    const cost = techCost(s, c, p.tech);
    const maxStep = 1 / (t.years * 12);
    const step = Math.min(maxStep, (programFunds * p.share * eff) / cost);
    const before = Math.floor(p.progress * STAGES.length);
    p.progress = Math.min(1, p.progress + step);
    c.tech.known[p.tech] = Math.min(0.999, p.progress);
    const after = Math.floor(p.progress * STAGES.length);
    if (after > before && after < STAGES.length && isPlayer(s, c.id)) {
      news(s, 'national', `${t.name}: этап «${STAGES[after]}»`, `Научная программа перешла на новый этап.`, { scope: c.id, importance: 1 });
    }
    if (p.progress >= 1) completeTech(s, c, p);
  }
  c.tech.programs = c.tech.programs.filter((p) => p.status !== 'done' || p.started > s.clock.day - 3650);
}

function completeTech(s: GameState, c: Country, p: ResearchProgram) {
  const t = TECH[p.tech];
  p.status = 'done';
  c.tech.known[p.tech] = 1;
  normalizeShares(c);
  const imp = isPlayer(s, c.id) ? 2 : c.eco.gdp > 1500 ? 1 : 0;
  news(s, isPlayer(s, c.id) ? 'national' : 'world', `${c.name}: освоена технология «${t.name}»`, t.desc, { scope: c.id, importance: imp });
  chronicle(s, `${c.name} осваивает технологию «${t.name}»`, 'tech', c.id);
  if (t.special === 'nuclear' && !c.nuclear) {
    c.nuclear = true;
    c.reputation = clamp(c.reputation - 20, 0, 100);
    news(s, 'world', `${c.name} провела ядерное испытание`, 'Мировое сообщество осуждает испытание; соседи встревожены, вводятся санкции.', { importance: 3, scope: c.id });
    for (const x of living(s)) {
      if (x.id === c.id) continue;
      addOpinion(s, x.id, c.id, x.regime === 'dem' ? -30 : -15, 'nuke', 3650);
      if (x.regime === 'dem' && x.eco.gdp > 200 && !x.faction) imposeSanctions(s, x.id, c.id);
    }
  }
}

// ---------------------------------------------------------------------------
export function canStartProject(s: GameState, c: Country, type: string, provId: ProvinceId | null): string | null {
  const t = PROJECT_TYPE[type];
  if (!t) return 'Нет такого типа проекта.';
  if (t.module && !s.modules[t.module]) return `Проект доступен с дополнением «${t.module}».`;
  if (t.scope === 'province') {
    if (provId === null) return 'Укажите провинцию.';
    const ps = s.provinces[provId];
    if (ps.o !== c.id || ps.c !== c.id) return 'Строить можно только в своей подконтрольной провинции.';
    if ((ps.b[type] ?? 0) >= t.maxLevel) return 'Достигнут максимальный уровень в провинции.';
    if (s.projects.some((p) => p.country === c.id && p.type === type && p.prov === provId && (p.status === 'executing' || p.status === 'waiting'))) return 'Такой проект уже строится в провинции.';
    if (type === 'port' && !prov(provId).coast) return 'Порт возможен только в прибрежной провинции.';
  }
  return null;
}

export function startProject(s: GameState, c: Country, type: string, provId: ProvinceId | null, orderId?: string): Project | string {
  const err = canStartProject(s, c, type, provId);
  if (err) return err;
  const t = PROJECT_TYPE[type];
  const cost = projectCost(s, type, provId, c);
  const name = provId !== null ? provinceNames()[provId] : c.name;
  const p: Project = {
    id: nextId(s, 'p'), country: c.id, type, title: `${t.name}: ${name}`, prov: provId, cost, spent: 0, progress: 0,
    duration: Math.round(t.months * 30.4 * modeFactor(s, 'projects')), started: s.clock.day, status: 'executing', load: t.load, commissioned: null, orderId,
  };
  s.projects.push(p);
  return p;
}

/** Ежедневный прогресс проектов; оплата идёт ежемесячно в бюджете (статья «Государственные проекты»). */
export function dailyProjects(s: GameState) {
  for (const p of s.projects) {
    if (p.status !== 'executing') continue;
    const c = s.countries[p.country];
    if (!c?.exists) { p.status = 'cancelled'; continue; }
    if (p.prov !== null && s.provinces[p.prov].c !== p.country) { p.status = 'suspended'; continue; }
    const eff = adminEfficiency(c) * (c.eco.arrears > 0 ? 0.3 : 1);
    p.progress = Math.min(1, p.progress + eff / p.duration);
    p.spent += p.cost / p.duration;
    if (p.progress >= 1) completeProject(s, p);
  }
  // Возобновление приостановленных при возвращении контроля
  for (const p of s.projects) if (p.status === 'suspended' && p.prov !== null && s.provinces[p.prov].c === p.country) p.status = 'executing';
  if (s.projects.length > 400) s.projects = s.projects.filter((p) => p.status === 'executing' || p.status === 'suspended' || p.started > s.clock.day - 3 * 365);
}

export function projectStage(p: Project): string {
  const t = PROJECT_TYPE[p.type];
  if (p.status === 'done') return 'Введён в эксплуатацию';
  const st = t?.stages ?? ['Работы'];
  return st[Math.min(st.length - 1, Math.floor(p.progress * st.length))];
}

function completeProject(s: GameState, p: Project) {
  const c = s.countries[p.country];
  p.status = 'done';
  p.commissioned = s.clock.day;
  const t = PROJECT_TYPE[p.type];
  if (p.prov !== null) {
    const ps = s.provinces[p.prov];
    ps.b[p.type] = (ps.b[p.type] ?? 0) + 1;
    switch (p.type) {
      case 'infra': ps.infra = Math.min(1.5, ps.infra + 0.1); ps.pc *= 1.015; break;
      case 'industry': ps.pc *= 1.04; c.flags.uNat = Math.max(0.015, (c.flags.uNat ?? 0.06) - 0.001); break;
      case 'power': ps.pc *= 1.02; c.eco.potential += 0.0002; break;
      case 'university': c.flags.universities = (c.flags.universities ?? 0) + 1; break;
      case 'hospital': c.demo.health = Math.min(0.99, c.demo.health + 0.004); break;
      case 'housing': ps.unrest = Math.max(0, ps.unrest - 0.05); break;
      case 'fort': ps.fort += 1; break;
      case 'port': ps.pc *= 1.02; c.eco.openness = Math.min(2, c.eco.openness + 0.004); break;
    }
  } else if (p.type === 'shipyard') {
    c.mil.navy += p.cost * 0.8;
  }
  if (p.orderId) {
    const o = s.orders.find((x) => x.id === p.orderId);
    if (o) { o.status = 'done'; o.consequences.push({ day: s.clock.day, text: `Введено в эксплуатацию. Затраты: ${money(p.spent)}.` }); }
  }
  if (isPlayer(s, c.id)) news(s, 'national', `Введено в эксплуатацию: ${p.title}`, `${t.effect}. Фактические затраты: ${money(p.spent)} (план — ${money(p.cost)}).`, { scope: c.id, importance: 1 });
}

export function cancelProject(s: GameState, p: Project) {
  p.status = 'cancelled';
  if (p.orderId) {
    const o = s.orders.find((x) => x.id === p.orderId);
    if (o) { o.status = 'cancelled'; o.consequences.push({ day: s.clock.day, text: `Проект отменён; потрачено ${money(p.spent)}.` }); }
  }
}

export function availableTechs(c: Country) {
  return TECHS.filter((t) => (c.tech.known[t.id] ?? 0) < 1);
}

export function provincesFor(s: GameState, c: Country) {
  return ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id);
}
