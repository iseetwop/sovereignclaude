/**
 * Поведение государств под управлением ИИ. ИИ пользуется теми же действиями и ограничениями,
 * что и игрок: деньги, кадры, голоса, время. Решения разнесены по дням месяца (phase).
 */
import type { Army, Country, CountryId, GameState, ProvinceId, War } from '../types';
import { clamp, atWar, warsOf, enemiesOf, sideOf, treatyBetween, sanctions, ownedProvs, ctrlProvs, defensiveAllies, isPlayer, living, nextId } from '../state';
import { marketAccess, repayMarket, BUDGET_LINES, declareDefault, gdpPerCapita, borrowMarket, projectCost } from './economy';
import { armyPower, findPath, militaryStrength, recruit, armiesOf, canEnter, hostileProvince, orderMove, upkeepRequired } from './military';
import { opinion, sendMessage, neighbors, imposeSanctions, liftSanctions, improveRelations, evaluate } from './diplomacy';
import { declareWar, peaceAcceptance, demandableProvinces, peaceSummary, type PeaceTerms } from './war';
import { startResearch, canResearch, startProject, availableTechs } from './development';
import { TECHS } from '../content';
import { prov } from '../map/world';
import { rand, chance } from '../rng';
import { DEFENSE_BONUS } from '../../content/terrain';

export function monthlyAI(s: GameState, c: Country) {
  if (isPlayer(s, c.id)) {
    if (s.player.delegation.autoBudget) fiscal(s, c);
    return;
  }
  fiscal(s, c);
  if (!c.faction) {
    research(s, c);
    projects(s, c);
    diplomacy(s, c);
    considerWar(s, c);
  }
  warPolicy(s, c);
}

// ---------------------------------------------------------------------------
function fiscal(s: GameState, c: Country) {
  const e = c.eco, gdp = Math.max(1e-6, e.gdp);
  const def = (e.expense - e.revenue) / gdp;
  const dr = e.debt / gdp;
  const acc = marketAccess(s, c);
  if (c.faction) return;
  // Оборона: при войне и угрозах — выше привычного уровня
  const atWarNow = warsOf(s, c.id).length > 0;
  const baseMil = Math.max(0.005, c.expect.budget.military);
  let desired = baseMil;
  if (atWarNow) desired = Math.max(baseMil * 1.5, 0.04);
  const fund = c.mil.upkeep > 0 ? (e.budget.military * gdp) / c.mil.upkeep : 2;
  if (fund < 1) desired = Math.max(desired, e.budget.military * (1 / Math.max(0.3, fund)));
  e.budget.military = clamp(e.budget.military + (Math.min(0.3, desired) - e.budget.military) * 0.15, 0.002, 0.35);
  // Бюджетная консолидация
  const realRate = e.marketRate - e.inflation;
  const stress = !acc.ok || e.arrears > 0 || (def > 0.06 && dr > 0.7) || realRate > 0.08;
  if (stress && def > -0.01) {
    for (const l of BUDGET_LINES) if (l !== 'military') e.budget[l] *= 0.98;
    e.tax.indirect = Math.min(0.32, e.tax.indirect + 0.004);
    if (e.arrears > e.gdp * 0.02 && !acc.ok) {
      if (c.regime === 'aut' || c.laws.cbank === 'government') e.printing = Math.min(e.gdp * 0.004, e.printing + e.gdp * 0.0005);
      else if (dr > 1.2) declareDefault(s, c, 0.35);
    }
  } else if (def < -0.02 || (def < -0.01 && dr < 0.5 && e.treasury > e.expense / 4)) {
    // Профицит: снижать налоги или наращивать развитие
    if (rand(s) < 0.5) e.tax.direct = Math.max(0.02, e.tax.direct - 0.003);
    else { e.budget.infra *= 1.03; e.budget.education *= 1.02; }
  } else if (def > 0.035 && dr > 0.5) {
    e.tax.indirect = Math.min(0.3, e.tax.indirect + 0.002);
    e.budget.social *= 0.995; e.budget.admin *= 0.995;
  }
  // Эмиссия сворачивается, когда кризис прошёл
  if (e.printing > 0 && e.arrears <= 0) e.printing = Math.max(0, e.printing - e.gdp * 0.0005);
  // Избыточная казна гасит долг
  if (e.treasury > (e.expense / 12) * 6) repayMarket(c, e.treasury - (e.expense / 12) * 3);
  // Финансирование кассового разрыва
  if (e.treasury < 0 && acc.ok) borrowMarket(s, c, -e.treasury + e.expense / 24);
}

