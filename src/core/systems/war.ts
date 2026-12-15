/**
 * Войны: объявление, вовлечение союзников, счёт войны, усталость, мирные условия.
 */
import type { Country, CountryId, GameState, ProvinceId, War } from '../types';
import {
  clamp, nextId, news, chronicle, isPlayer, atWar, warsOf, sideOf, defensiveAllies, addOpinion, addTrust, treatyBetween,
  ownedProvs, ctrlProvs, colonyProvs, setControl, setOwner, living, sameOrg,
} from '../state';
import { provinceOutput } from './economy';
import { findPath } from './military';
import { money } from '../format';
import { sendMessage, registerWarHooks } from './diplomacy';
import type { DiploMessage } from '../types';
import type { Factor } from './economy';
import { bumpGroup } from './politics';
import { CULTURE_GROUP } from '../content';

export type PeaceKind = 'white' | 'cede' | 'annex' | 'reparations' | 'independence';
export const PEACE_NAMES: Record<PeaceKind, string> = {
  white: 'Мир на основе статус-кво', cede: 'Передача занятых провинций', annex: 'Полная аннексия', reparations: 'Репарации', independence: 'Признание независимости',
};

export function declareWar(s: GameState, attacker: CountryId, defender: CountryId, goal: string, opts: { silentAllies?: boolean } = {}): War | string {
  const a = s.countries[attacker], d = s.countries[defender];
  if (!a || !d || !d.exists) return 'Нет такого государства.';
  if (attacker === defender) return 'Нельзя объявить войну самим себе.';
  if (atWar(s, attacker, defender)) return 'Война уже идёт.';
  // Нарушение договоров
  const violations: string[] = [];
  for (const t of s.treaties) {
    if (t.status !== 'in_force') continue;
    if (!t.parties.includes(attacker) || !t.parties.includes(defender)) continue;
    if (['nap', 'alliance', 'peace', 'access', 'trade'].includes(t.type)) {
      t.status = 'violated';
      violations.push(t.type);
    }
  }
  const war: War = {
    id: nextId(s, 'w'),
    name: `Война: ${a.name} против ${d.name}`,
    attackers: { leader: attacker, members: [attacker], goals: [goal] },
    defenders: { leader: defender, members: [defender], goals: ['Отражение агрессии'] },
    start: s.clock.day,
    score: 0,
    battleScore: 0,
    casualties: { [attacker]: { killed: 0, wounded: 0, captured: 0 }, [defender]: { killed: 0, wounded: 0, captured: 0 } },
    battles: 0,
    status: 'active',
    targets: a.ai.claims.filter((p) => s.provinces[p].o === defender || s.provinces[p].c === defender),
  };
  s.wars.push(war);
  a.ai.lastWar = s.clock.day;
  d.ai.lastWar = s.clock.day;
  // Реакция мира: агрессия без притязаний осуждается сильнее
  const hasClaim = war.targets.length > 0 || d.ai.rivals.includes(attacker) && a.ai.rivals.includes(defender);
  const isRebels = !d.recognized || !a.recognized;
  if (!isRebels) {
    a.reputation = clamp(a.reputation - (hasClaim ? 8 : 15) - violations.length * 10, 0, 100);
    for (const c of living(s)) {
      if (c.id === attacker || c.id === defender) continue;
      const friendDef = sameOrg(s, c.id, defender, true) || treatyBetween(s, 'alliance', c.id, defender);
      const v = (hasClaim ? -6 : -12) * (c.regime === 'dem' ? 1.3 : 0.7) + (friendDef ? -15 : 0) - violations.length * 8;
      addOpinion(s, c.id, attacker, v, 'aggression', 3650);
      if (violations.length) addTrust(s, c.id, attacker, -12 * violations.length);
    }
    addOpinion(s, defender, attacker, -60);
    addTrust(s, defender, attacker, -50);
  }
  // Общество страны-агрессора
  if (!isRebels) {
    for (const g of a.groups) bumpGroup(a, g.id as any, g.id === 'security' ? 4 : -4);
    for (const g of d.groups) bumpGroup(d, g.id as any, 6); // сплочение вокруг флага
  }
  const imp = isPlayer(s, attacker) || isPlayer(s, defender) ? 3 : a.eco.gdp + d.eco.gdp > 300 ? 2 : 1;
  news(s, 'military', `${a.name} объявляет войну стране ${d.name}`, `Цель войны: ${goal}.${violations.length ? ' Нарушены действующие договоры.' : ''}`, { scope: isPlayer(s, defender) ? defender : attacker, importance: imp });
  chronicle(s, `${a.name} начинает войну против страны ${d.name}`, 'war', attacker);
  if (!opts.silentAllies) callAllies(s, war, 'def');
  return war;
}

