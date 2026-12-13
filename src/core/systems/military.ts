/**
 * Вооружённые силы: армии на графе провинций, марш, снабжение, бои, осады, набор и содержание.
 * Флот абстрактен (боевая мощь), он открывает морские переходы и ведёт блокаду.
 */
import type { Army, Country, CountryId, GameState, ProvinceId, War } from '../types';
import { WORLD } from '../../content/params';
import { MOVE_COST, DEFENSE_BONUS } from '../../content/terrain';
import { prov, provDistance, provinceNames } from '../map/world';
import {
  clamp, atWar, warBetween, enemiesOf, treatyBetween, defensiveAllies, sideOf, nextId, isPlayer, news, chronicle, warsOf, setControl,
} from '../state';
import { gdpPerCapita, techSum, spend } from './economy';
import { manpowerPool, applyLosses } from './population';
import { men as fmtMen } from '../format';
import { rand } from '../rng';
import { MinHeap } from '../heap';
import type { StaticProvince } from '../types';

/** Допустимая эвристика: прямое расстояние при максимальной скорости марша (сутки). */
function heuristic(id: ProvinceId, target: StaticProvince): number {
  const p = prov(id);
  return Math.hypot(p.lon - target.lon, p.lat - target.lat) * 40 / (WORLD.marchKmDay * 1.15) * 0.5;
}

export function soldierCost(c: Country): number {
  return Math.max(WORLD.soldierCostMin * 0.35, (WORLD.soldierCostK * gdpPerCapita(c)) / 1e9);
}

export function militaryQualityCap(c: Country): number {
  const pc = gdpPerCapita(c);
  return clamp(0.45 + 0.35 * clamp(Math.log10(Math.max(500, pc) / 1000) / 1.8, 0, 1.2), 0.3, 1.2) + techSum(c, 'military');
}

export function armiesOf(s: GameState, id: CountryId): Army[] {
  return Object.values(s.armies).filter((a) => a.owner === id);
}
export function menUnderArms(s: GameState, id: CountryId): number {
  let m = 0;
  for (const a of Object.values(s.armies)) if (a.owner === id) m += a.men;
  return m;
}

export function upkeepRequired(s: GameState, c: Country): number {
  const war = warsOf(s, c.id).length > 0;
  return menUnderArms(s, c.id) * soldierCost(c) * (war ? 1.4 : 1) + c.mil.navy * 0.08;
}

export function armyPower(a: Army): number {
  return a.men * a.ready * a.equip * (0.5 + 0.5 * a.training) * a.morale * (0.4 + 0.6 * a.supply) * (0.9 + 0.2 * a.commander.skill);
}

// ---------------------------------------------------------------------------
/** Может ли армия страны войти в провинцию: своя, союзная (по войне/доступу) или вражеская. */
export function canEnter(s: GameState, who: CountryId, p: ProvinceId): boolean {
  const ps = s.provinces[p];
  const ctrl = ps.c, owner = ps.o;
  if (!ctrl || ctrl === who || owner === who) return true;
  if (atWar(s, who, ctrl)) return true;
  if (owner && atWar(s, who, owner) && ctrl !== who) return atWar(s, who, ctrl) || ctrl === owner;
  if (treatyBetween(s, 'access', who, ctrl) || treatyBetween(s, 'alliance', who, ctrl)) return true;
  // Союзник по текущей войне
  for (const w of warsOf(s, who)) {
    const side = sideOf(w, who);
    const mine = side === 'att' ? w.attackers.members : w.defenders.members;
    if (mine.includes(ctrl)) return true;
  }
  return false;
}

export function hostileProvince(s: GameState, who: CountryId, p: ProvinceId): boolean {
  const ctrl = s.provinces[p].c;
  return !!ctrl && ctrl !== who && atWar(s, who, ctrl);
}

export function seaAllowed(s: GameState, who: CountryId): boolean {
  const c = s.countries[who];
  if (!c || c.mil.navy < 1) return false;
  let enemyNavy = 0;
  for (const e of enemiesOf(s, who)) enemyNavy = Math.max(enemyNavy, s.countries[e]?.mil.navy ?? 0);
  return c.mil.navy * c.mil.navyReady >= enemyNavy * 0.7;
}