function research(s: GameState, c: Country) {
  if (c.eco.budget.research * c.eco.gdp < 0.05) return;
  const active = c.tech.programs.filter((p) => p.status === 'active').length;
  const want = c.eco.gdp > 3000 ? 3 : c.eco.gdp > 500 ? 2 : 1;
  if (active >= want) return;
  const options = availableTechs(c).filter((t) => !canResearch(c, t.id) && t.special !== 'nuclear');
  if (!options.length) return;
  const score = (t: (typeof TECHS)[number]) => {
    const e = t.effects;
    const v = (e.growth ?? 0) * 100 + (e.military ?? 0) * (warsOf(s, c.id).length ? 60 : 20) + (e.health ?? 0) * 40 + (e.research ?? 0) * 10 + (e.food ?? 0) * (c.demo.food < 1 ? 30 : 5);
    return v / Math.sqrt(t.cost);
  };
  options.sort((a, b) => score(b) - score(a));
  startResearch(s, c, options[0].id);
}

function projects(s: GameState, c: Country) {
  const e = c.eco;
  if (e.arrears > 0 || e.treasury < e.expense / 12) return;
  const running = s.projects.filter((p) => p.country === c.id && p.status === 'executing').length;
  const limit = 1 + Math.floor(Math.sqrt(e.gdp / 100));
  if (running >= limit || !chance(s, 0.25)) return;
  const own = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id);
  if (!own.length) return;
  const threatened = warsOf(s, c.id).length > 0;
  let type = 'infra';
  const r = rand(s);
  if (threatened && r < 0.4) type = 'fort';
  else if (r < 0.35) type = 'infra';
  else if (r < 0.6) type = 'industry';
  else if (r < 0.72) type = 'hospital';
  else if (r < 0.84) type = 'housing';
  else if (r < 0.92) type = 'university';
  else type = 'power';
  let target: ProvinceId;
  if (type === 'fort') {
    const front = own.filter((p) => prov(p).nb.some((n) => { const ctl = s.provinces[n].c; return ctl && ctl !== c.id && atWar(s, c.id, ctl); }));
    if (!front.length) return;
    target = front[Math.floor(rand(s) * front.length)];
  } else if (type === 'infra') {
    target = own.slice().sort((a, b) => s.provinces[a].infra - s.provinces[b].infra || s.provinces[b].pop - s.provinces[a].pop)[0];
  } else {
    target = own.slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)[Math.floor(rand(s) * Math.min(5, own.length))];
  }
  if (projectCost(s, type, target, c) > e.gdp * 0.01) return;
  startProject(s, c, type, target);
}