/** Призыв союзников: оборонительные союзники защищающейся стороны получают просьбу о помощи. */
export function callAllies(s: GameState, w: War, side: 'att' | 'def') {
  const leader = side === 'def' ? w.defenders.leader : w.attackers.leader;
  const enemy = side === 'def' ? w.attackers.leader : w.defenders.leader;
  for (const ally of defensiveAllies(s, leader)) {
    if (w.attackers.members.includes(ally) || w.defenders.members.includes(ally)) continue;
    // Союзник не воюет против своего же союзника по договору (например, член НАТО напал на члена НАТО)
    if (defensiveAllies(s, enemy).includes(ally) && side === 'def' && sameOrg(s, ally, enemy, true)) continue;
    sendMessage(s, { kind: 'call_to_arms', from: leader, to: ally, terms: { war: w.id, side } });
  }
}

export function joinWar(s: GameState, w: War, who: CountryId, side: 'att' | 'def') {
  const list = side === 'att' ? w.attackers.members : w.defenders.members;
  if (list.includes(who)) return;
  list.push(who);
  w.casualties[who] ??= { killed: 0, wounded: 0, captured: 0 };
  const c = s.countries[who];
  c.ai.lastWar = s.clock.day;
  const enemyLeader = side === 'att' ? w.defenders.leader : w.attackers.leader;
  addOpinion(s, enemyLeader, who, -40);
  // Договоры с противником разрываются
  for (const t of s.treaties) if (t.status === 'in_force' && t.parties.includes(who) && (side === 'att' ? w.defenders : w.attackers).members.some((m) => t.parties.includes(m)) && ['nap', 'trade', 'access', 'alliance'].includes(t.type)) t.status = 'terminated';
  news(s, 'military', `${c.name} вступает в войну`, `${c.name} выступает на стороне страны ${s.countries[side === 'att' ? w.attackers.leader : w.defenders.leader].name} в войне «${w.name}».`, {
    scope: who, importance: isPlayer(s, who) || w.attackers.members.includes(s.player.country) || w.defenders.members.includes(s.player.country) ? 2 : 1,
  });
}

// ---------------------------------------------------------------------------
/** Счёт войны: занятая доля выпуска противника и итоги сражений. */
export function updateWarScore(s: GameState, w: War) {
  const occ = (members: CountryId[], enemies: CountryId[]) => {
    let all = 0, lost = 0;
    for (const m of members) for (const p of ownedProvs(s, m)) {
      const v = provinceOutput(s, p) + s.provinces[p].pop / 2e6;
      all += v;
      const c = s.provinces[p].c;
      if (c && enemies.includes(c)) lost += v;
    }
    return all > 0 ? lost / all : 0;
  };
  const defLost = occ(w.defenders.members, w.attackers.members);
  const attLost = occ(w.attackers.members, w.defenders.members);
  w.battleScore = clamp(w.battleScore * 0.97, -30, 30);
  w.score = clamp((defLost - attLost) * 130 + w.battleScore, -100, 100);
}

export function warExhaustionOf(s: GameState, side: CountryId[]): number {
  return side.reduce((a, m) => Math.max(a, s.countries[m]?.mil.exhaustion ?? 0), 0);
}

// ---------------------------------------------------------------------------
/** Условия всегда описывают итог в пользу winner (выгодоприобретателя). */
export interface PeaceTerms { kind: PeaceKind; winner: CountryId; provinces?: ProvinceId[]; amount?: number }