export function stepDays(s: GameState, a: Army | null, from: ProvinceId, to: ProvinceId, sea: boolean): number {
  const d = provDistance(from, to);
  if (sea) return 2 + d / 350;
  const pt = prov(to);
  const infra = s.provinces[to].infra;
  const speed = WORLD.marchKmDay * (0.55 + 0.6 * infra) / (MOVE_COST[pt.t] ?? 1);
  const slow = a && a.supply < 0.5 ? 1.3 : 1;
  return Math.max(0.5, (d / speed) * slow);
}

/** Поиск пути (Дейкстра на графе провинций с учётом права прохода). */
export function findPath(s: GameState, who: CountryId, from: ProvinceId, to: ProvinceId, maxNodes = 4000): ProvinceId[] | null {
  if (from === to) return [];
  if (!canEnter(s, who, to)) return null;
  const sea = seaAllowed(s, who);
  const dist = new Map<ProvinceId, number>([[from, 0]]);
  const prev = new Map<ProvinceId, ProvinceId>();
  const open = new MinHeap<ProvinceId>();
  open.push(0, from);
  const target = prov(to);
  let visited = 0;
  while (open.size) {
    const [f0, cur] = open.pop()!;
    if (cur === to) break;
    const d0 = dist.get(cur) ?? Infinity;
    if (f0 > d0 + heuristic(cur, target) + 1e-9) continue;
    if (++visited > maxNodes) return null;
    const pc = prov(cur);
    // Через вражескую провинцию нельзя пройти транзитом — её надо занять
    if (cur !== from && hostileProvince(s, who, cur)) continue;
    const edges: [ProvinceId, boolean][] = pc.nb.map((n) => [n, false]);
    if (sea && pc.coast) for (const n of pc.sea) edges.push([n, true]);
    for (const [n, isSea] of edges) {
      if (!canEnter(s, who, n)) continue;
      const nd = d0 + stepDays(s, null, cur, n, isSea);
      if (nd < (dist.get(n) ?? Infinity)) {
        dist.set(n, nd);
        prev.set(n, cur);
        open.push(nd + heuristic(n, target), n);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path: ProvinceId[] = [];
  for (let c: ProvinceId | undefined = to; c !== undefined && c !== from; c = prev.get(c)) path.unshift(c);
  return path;
}

export function orderMove(s: GameState, a: Army, to: ProvinceId): boolean {
  const path = findPath(s, a.owner, a.prov, to);
  if (!path) return false;
  a.path = path;
  a.move = 0;
  if (a.status !== 'training') a.status = path.length ? 'moving' : 'idle';
  a.siege = 0;
  return true;
}

// ---------------------------------------------------------------------------
export function recruit(s: GameState, c: Country, p: ProvinceId, men: number): Army | string {
  men = Math.floor(men);
  if (men < 1000) return 'Слишком малое пополнение: минимум 1 000 человек.';
  if (s.provinces[p].o !== c.id || s.provinces[p].c !== c.id) return 'Набор возможен только в своей подконтрольной провинции.';
  if (c.mil.manpower < men) return `Недостаточно призывного резерва: доступно ${fmtMen(c.mil.manpower)}.`;
  const cost = men * WORLD.equipCost * (0.5 + gdpPerCapita(c) / 60000);
  spend(c, 'recruit', cost);
  c.mil.manpower -= men;
  const qCap = militaryQualityCap(c);
  const id = nextId(s, 'a');
  const n = Object.values(s.armies).filter((x) => x.owner === c.id).length + 1;
  const a: Army = {
    id, owner: c.id, name: `${n}-я армия`, prov: p, path: [], move: 0, men, ready: 0.3, morale: 0.75, supply: 1,
    equip: qCap * 0.8, training: 0.1, wounded: 0, siege: 0, status: 'training',
    commander: { name: '', skill: 0.3 + rand(s) * 0.5 }, stance: 'hold',
  };
  s.armies[id] = a;
  return a;
}

export function disband(s: GameState, a: Army, men?: number) {
  const c = s.countries[a.owner];
  const n = Math.min(a.men, men ?? a.men);
  a.men -= n;
  if (c) c.mil.manpower += n * 0.8;
  if (a.men < 500) {
    if (c) c.mil.manpower += a.men * 0.8;
    delete s.armies[a.id];
  }
}

export function mergeArmies(s: GameState, ids: string[]): Army | string {
  const list = ids.map((i) => s.armies[i]).filter(Boolean);
  if (list.length < 2) return 'Нужно минимум две армии.';
  const p = list[0].prov, owner = list[0].owner;
  if (!list.every((a) => a.prov === p && a.owner === owner)) return 'Объединять можно только армии одной страны в одной провинции.';
  const base = list[0];
  for (const a of list.slice(1)) {
    const tot = base.men + a.men;
    for (const k of ['ready', 'morale', 'supply', 'equip', 'training'] as const) base[k] = (base[k] * base.men + a[k] * a.men) / tot;
    base.men = tot;
    base.wounded += a.wounded;
    delete s.armies[a.id];
  }
  base.path = [];
  base.status = 'idle';
  return base;
}

export function splitArmy(s: GameState, a: Army): Army | string {
  if (a.men < 4000) return 'Армия слишком мала для разделения.';
  const half = Math.floor(a.men / 2);
  a.men -= half;
  const id = nextId(s, 'a');
  const n = Object.values(s.armies).filter((x) => x.owner === a.owner).length + 1;
  const b: Army = { ...a, id, name: `${n}-я армия`, men: half, wounded: 0, path: [], status: a.status === 'training' ? 'training' : 'idle', commander: { name: '', skill: a.commander.skill * 0.9 } };
  s.armies[id] = b;
  return b;
}

// ---------------------------------------------------------------------------
/** Ежедневный ход войск: марш, снабжение, бои, осады. */
export function dailyMilitary(s: GameState) {
  const byProv = new Map<ProvinceId, Army[]>();
  for (const a of Object.values(s.armies)) {
    // Обучение
    if (a.status === 'training') {
      a.training = Math.min(1, a.training + 1 / WORLD.trainingDays);
      a.ready = Math.min(1, a.ready + 0.7 / WORLD.trainingDays);
      if (a.training >= 0.6) { a.status = a.path.length ? 'moving' : 'idle'; }
    }
    // Марш
    if (a.path.length && a.status !== 'battle' && a.status !== 'training') {
      const next = a.path[0];
      if (!canEnter(s, a.owner, next)) { a.path = []; a.status = 'idle'; }
      else {
        const isSea = !prov(a.prov).nb.includes(next);
        a.move += 1 / stepDays(s, a, a.prov, next, isSea);
        a.status = 'moving';
        if (a.move >= 1) {
          a.prov = next;
          a.path.shift();
          a.move = 0;
          if (hostileProvince(s, a.owner, a.prov)) { a.path = []; a.status = 'siege'; a.siege = 0; }
          else if (!a.path.length) a.status = 'idle';
        }
      }
    }
    // Снабжение
    const ps = s.provinces[a.prov];
    const friendly = ps.c === a.owner || (ps.c !== null && !atWar(s, a.owner, ps.c));
    if (friendly) {
      const base = (ps.b.base ?? 0) > 0 ? 0.08 : 0.05;
      a.supply = Math.min(1, a.supply + base);
    } else {
      const nearFriend = prov(a.prov).nb.some((n) => s.provinces[n].c === a.owner);
      a.supply = Math.max(0.15, a.supply - (nearFriend ? 0.005 : 0.02) * (1.2 - ps.infra));
    }
    if (a.supply < 0.4) { a.men -= Math.round(a.men * 0.0008); a.morale = Math.max(0.1, a.morale - 0.004); }
    else if (a.status !== 'battle') a.morale = Math.min(0.95, a.morale + 0.006);
    // Возвращение раненых
    if (a.wounded > 0) { const r = a.wounded / 90; a.wounded -= r; if (friendly) a.men += Math.round(r * 0.6); }
    let arr = byProv.get(a.prov);
    if (!arr) byProv.set(a.prov, (arr = []));
    arr.push(a);
  }
  // Бои и осады
  for (const [p, armies] of byProv) resolveProvince(s, p, armies);
  // Позиционные бои: войска, стоящие в соприкосновении через линию фронта, несут постоянные потери
  for (const [p, armies] of byProv) {
    for (const a of armies) {
      if (a.status === 'battle' || !s.armies[a.id]) continue;
      let contact = 0, enemy: CountryId | null = null;
      for (const n of prov(p).nb) {
        const there = byProv.get(n);
        if (!there) continue;
        for (const b of there) if (b.owner !== a.owner && s.armies[b.id] && atWar(s, a.owner, b.owner)) { contact += armyPower(b); enemy = b.owner; }
      }
      if (!contact || !enemy) continue;
      const ps = s.provinces[p];
      const cover = 1 - Math.min(0.5, ps.fort * 0.07 + (DEFENSE_BONUS[prov(p).t] ?? 0) * 0.3);
      const loss = WORLD.lethality * 0.03 * Math.min(contact, armyPower(a) * 3) * cover * (0.7 + rand(s) * 0.6);
      applyBattleLosses(s, p, [a], loss, enemy);
      a.morale = Math.min(0.95, a.morale + 0.003);
    }
  }
  for (const a of Object.values(s.armies)) if (a.men < 300) delete s.armies[a.id];
}

function resolveProvince(s: GameState, p: ProvinceId, armies: Army[]) {
  const ctrl = s.provinces[p].c;
  // Стороны: «защитники» — армии контролёра и не враждующие с ним; «нападающие» — враги контролёра
  const attackers = armies.filter((a) => ctrl && a.owner !== ctrl && atWar(s, a.owner, ctrl));
  if (!attackers.length) {
    for (const a of armies) if (a.status === 'battle') a.status = 'idle';
    return;
  }
  const defenders = armies.filter((a) => !attackers.includes(a) && attackers.some((x) => atWar(s, x.owner, a.owner)));
  if (defenders.length) battleDay(s, p, attackers, defenders);
  else siegeDay(s, p, attackers);
}

function sidePower(list: Army[]) { return list.reduce((x, a) => x + armyPower(a), 0); }

function battleDay(s: GameState, p: ProvinceId, att: Army[], def: Army[]) {
  for (const a of att) a.status = 'battle';
  for (const a of def) a.status = 'battle';
  const pt = prov(p);
  const ps = s.provinces[p];
  const defMult = 1 + (DEFENSE_BONUS[pt.t] ?? 0) + ps.fort * 0.12;
  const pa = sidePower(att), pd = sidePower(def) * defMult;
  const noiseA = 0.8 + rand(s) * 0.4, noiseD = 0.8 + rand(s) * 0.4;
  const lossAtt = WORLD.lethality * pd * noiseA;
  const lossDef = WORLD.lethality * pa * noiseD;
  applyBattleLosses(s, p, att, lossAtt, def[0].owner);
  applyBattleLosses(s, p, def, lossDef, att[0].owner);
  const ma = avgMorale(att), md = avgMorale(def);
  const attBreak = ma < 0.28 || pd > pa * 4;
  const defBreak = md < 0.28 || pa > pd * 4;
  if (attBreak || defBreak) {
    const loserAtt = attBreak && (!defBreak || ma < md);
    const losers = loserAtt ? att : def, winners = loserAtt ? def : att;
    endBattle(s, p, winners, losers);
  }
}

function avgMorale(list: Army[]) {
  const m = list.reduce((x, a) => x + a.men, 0) || 1;
  return list.reduce((x, a) => x + a.morale * a.men, 0) / m;
}

function applyBattleLosses(s: GameState, p: ProvinceId, list: Army[], loss: number, enemy: CountryId) {
  const total = list.reduce((x, a) => x + a.men, 0) || 1;
  for (const a of list) {
    const l = Math.min(a.men, Math.round((loss * a.men) / total));
    if (l <= 0) continue;
    a.men -= l;
    const killed = Math.round(l * 0.27), wounded = Math.round(l * 0.63), captured = l - killed - wounded;
    a.wounded += wounded;
    a.morale = Math.max(0.05, a.morale - (l / Math.max(1, a.men + l)) * 2.5 - 0.004);
    recordCasualties(s, a.owner, enemy, killed, wounded, captured);
    const c = s.countries[a.owner];
    if (c) applyLosses(s, c, p, killed);
  }
}

export function recordCasualties(s: GameState, owner: CountryId, enemy: CountryId, killed: number, wounded: number, captured: number) {
  const w = warBetween(s, owner, enemy);
  if (!w) return;
  const rec = (w.casualties[owner] ??= { killed: 0, wounded: 0, captured: 0 });
  rec.killed += killed; rec.wounded += wounded; rec.captured += captured;
  const c = s.countries[owner];
  if (c) c.flags.monthLosses = (c.flags.monthLosses ?? 0) + killed + wounded * 0.3;
}

function endBattle(s: GameState, p: ProvinceId, winners: Army[], losers: Army[]) {
  const name = provinceNames(2026)[p];
  const wOwner = winners[0].owner, lOwner = losers[0].owner;
  const war = warBetween(s, wOwner, lOwner);
  if (war) {
    war.battles++;
    const side = sideOf(war, wOwner);
    war.battleScore = clamp(war.battleScore + (side === 'att' ? 2 : -2), -30, 30);
  }
  for (const a of winners) { a.status = a.path.length ? 'moving' : 'idle'; a.morale = Math.min(0.95, a.morale + 0.1); }
  for (const a of losers) retreat(s, a);
  const big = winners.reduce((x, a) => x + a.men, 0) + losers.reduce((x, a) => x + a.men, 0) > 40000;
  const pl = s.player.country;
  if (big || wOwner === pl || lOwner === pl) {
    const wc = s.countries[wOwner]?.name ?? wOwner, lc = s.countries[lOwner]?.name ?? lOwner;
    news(s, 'military', `Сражение у ${name}`, `Войска страны ${wc} одержали верх над силами страны ${lc}. Проигравшая сторона отступает.`, {
      scope: wOwner === pl || lOwner === pl ? pl : wOwner, importance: wOwner === pl || lOwner === pl ? 2 : 1,
    });
  }
}

function retreat(s: GameState, a: Army) {
  const options = prov(a.prov).nb.filter((n) => {
    const c = s.provinces[n].c;
    return c === a.owner || (c !== null && !atWar(s, a.owner, c) && canEnter(s, a.owner, n));
  });
  if (!options.length) {
    // Окружение: армия сдаётся
    const enemy = s.provinces[a.prov].c;
    if (enemy) recordCasualties(s, a.owner, enemy, 0, 0, a.men);
    news(s, 'military', `${a.name} (${s.countries[a.owner]?.name}) окружена и сдалась`, `В плен попали ${fmtMen(a.men)} человек.`, { scope: a.owner, importance: isPlayer(s, a.owner) ? 3 : 1 });
    delete s.armies[a.id];
    return;
  }
  options.sort((x, y) => (s.provinces[y].c === a.owner ? 1 : 0) - (s.provinces[x].c === a.owner ? 1 : 0));
  a.prov = options[0];
  a.path = [];
  a.move = 0;
  a.status = 'retreat';
  a.morale = Math.max(0.15, a.morale);
}

function siegeDay(s: GameState, p: ProvinceId, att: Army[]) {
  const ps = s.provinces[p];
  const pt = prov(p);
  const power = sidePower(att);
  const garrison = Math.max(2000, Math.sqrt(ps.pop) * 15) * (1 + ps.fort * 0.4) * (1 + (DEFENSE_BONUS[pt.t] ?? 0));
  // Укрепления и население (ополчение, городские бои) затягивают осаду; превосходство сокращает её не более чем вдвое
  const days = clamp(6 + ps.fort * 22 + Math.log10(Math.max(1000, ps.pop)) * 2, 5, 150) * clamp(garrison / Math.max(1, power), 0.5, 3);
  for (const a of att) { a.status = 'siege'; a.siege = Math.min(1, a.siege + 1 / days); }
  const done = att.some((a) => a.siege >= 1);
  if (!done) return;
  const winner = att.sort((x, y) => y.men - x.men)[0].owner;
  const prevCtrl = ps.c;
  // Если провинция принадлежит союзнику победителя — освобождение возвращает её владельцу
  const owner = ps.o;
  const newCtrl = owner && owner !== winner && !atWar(s, winner, owner) ? owner : winner;
  setControl(s, p, newCtrl);
  ps.dmg = Math.min(0.8, ps.dmg + 0.12);
  ps.fort = Math.max(0, ps.fort - 1);
  for (const a of att) { a.siege = 0; a.status = 'idle'; }
  const name = provinceNames(2026)[p];
  const pl = s.player.country;
  const involves = prevCtrl === pl || winner === pl || owner === pl;
  const wc = s.countries[winner]?.name ?? winner;
  const liberated = newCtrl === owner;
  news(s, 'military', liberated ? `${name} освобождена` : `${name} занята войсками страны ${wc}`, liberated ? `Контроль над провинцией возвращён законному владельцу.` : `Провинция перешла под контроль страны ${wc}.`, {
    scope: involves ? pl : winner, importance: involves ? 2 : (s.countries[winner]?.eco.gdp ?? 0) > 500 ? 1 : 0,
  });
  if (involves && prevCtrl === pl) chronicle(s, `Потеряна провинция ${name}`, 'war', pl);
}

// ---------------------------------------------------------------------------
/** Ежемесячно: содержание, модернизация, резерв, усталость, флот. */
export function monthlyMilitary(s: GameState, c: Country) {
  const up = upkeepRequired(s, c);
  c.mil.upkeep = up;
  const funds = c.eco.budget.military * c.eco.gdp;
  const ratio = up > 0 ? funds / up : 2;
  const cap = militaryQualityCap(c);
  for (const a of armiesOf(s, c.id)) {
    if (ratio < 1) {
      a.equip = Math.max(0.15, a.equip - (1 - ratio) * 0.03);
      a.ready = Math.max(0.3, a.ready - (1 - ratio) * 0.05);
    } else {
      a.equip = Math.min(cap, a.equip + Math.min(0.03, (ratio - 1) * 0.01));
      if (a.status !== 'training') a.ready = Math.min(1, a.ready + 0.05);
    }
  }
  // Флот: избыток финансирования частично идёт на корабли; без денег флот ветшает
  if (ratio > 1.1) c.mil.navy += Math.min((funds - up) * 0.02, c.mil.navy * 0.02 + 0.05);
  else if (ratio < 0.8) c.mil.navy *= 0.995;
  c.mil.navy *= 1 + techSum(c, 'navy') * 0.001;
  c.mil.navyReady = clamp(c.mil.navyReady + (ratio >= 1 ? 0.05 : -0.05), 0.3, 1);
  // Призывной резерв
  const pool = manpowerPool(c);
  const inArms = menUnderArms(s, c.id);
  const free = Math.max(0, pool - inArms);
  c.mil.manpower = c.mil.manpower + (free - c.mil.manpower) * 0.08;
  // Военная усталость
  const wars = warsOf(s, c.id);
  if (wars.length) {
    const losses = c.flags.monthLosses ?? 0;
    const lossRate = losses / Math.max(1, c.demo.total * c.demo.c1);
    c.mil.exhaustion = clamp(c.mil.exhaustion + 0.004 + lossRate * 60, 0, 1);
  } else {
    c.mil.exhaustion = Math.max(0, c.mil.exhaustion - 0.03);
    c.mil.mobilization = Math.max(0, c.mil.mobilization - 0.02);
  }
  c.flags.monthLosses = 0;
  // Морские бои: флоты воюющих сторон истощают друг друга
  for (const e of enemiesOf(s, c.id)) {
    const ec = s.countries[e];
    if (!ec || ec.mil.navy <= 0 || c.mil.navy <= 0) continue;
    const ratioN = ec.mil.navy / (c.mil.navy + ec.mil.navy);
    c.mil.navy = Math.max(0, c.mil.navy - c.mil.navy * 0.01 * ratioN * 2);
  }
}

/** Оценка военной силы страны (для ИИ и сравнения в интерфейсе). */
export function militaryStrength(s: GameState, id: CountryId): number {
  let p = 0;
  for (const a of Object.values(s.armies)) if (a.owner === id) p += armyPower(a);
  const c = s.countries[id];
  return p + (c ? c.mil.navy * 400 : 0);
}

/** Мобилизация: расширяет призывной резерв ценой экономики и одобрения. */
export function setMobilization(c: Country, level: number) {
  c.mil.mobilization = clamp(level, 0, 1);
}

export function allySide(s: GameState, w: War, id: CountryId) {
  return sideOf(w, id);
}
export { defensiveAllies };