// ---------------------------------------------------------------------------
function diplomacy(s: GameState, c: Country) {
  const pl = s.player.country;
  // Игроку предложения приходят не чаще раза в полтора месяца от всего мира и раза в год от одной страны
  const playerNote = (to: CountryId) => to !== pl || ((c.flags.lastPlayerProposal ?? -1e9) < s.clock.day - 365 && (s.events.proposalToPlayer ?? -1e9) < s.clock.day - 45);
  const markPlayer = (to: CountryId) => { if (to === pl) { c.flags.lastPlayerProposal = s.clock.day; s.events.proposalToPlayer = s.clock.day; } };
  const partners = Object.entries(c.trade).sort((a, b) => b[1] - a[1]).map(([k]) => k).filter((k) => s.countries[k]?.exists);
  // Улучшение отношений с ключевыми партнёрами и союзниками
  if (chance(s, 0.12) && partners.length) {
    const t = partners[Math.floor(rand(s) * Math.min(5, partners.length))];
    if (!atWar(s, c.id, t) && c.eco.treasury > 0) improveRelations(s, c.id, t);
  }
  // Торговые соглашения
  if (chance(s, 0.04)) {
    for (const p of partners.slice(0, 6)) {
      if (treatyBetween(s, 'trade', c.id, p) || atWar(s, c.id, p) || sanctions(s, c.id, p) || sanctions(s, p, c.id)) continue;
      if (s.organizations.some((o) => o.kind === 'economic' && o.members.includes(c.id) && o.members.includes(p))) continue;
      if (opinion(s, c.id, p) < 15 || !playerNote(p)) continue;
      if (s.messages.some((m) => m.from === c.id && m.to === p && m.status !== 'accepted' && m.status !== 'rejected')) continue;
      sendMessage(s, { kind: 'trade', from: c.id, to: p, terms: {} });
      markPlayer(p);
      break;
    }
  }
  // Союзы против общих соперников
  if (chance(s, 0.015) && c.ai.rivals.length) {
    const cands = living(s).filter((x) => x.id !== c.id && !x.faction && x.ai.rivals.some((r) => c.ai.rivals.includes(r)) && !treatyBetween(s, 'alliance', c.id, x.id) && opinion(s, c.id, x.id) > 45 && playerNote(x.id));
    if (cands.length) {
      const t = cands[Math.floor(rand(s) * cands.length)];
      const ev = evaluate(s, { kind: 'alliance', from: c.id, to: t.id, terms: {} });
      if (ev.score > -15 || t.id === pl) {
        sendMessage(s, { kind: 'alliance', from: c.id, to: t.id, terms: {} });
        markPlayer(t.id);
      }
    }
  }
  // Санкции против агрессоров, напавших на друзей
  if (c.regime === 'dem' && chance(s, 0.2)) {
    for (const w of s.wars) {
      if (w.status !== 'active' || s.clock.day - w.start > 120) continue;
      const aggressor = w.attackers.leader, victim = w.defenders.leader;
      if (aggressor === c.id || !s.countries[aggressor]?.recognized) continue;
      if (opinion(s, c.id, victim) > 25 && opinion(s, c.id, aggressor) < -10 && !sanctions(s, c.id, aggressor)) imposeSanctions(s, c.id, aggressor);
    }
  }
  // Снятие санкций при потеплении
  if (chance(s, 0.05)) {
    for (const t of s.treaties) {
      if (t.type !== 'sanction' || t.status !== 'in_force' || t.parties[0] !== c.id) continue;
      if (opinion(s, c.id, t.parties[1]) > 10 && !atWar(s, t.parties[1], c.id)) { liftSanctions(s, c.id, t.parties[1]); break; }
    }
  }
}

// ---------------------------------------------------------------------------
function considerWar(s: GameState, c: Country) {
  if (warsOf(s, c.id).length || c.stability < 45 || c.mil.exhaustion > 0.1) return;
  if (s.clock.day - c.ai.lastWar < 5 * 365) return;
  const p = c.ai.aggression * 0.008 * (c.regime === 'dem' ? 0.15 : 1);
  if (!chance(s, p)) return;
  // Цель — сосед с притязаниями или соперник
  const targets = [...neighbors(s, c.id)].filter((t) => {
    const T = s.countries[t];
    if (!T?.exists || T.faction) return false;
    if (treatyBetween(s, 'peace', c.id, t) || treatyBetween(s, 'nap', c.id, t) || treatyBetween(s, 'alliance', c.id, t)) return false;
    // Зависимое государство и его покровитель не воюют друг с другом, пока зависимость прочна
    if ((c.overlord?.id === t && c.overlord.loyalty >= 30) || (T.overlord?.id === c.id && T.overlord.loyalty >= 30)) return false;
    const claims = c.ai.claims.some((pp) => s.provinces[pp].o === t);
    return claims || c.ai.rivals.includes(t);
  });
  for (const t of targets) {
    const mine = militaryStrength(s, c.id);
    const theirs = militaryStrength(s, t) + defensiveAllies(s, t).reduce((a, x) => a + militaryStrength(s, x) * 0.6, 0);
    const nukeDeterrent = s.countries[t].nuclear && !c.nuclear ? 0 : s.countries[t].nuclear ? 0.3 : 1;
    // Ядерное сдерживание: война с ядерной державой начинается крайне редко
    if (s.countries[t].nuclear && !chance(s, 0.15)) continue;
    if (mine > theirs * (2.2 - c.ai.aggression) && nukeDeterrent > 0.2 && opinion(s, c.id, t) < -30) {
      const claims = c.ai.claims.filter((pp) => s.provinces[pp].o === t);
      if (claims.length && chance(s, 0.4)) {
        sendMessage(s, { kind: 'ultimatum', from: c.id, to: t, terms: { provinces: claims.slice(0, 4) } });
      } else declareWar(s, c.id, t, claims.length ? `Присоединение спорных территорий (${claims.length} пров.)` : 'Принуждение к уступкам');
      c.ai.target = t;
      return;
    }
  }
}