/** Оценка готовности стороны принять мир (для ИИ и советников): положительное — согласны. */
export function peaceAcceptance(s: GameState, w: War, receiver: CountryId, terms: PeaceTerms): { score: number; reasons: Factor[] } {
  const side = sideOf(w, receiver);
  const myScore = side === 'att' ? w.score : -w.score;
  const c = s.countries[receiver];
  const reasons: Factor[] = [];
  const add = (label: string, value: number) => { if (Math.abs(value) >= 0.5) reasons.push({ label, value: Math.round(value) }); };
  const ex = c.mil.exhaustion;
  add(`Военная усталость (${ex > 0.5 ? 'высокая' : ex > 0.25 ? 'заметная' : 'низкая'})`, ex * ex * 100);
  add(`Положение на фронте (${myScore > 10 ? 'мы выигрываем' : myScore < -10 ? 'мы проигрываем' : 'равновесие'})`, -myScore * 0.8);
  const months = (s.clock.day - w.start) / 30;
  if (months > 24) add('Затяжная война', 5);
  const onWinnerSide = sideOf(w, terms.winner) === side;
  if (terms.kind !== 'white') {
    if (!onWinnerSide) {
      const owned = ownedProvs(s, receiver).length || 1;
      const share = terms.kind === 'annex' ? 1 : (terms.provinces?.length ?? 0) / owned;
      const pen = terms.kind === 'annex' ? 200 : terms.kind === 'reparations' ? 25 : terms.kind === 'independence' ? 35 + share * 100 : 20 + share * 150;
      add('Тяжесть условий', -pen);
      if (terms.kind === 'cede' || terms.kind === 'independence') {
        add('Отказ от своей земли — удар по национальной гордости', -10);
        const ownPeople = (terms.provinces ?? []).filter((p) => s.provinces[p].culture === c.culture).length;
        if (ownPeople) add('Под властью противника остаются соотечественники', -Math.min(25, ownPeople * 6));
      }
      // Внешняя поддержка позволяет продолжать сопротивление
      let aid = 0;
      for (const t of s.treaties) if (t.type === 'subsidy' && t.status === 'in_force' && t.parties[1] === receiver) aid += Number(t.terms.amount) || 0;
      if (aid > 0) add('Поддержка союзников', -Math.min(30, (aid / Math.max(1e-6, c.eco.gdp)) * 100));
      if (terms.kind === 'annex' && myScore > -90) add('Государство не сдаётся, пока сопротивление возможно', -100);
    } else add('Условия выгодны нам', 30);
  }
  if (terms.kind === 'white' && side === 'att' && w.targets.length && myScore > 0) add('Цели войны не достигнуты', -25);
  if (c.ai.aggression > 0.5 && myScore > 0) add('Курс на продолжение войны', -15);
  if (c.faction && terms.kind === 'white') add('Повстанцы не сложат оружие без уступок', -20);
  return { score: reasons.reduce((a, r) => a + r.value, 0), reasons };
}