/** Мир и мобилизация (ежемесячно). ИИ предлагает только условия, приемлемые для себя и вероятно — для противника. */
function warPolicy(s: GameState, c: Country) {
  for (const w of warsOf(s, c.id)) {
    const side = sideOf(w, c.id)!;
    const leader = side === 'att' ? w.attackers.leader : w.defenders.leader;
    if (leader !== c.id) continue;
    const enemy = side === 'att' ? w.defenders.leader : w.attackers.leader;
    if (s.messages.some((m) => (m.kind === 'peace' || m.kind === 'demand_peace') && m.from === c.id && m.terms.war === w.id && ['in_transit', 'considering', 'reply_in_transit'].includes(m.status))) continue;
    if (!chance(s, 0.3)) continue;
    const E = s.countries[enemy];
    const gains = demandableProvinces(s, w, c.id, enemy);
    const losses = demandableProvinces(s, w, enemy, c.id);
    const candidates: PeaceTerms[] = [];
    if (c.faction) {
      if (gains.length) candidates.push({ kind: 'independence', winner: c.id });
      candidates.push({ kind: 'white', winner: c.id });
    } else {
      if (gains.length) candidates.push({ kind: 'cede', winner: c.id, provinces: gains });
      if (!gains.length && (side === 'att' ? w.score : -w.score) > 40) candidates.push({ kind: 'reparations', winner: c.id, amount: Math.max(0.01, E.eco.gdp * 0.01) });
      candidates.push({ kind: 'white', winner: c.id });
      if (losses.length) candidates.push({ kind: 'cede', winner: enemy, provinces: losses });
    }
    for (const terms of candidates) {
      if (peaceAcceptance(s, w, c.id, terms).score <= 0) continue;
      if (!isPlayer(s, enemy) && peaceAcceptance(s, w, enemy, terms).score <= 0) continue;
      if (isPlayer(s, enemy) && (s.events[`peaceOffer:${w.id}`] ?? -1e9) > s.clock.day - 90) break;
      if (isPlayer(s, enemy)) s.events[`peaceOffer:${w.id}`] = s.clock.day;
      sendMessage(s, { kind: 'peace', from: c.id, to: enemy, terms: { ...terms, war: w.id, summary: peaceSummary(s, terms) } });
      break;
    }
  }
  // Мобилизация и набор
  const wars = warsOf(s, c.id);
  if (wars.length) {
    const homeLost = ownedProvs(s, c.id).some((p) => s.provinces[p].c !== c.id);
    if (homeLost && c.mil.mobilization < 0.6 && c.mil.exhaustion < 0.7) c.mil.mobilization = Math.min(0.6, c.mil.mobilization + 0.05);
    const fund = c.mil.upkeep > 0 ? (c.eco.budget.military * c.eco.gdp) / c.mil.upkeep : 2;
    if (c.mil.manpower > 20000 && fund > 0.85 && c.eco.treasury > 0 && chance(s, 0.5)) {
      const where = c.capital !== undefined && s.provinces[c.capital].c === c.id ? c.capital : ctrlProvs(s, c.id).find((p) => s.provinces[p].o === c.id);
      if (where !== undefined) recruit(s, c, where, Math.min(c.mil.manpower * 0.3, 60000 + c.eco.gdp * 20));
    }
  }
}

// ---------------------------------------------------------------------------
/** Оперативное управление армиями (каждые несколько дней, для стран в войне). */
export function aiArmies(s: GameState, c: Country) {
  if (isPlayer(s, c.id)) return;
  const enemies = enemiesOf(s, c.id);
  if (!enemies.size) return;
  const armies = armiesOf(s, c.id).filter((a) => a.status !== 'training' && a.status !== 'battle');
  if (!armies.length) return;
  // Сила врагов по провинциям
  const enemyPower = new Map<ProvinceId, number>();
  for (const a of Object.values(s.armies)) if (enemies.has(a.owner)) enemyPower.set(a.prov, (enemyPower.get(a.prov) ?? 0) + armyPower(a));
  const front = new Set<ProvinceId>();
  for (const p of ctrlProvs(s, c.id)) if (prov(p).nb.some((n) => hostileProvince(s, c.id, n))) front.add(p);
  const capital = c.capital;
  for (const a of armies) {
    if (a.status === 'siege' && hostileProvince(s, c.id, a.prov)) continue; // продолжает осаду
    if (a.path.length) continue;
    const here = a.prov;
    const myP = armyPower(a);
    // Угроза столице: если враг рядом со столицей, оборонять её
    const capThreat = capital !== undefined && s.provinces[capital].c === c.id && prov(capital).nb.some((n) => (enemyPower.get(n) ?? 0) > 0);
    if (capThreat && here !== capital && rand(s) < 0.3) { orderMove(s, a, capital); continue; }
    // Допустимые цели: освобождение своих земель, притязания, приграничный пояс врага (рядом с нашей
    // собственной территорией). Глубокие рейды по пустым тылам противника ИИ не предпринимает.
    const allowed = (t: ProvinceId) => {
      const ps = s.provinces[t];
      if (ps.o === c.id || c.ai.claims.includes(t)) return true;
      if (c.faction) return ps.o === c.faction.of;
      return prov(t).nb.some((n) => s.provinces[n].o === c.id && s.provinces[n].c === c.id);
    };
    const targets = prov(here).nb.filter((n) => hostileProvince(s, c.id, n) && canEnter(s, c.id, n) && allowed(n));
    if (a.supply < 0.45 && s.provinces[here].c !== c.id) {
      // Без снабжения — отход к своим
      const back = prov(here).nb.find((n) => s.provinces[n].c === c.id);
      if (back !== undefined) { a.path = [back]; a.move = 0; a.status = 'moving'; continue; }
    }
    if (targets.length) {
      // Держать линию: нельзя оголять участок, если рядом сильный противник и прикрыть некому
      const friendsHere = armies.filter((x) => x !== a && x.prov === here).reduce((t, x) => t + armyPower(x), 0);
      const threatHere = (except: ProvinceId) => prov(here).nb.filter((n) => n !== except).reduce((t, n) => Math.max(t, enemyPower.get(n) ?? 0), 0);
      let best: ProvinceId | null = null, bestScore = 0;
      for (const t of targets) {
        const ep = enemyPower.get(t) ?? 0;
        const fort = s.provinces[t].fort;
        const defMult = 1 + (DEFENSE_BONUS[prov(t).t] ?? 0) + fort * 0.12;
        const ratio = myP / Math.max(1, ep * defMult);
        const liberation = s.provinces[t].o === c.id;
        const value = (liberation ? 1.6 : c.ai.claims.includes(t) ? 1.4 : 1) * (ep === 0 ? 1.2 : 1);
        const need = 1.35 - c.ai.aggression * 0.2 - (liberation ? 0.15 : 0);
        const exposed = s.provinces[here].c === c.id && threatHere(t) > friendsHere * 1.5 + 1;
        if (exposed) continue;
        if (ratio > need && ratio * value > bestScore) { best = t; bestScore = ratio * value; }
      }
      if (best !== null) { a.path = [best]; a.move = 0; a.status = 'moving'; a.stance = 'advance'; continue; }
      // Держать оборону на фронте
      a.status = 'idle';
      continue;
    }
    // В тылу — выдвигаться к ближайшему участку фронта
    if (front.size && !front.has(here)) {
      let bestF: ProvinceId | null = null, bd = Infinity;
      const pa = prov(here);
      for (const f of front) { const pf = prov(f); const d = Math.hypot(pf.x - pa.x, pf.y - pa.y); if (d < bd) { bd = d; bestF = f; } }
      if (bestF !== null) orderMove(s, a, bestF);
    }
  }
}

export function aiThinksAbout(s: GameState, c: Country): string {
  if (warsOf(s, c.id).length) return 'Ведёт войну';
  if (c.ai.target) return `Напряжённость со страной ${s.countries[c.ai.target]?.name ?? c.ai.target}`;
  return c.eco.growth > 0.03 ? 'Экономический рост' : 'Внутренние дела';
}