/** Заключение мира. winner — сторона, в пользу которой условия. */
export function makePeace(s: GameState, w: War, winner: CountryId, loser: CountryId, terms: PeaceTerms) {
  const W = s.countries[winner], L = s.countries[loser];
  w.status = 'ended';
  w.ended = s.clock.day;
  let result = PEACE_NAMES[terms.kind];
  const allMembers = [...w.attackers.members, ...w.defenders.members];
  const ceded = new Set<ProvinceId>();
  if (terms.kind === 'cede' && terms.provinces) for (const p of terms.provinces) ceded.add(p);
  if (terms.kind === 'annex') for (const p of ownedProvs(s, loser)) ceded.add(p);
  if (terms.kind === 'independence') for (const p of ctrlProvs(s, winner)) if (s.provinces[p].o === loser) ceded.add(p);
  // Колониальная держава присоединяет земли другого народа как колонии (в эпохах без колоний правило не срабатывает)
  const empire = colonyProvs(s, winner).length > 0;
  for (const p of ceded) setOwner(s, p, winner);
  for (const p of ceded) {
    const ps = s.provinces[p];
    ps.colony = empire && (CULTURE_GROUP[ps.culture] ?? ps.culture) !== (CULTURE_GROUP[W.culture] ?? W.culture);
  }
  if (ceded.size) s.mapRev++;
  // Всё остальное занятое возвращается владельцам
  for (const m of allMembers) {
    for (const p of ctrlProvs(s, m)) {
      const o = s.provinces[p].o;
      if (o && o !== m && allMembers.includes(o) && !ceded.has(p)) setControl(s, p, o);
    }
  }
  if (terms.kind === 'reparations' && terms.amount) {
    s.treaties.push({ id: nextId(s, 't'), type: 'subsidy', parties: [loser, winner], signed: s.clock.day, inForce: s.clock.day, until: s.clock.day + 3650, status: 'in_force', terms: { amount: terms.amount, purpose: 'Репарации' } });
    result += ` (${money(terms.amount)} в год, 10 лет)`;
  }
  if (terms.kind === 'independence') {
    W.recognized = true;
    W.legitimacy = Math.max(W.legitimacy, 40);
  }
  if (terms.kind === 'annex') {
    L.exists = false;
    for (const a of Object.values(s.armies)) if (a.owner === loser) delete s.armies[a.id];
  }
  w.result = result;
  // Перемирие на 5 лет между лидерами
  if (L.exists) s.treaties.push({ id: nextId(s, 't'), type: 'peace', parties: [winner, loser], signed: s.clock.day, inForce: s.clock.day, until: s.clock.day + 5 * 365, status: 'in_force', terms: { war: w.id } });
  // Войска в чужих землях возвращаются
  for (const a of Object.values(s.armies)) {
    if (!allMembers.includes(a.owner)) continue;
    const c = s.provinces[a.prov].c;
    if (c !== a.owner && c && !s.treaties.some((t) => t.status === 'in_force' && (t.type === 'access' || t.type === 'alliance') && t.parties.includes(a.owner) && t.parties.includes(c))) {
      const home = s.countries[a.owner]?.capital;
      if (home !== undefined) {
        const path = findPath(s, a.owner, a.prov, home);
        if (path) { a.path = path; a.status = 'moving'; }
        else { a.prov = home; a.path = []; a.status = 'idle'; }
      }
    }
    if (a.status === 'battle' || a.status === 'siege') a.status = 'idle';
  }
  const pl = s.player.country;
  const involved = allMembers.includes(pl);
  news(s, 'military', `Мир: ${W.name} и ${L.name}`, `Война «${w.name}» окончена. Условия: ${result}.${ceded.size ? ` Передано провинций: ${ceded.size}.` : ''}`, { scope: involved ? pl : winner, importance: involved ? 3 : 2 });
  chronicle(s, `Окончание войны «${w.name}»: ${result}`, 'peace', winner);
  if (!L.exists) {
    news(s, 'world', `${L.name} прекращает существование`, `Территория государства полностью перешла под власть страны ${W.name}.`, { importance: 2 });
    chronicle(s, `${L.name} прекращает существование`, 'state', loser);
  }
}

/** Провинции, которые победитель может потребовать: занятые им земли проигравшего. */
export function demandableProvinces(s: GameState, w: War, winner: CountryId, loser: CountryId): ProvinceId[] {
  const out: ProvinceId[] = [];
  for (const p of ctrlProvs(s, winner)) if (s.provinces[p].o === loser) out.push(p);
  return out;
}

/** Ежемесячно: счёт войн, выход из войны союзников при отсутствии лидеров. */
export function monthlyWars(s: GameState) {
  for (const w of s.wars) {
    if (w.status !== 'active') continue;
    updateWarScore(s, w);
    // Сторона без живых участников — конец войны
    w.attackers.members = w.attackers.members.filter((m) => s.countries[m]?.exists);
    w.defenders.members = w.defenders.members.filter((m) => s.countries[m]?.exists);
    if (!w.attackers.members.length || !w.defenders.members.length) {
      w.status = 'ended'; w.ended = s.clock.day; w.result = 'Одна из сторон прекратила существование';
      continue;
    }
    // Государство без подконтрольной территории и без войск капитулирует перед лидером другой стороны
    for (const [side, other] of [[w.attackers, w.defenders], [w.defenders, w.attackers]] as const) {
      const lead = s.countries[side.leader];
      if (w.status !== 'active' || !lead || lead.faction) continue;
      if (ctrlProvs(s, lead.id).length > 0 || Object.values(s.armies).some((a) => a.owner === lead.id)) continue;
      makePeace(s, w, other.leader, lead.id, { kind: 'annex', winner: other.leader });
      w.result = `Капитуляция: ${w.result}`;
    }
    if (w.status !== 'active') continue;
    // Повстанцы без провинций и армий разгромлены
    for (const side of [w.attackers, w.defenders]) {
      for (const m of [...side.members]) {
        const c = s.countries[m];
        if (c && c.faction && ctrlProvs(s, m).length === 0 && !Object.values(s.armies).some((a) => a.owner === m)) {
          c.exists = false;
          w.status = 'ended'; w.ended = s.clock.day; w.result = 'Восстание подавлено';
          news(s, 'national', `${c.name}: восстание подавлено`, 'Вооружённые формирования разгромлены, мятежные районы под контролем правительства.', { scope: c.faction.of, importance: isPlayer(s, c.faction.of) ? 2 : 1 });
          chronicle(s, `Подавлено восстание: ${c.name}`, 'revolt', c.faction.of);
        }
      }
    }
  }
}

export function warsWithPlayer(s: GameState): War[] {
  return warsOf(s, s.player.country);
}

export function countryWarGoal(s: GameState, a: Country, target: Country): string {
  const claims = a.ai.claims.filter((p) => s.provinces[p].o === target.id || s.provinces[p].c === target.id);
  return claims.length ? `Присоединение спорных территорий (${claims.length} пров.)` : 'Принуждение к уступкам';
}

// ---------------------------------------------------------------------------
/** Связка с дипломатией: мирные предложения, призывы союзников, отвергнутые ультиматумы. */

export function setupWarHooks() {
  registerWarHooks({
    evalPeace: (s: GameState, m: DiploMessage) => {
      const w = s.wars.find((x) => x.id === m.terms.war);
      if (!w || w.status !== 'active') return { score: -100, reasons: [{ label: 'Война уже окончена', value: -100 }] };
      return peaceAcceptance(s, w, m.to, m.terms as PeaceTerms);
    },
    applyPeace: (s: GameState, m: DiploMessage) => {
      const w = s.wars.find((x) => x.id === m.terms.war);
      if (!w || w.status !== 'active') return;
      const terms = m.terms as PeaceTerms;
      const winSide = sideOf(w, terms.winner);
      const loser = winSide === 'att' ? w.defenders.leader : w.attackers.leader;
      makePeace(s, w, terms.winner, loser, terms);
    },
    applyCall: (s: GameState, m: DiploMessage) => {
      const w = s.wars.find((x) => x.id === m.terms.war);
      if (w && w.status === 'active') joinWar(s, w, m.to, m.terms.side);
    },
    onUltimatumRejected: (s: GameState, m: DiploMessage) => {
      if (!atWar(s, m.from, m.to)) declareWar(s, m.from, m.to, 'Отказ выполнить ультиматум');
    },
  });
}

/** Краткое описание условий мира для текстов. */
export function peaceSummary(s: GameState, t: PeaceTerms): string {
  const w = s.countries[t.winner]?.name ?? t.winner;
  switch (t.kind) {
    case 'white': return 'мир без аннексий и контрибуций, занятые территории возвращаются';
    case 'cede': return `передача стране ${w} провинций: ${t.provinces?.length ?? 0}`;
    case 'annex': return `полная аннексия в пользу страны ${w}`;
    case 'reparations': return `репарации в пользу страны ${w}: ${money(t.amount ?? 0)} в год в течение 10 лет`;
    case 'independence': return `признание независимости: ${w}`;
  }
}
