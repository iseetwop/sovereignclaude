/**
 * Пакет эпохи 2026: построение стартового состояния «Мир 2026» из статической карты и справочников эпохи.
 * Все стартовые показатели — оценки (origin.certainty = 'estimate').
 */
import type { Army, Country, CountryId, GameState, Group, Mode, ProvinceState, Budget, Treaty, War } from '../../../core/types';
import { getWorld, provinceOfCity, prov } from '../../../core/map/world';
import { allGeo, geoByCode, type GeoDef } from './geo';
import { CITIES } from './cities';
import {
  START_YEAR, UNIT, REVENUE_SHARE, DEFICIT, DEBT, MILSPEND, INFLATION, GROWTH, MODERN_DEMOGRAPHY, OTHER_REVENUE, OPENNESS,
  RESERVES, UNEMPLOYMENT, LEGISLATURES, ELECTIONS_2026, COLORS, RULER_TITLE, NUCLEAR, WORLD,
} from './params';
import {
  ORGS_2026, ALLIANCES_2026, RIVALS_2026, SANCTIONS_2026, WEST, NO_EMBASSY_2026, CLAIMS_2026, OCCUPIED_2026, UKRAINE_AID_2026,
} from './world2026';
import { GROUP_IDS, type GroupId } from './groups';
import { POLICIES } from './laws';
import { TECHS, KNOWN_2026 } from './tech';
import { toJDN } from '../../../core/calendar';
import { seedRng, hashStr, noise } from '../../../core/rng';
import { ENGINE_VERSION, SAVE_VERSION, clamp, nextId, relMut, ownedProvs, provIndex } from '../../../core/state';
import { initPolitics, computeGroupShares, computeInfluence, buildLegislature } from '../../../core/systems/politics';
import { initEconomy, provinceOutput } from '../../../core/systems/economy';
import { militaryQualityCap, soldierCost, upkeepRequired } from '../../../core/systems/military';
import { initModules } from '../../../core/modules';
import { createFaction } from '../../../core/systems/events';

import type { NewGameOptions } from '../../../core/scenario';

const START_DAY = toJDN(START_YEAR, 1, 1, 'gregorian');

/** Список государств, доступных для выбора: суверенные гео-единицы, имеющие провинции. */
export function playableCountries(): GeoDef[] {
  const has = new Set(getWorld().provinces.map((p) => p.g));
  return allGeo().filter((g) => !g.owner && g.code !== '-' && has.has(g.code));
}

function initialLaws(g: GeoDef, gdppc: number): Record<string, string> {
  const code = g.code, reg = g.regime, gov = g.gov;
  const inList = (l: string[]) => l.includes(code);
  const europe = ['weur', 'neur', 'seur', 'ceur'].includes(g.region);
  const americas = ['nam', 'mesoam', 'carib', 'andes', 'soam'].includes(g.region);
  const law: Record<string, string> = {};
  const constMap: Record<string, string> = {
    pres: 'pres', parl: 'parl', constmon: 'constmon', absmon: 'absmon', onepart: 'onepart', junta: 'junta', theocracy: 'theocracy',
    oligarchic: 'pres', tribal: 'absmon', provisional: 'pres', feudal: 'absmon', imperial: 'absmon',
  };
  law.constitution = constMap[gov] ?? 'pres';
  law.elections = reg === 'dem' ? 'free' : reg === 'hyb' ? 'managed' : ['onepart', 'absmon', 'theocracy', 'junta', 'tribal'].includes(gov) && !inList(['PRK', 'IRN']) ? 'none' : 'managed';
  law.press = reg === 'dem' ? 'free' : reg === 'hyb' ? 'restricted' : 'state';
  law.courts = reg === 'dem' ? 'independent' : 'dependent';
  law.police = reg === 'aut' ? 'repressive' : inList(['NOR', 'SWE', 'FIN', 'DNK', 'ISL', 'NZL', 'NLD', 'CHE']) ? 'limited' : 'standard';
  law.conscription = inList(['ISR', 'KOR', 'PRK', 'UKR', 'FIN', 'EST', 'CHE', 'TWN', 'SGP', 'TUR', 'IRN', 'EGY', 'GRC', 'CYP', 'AUT', 'ERI', 'SYR', 'ARM', 'AZE', 'CUB'])
    ? 'universal'
    : inList(['RUS', 'CHN', 'NOR', 'SWE', 'DNK', 'LTU', 'LVA', 'BLR', 'VNM', 'THA', 'DZA', 'MAR', 'BRA', 'MEX', 'COL', 'KAZ', 'UZB', 'MNG', 'IRQ', 'MMR', 'LAO', 'KHM', 'SDN', 'TKM', 'TJK', 'KGZ', 'GEO', 'MDA', 'BOL', 'PRY', 'VEN', 'ECU', 'PER', 'TUN', 'JOR', 'KWT', 'QAT', 'ARE', 'SAU'])
      ? 'selective' : 'volunteer';
  law.pension = inList(['JPN', 'DEU', 'ITA', 'USA', 'GBR', 'DNK', 'NLD', 'ESP', 'PRT', 'GRC', 'ISL', 'NOR', 'AUS', 'IRL', 'ISR', 'CAN', 'SWE', 'FIN', 'BEL']) ? 'late' : gdppc < 6000 || inList(['CHN', 'TUR', 'SAU', 'UKR']) ? 'early' : 'standard';
  law.labor = inList(['USA', 'GBR', 'SGP', 'HKG', 'NZL', 'CHE', 'ARE', 'QAT', 'SAU', 'IRL', 'DNK', 'AUS', 'CAN', 'CHN', 'VNM']) ? 'flexible' : inList(['FRA', 'ITA', 'ESP', 'PRT', 'GRC', 'ARG', 'BRA', 'BEL', 'ZAF', 'IND', 'MEX']) ? 'protective' : 'standard';
  law.healthcare = (europe && reg === 'dem') || inList(['CAN', 'JPN', 'KOR', 'AUS', 'NZL', 'GBR', 'CUB', 'TWN', 'ISR', 'THA', 'BRA', 'CRI', 'URY'])
    ? 'universal' : gdppc < 4000 || inList(['USA']) ? (inList(['USA']) ? 'mixed' : 'private') : 'mixed';
  law.education = inList(['DEU', 'FIN', 'NOR', 'SWE', 'DNK', 'AUT', 'CZE', 'POL', 'ARG', 'CUB', 'ISL', 'SVN', 'GRC', 'URY', 'EST', 'SVK', 'MEX', 'BRA', 'TUR', 'IRN', 'SAU', 'KWT', 'QAT', 'ARE'])
    ? 'free' : inList(['USA', 'GBR', 'JPN', 'KOR', 'CHL', 'AUS', 'SGP', 'TWN', 'NZL', 'IND', 'PHL', 'COL', 'PER']) || gdppc < 2500 ? 'paid' : 'public';
  const muslimAut = ['sunni', 'shia'].includes(g.religion) && reg === 'aut';
  law.religion = gov === 'theocracy' || inList(['SAU', 'PAK', 'AFG', 'MDV', 'MRT', 'YEM', 'QAT', 'KWT', 'OMN', 'BRN', 'ARE', 'BHR', 'MYS', 'EGY', 'IRN', 'LBY'])
    ? 'state' : inList(['FRA', 'TUR', 'CHN', 'VNM', 'CUB', 'PRK', 'USA', 'MEX', 'IND', 'URY', 'LAO', 'KAZ', 'UZB', 'TJK', 'AZE', 'JPN', 'KOR', 'CZE', 'EST', 'BEL', 'NLD', 'CAN', 'AUS', 'SVN', 'PRT', 'ESP']) ? 'secular' : muslimAut ? 'state' : 'tolerant';
  law.migration = inList(['ARE', 'QAT', 'KWT', 'SGP', 'CAN', 'AUS', 'BHR', 'OMN', 'NZL', 'CHE', 'LUX', 'IRL']) ? 'open'
    : inList(['JPN', 'KOR', 'CHN', 'PRK', 'TKM', 'ERI', 'MMR', 'HUN', 'POL']) ? 'closed' : 'controlled';
  law.trade = inList(['SGP', 'NZL', 'CHL', 'CHE', 'HKG', 'ARE', 'ARG', 'GEO', 'PER', 'ISL', 'NOR', 'AUS', 'CAN', 'MYS', 'VNM', 'KOR', 'JPN', 'MEX'])
    ? 'free' : inList(['USA', 'IND', 'BRA', 'RUS', 'IRN', 'PRK', 'CUB', 'VEN', 'NGA', 'ETH', 'EGY', 'DZA', 'BLR', 'TKM', 'UZB', 'PAK', 'BGD']) ? 'protectionist' : 'moderate';
  law.capital = inList(['CHN', 'RUS', 'IRN', 'VEN', 'PRK', 'CUB', 'BLR', 'TKM', 'ETH', 'ERI', 'NGA', 'MMR', 'LBN', 'EGY', 'UZB', 'SYR', 'LBY']) ? 'controls'
    : reg === 'dem' && gdppc > 20000 ? 'open' : 'partial';
  law.cbank = (reg !== 'aut' || inList(['RUS', 'KAZ', 'SAU', 'ARE', 'QAT', 'SGP', 'EGY', 'AZE', 'UZB'])) && !inList(['TUR', 'ARG', 'VEN']) ? 'independent' : 'government';
  law.property = inList(['PRK', 'CUB', 'VEN', 'LAO', 'TKM', 'ERI']) ? 'state'
    : reg === 'dem' && gdppc > 15000 && !inList(['FRA', 'NOR']) ? 'market' : 'mixed';
  law.corruption = inList(['NZL', 'DNK', 'FIN', 'SGP', 'SWE', 'NOR', 'CHE', 'NLD', 'LUX', 'DEU', 'IRL', 'EST', 'ISL', 'AUS', 'CAN', 'BEL', 'URY', 'JPN', 'GBR', 'TWN', 'KOR', 'CHN'])
    ? 'strict' : (reg === 'aut' && gdppc < 15000) || gdppc < 2500 ? 'lax' : 'standard';
  law.environment = europe && reg === 'dem' ? 'strict' : gdppc < 4000 || OTHER_REVENUE[code]?.oil > 0.5 ? 'lax' : 'moderate';
  law.minorities = inList(['CHN', 'IRN', 'TUR', 'SYR', 'MMR', 'LAO', 'VNM', 'PRK', 'TKM', 'AZE', 'SAU']) ? 'assimilation'
    : inList(['ESP', 'CHE', 'BEL', 'CAN', 'GBR', 'IND', 'ITA', 'FIN', 'DNK', 'BIH', 'IRQ', 'ETH', 'RUS']) ? 'autonomy' : 'equal';
  const retain = ['USA', 'CHN', 'IRN', 'SAU', 'JPN', 'IND', 'PAK', 'EGY', 'IRQ', 'SGP', 'PRK', 'VNM', 'BLR', 'BGD', 'IDN', 'MYS', 'THA', 'TWN', 'KOR', 'CUB', 'AFG', 'SOM', 'SDN', 'YEM', 'SYR', 'ARE', 'KWT', 'QAT', 'OMN', 'BHR', 'JOR', 'LBY', 'NGA', 'ETH', 'UGA', 'SSD', 'BWA', 'ZWE', 'GUY', 'LKA', 'LAO', 'MMR', 'ERI', 'MRT'];
  law.death_penalty = inList(retain) ? 'retained' : europe || americas ? 'abolished' : reg === 'aut' ? 'retained' : 'abolished';
  law.amnesty_policy = reg === 'dem' ? 'none' : inList(['PRK', 'ERI', 'TKM', 'BLR', 'IRN', 'CHN', 'RUS', 'NIC', 'MMR', 'AFG', 'SAU', 'EGY', 'VEN', 'CUB', 'AZE', 'TJK']) ? (inList(['PRK', 'ERI', 'TKM', 'BLR', 'MMR', 'AFG']) ? 'mass' : 'selective') : reg === 'hyb' ? 'none' : 'selective';
  return law;
}

/** Палитра для раскраски государств без фиксированного цвета: приглушённые, различимые тона. */
const PALETTE = [
  '#8fb08a', '#c9a26b', '#a7889f', '#7fa4b8', '#c2836b', '#9aa86a', '#b5a07a', '#7f9fa0', '#b07f7f', '#93a1c2', '#c7b26a', '#8aa58f',
  '#b68fae', '#a3b58c', '#c79a8a', '#7e93ad', '#ab9b6b', '#91b0a6', '#c0a0b8', '#a38a6e', '#88a9c9', '#b8b083', '#9f7f95', '#7da07a',
];

function assignColors(codes: string[], adjacency: Map<string, Set<string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of codes) if (COLORS[c]) out[c] = COLORS[c];
  const order = codes.filter((c) => !out[c]).sort((a, b) => (adjacency.get(b)?.size ?? 0) - (adjacency.get(a)?.size ?? 0) || a.localeCompare(b));
  for (const c of order) {
    const used = new Set([...(adjacency.get(c) ?? [])].map((n) => out[n]).filter(Boolean));
    const start = hashStr(c) % PALETTE.length;
    let chosen = PALETTE[start];
    for (let k = 0; k < PALETTE.length; k++) {
      const col = PALETTE[(start + k) % PALETTE.length];
      if (!used.has(col)) { chosen = col; break; }
    }
    out[c] = chosen;
  }
  return out;
}

function emptyBudget(): Budget {
  return { admin: 0, military: 0, infra: 0, education: 0, health: 0, social: 0, research: 0, court: 0 };
}

export function buildStart(opts: NewGameOptions): GameState {
  const world = getWorld();
  const seed = (opts.seed ?? (Date.now() & 0x7fffffff)) >>> 0;
  const s: GameState = {
    format: 'SOVEREIGN',
    v: SAVE_VERSION,
    meta: { engine: ENGINE_VERSION, map: world.version, scenario: 'world2026', seed, created: new Date().toISOString(), unit: UNIT, era: { id: 'modern2026', version: '1' } },
    settings: { pauseOnImportant: false, pauseOnDecisions: true },
    campaign: { id: `c${seed.toString(36)}`, branch: 'main', rev: 0, mode: opts.mode, origin: { scenario: 'world2026', startDay: START_DAY, note: 'Мир на 1 января 2026 г.' } },
    clock: { day: START_DAY, calendar: 'gregorian', step: { n: 1, unit: 'month' }, auto: true, anchor: 1, advance: null },
    rng: seedRng(seed),
    world: { oil: 1, cycle: 0, inflation: 0.025 },
    player: { country: opts.country, role: 'state', delegation: { autoBudget: false, autoBorrow: true, autoDecisions: false, autoDiplomacy: false } },
    countries: {},
    provinces: [],
    armies: {},
    wars: [],
    treaties: [],
    organizations: [],
    relations: {},
    messages: [],
    projects: [],
    orders: [],
    turns: [],
    pending: [],
    news: [],
    history: [],
    events: {},
    modules: {},
    stats: {},
    seq: 0,
    mapRev: 1,
  };

  // ---------- Провинции ----------
  const geoPop = new Map<string, number>();
  const geoWeighted = new Map<string, number>();
  const weights: number[] = [];
  for (const p of world.provinces) {
    const cityPop = p.cities.reduce((a, ci) => a + CITIES[ci][4] * 1000, 0);
    const w = 1 + 0.9 * Math.min(1, cityPop / Math.max(1, p.pop));
    weights.push(w);
    geoPop.set(p.g, (geoPop.get(p.g) ?? 0) + p.pop);
    geoWeighted.set(p.g, (geoWeighted.get(p.g) ?? 0) + p.pop * w);
  }
  for (const p of world.provinces) {
    const g = geoByCode(p.g)!;
    const owner = g.owner || g.code;
    const totalPop = geoPop.get(p.g) || 1;
    const gdppc = (g.gdp * 1e9) / totalPop;
    const pc = ((g.gdp * 1e9) / (geoWeighted.get(p.g) || 1)) * weights[p.id];
    const ps: ProvinceState = {
      o: owner, c: owner, pop: p.pop, pc,
      infra: clamp(0.25 + 0.22 * Math.log10(Math.max(300, gdppc) / 1000), 0.1, 1),
      fort: 0, dmg: 0, unrest: 0, integ: g.owner ? 0.8 : 1, colony: !!g.owner,
      culture: g.culture, religion: g.religion, b: {},
    };
    s.provinces.push(ps);
  }
  // Оккупация на 1 января 2026 г.
  for (const occ of OCCUPIED_2026) {
    for (const p of world.provinces) if (p.g === occ.owner && occ.test(p.lat, p.lon)) s.provinces[p.id].c = occ.controller;
  }

  // ---------- Государства ----------
  const codes = playableCountries().map((g) => g.code);
  const adjacency = new Map<string, Set<string>>();
  for (const p of world.provinces) {
    const a = s.provinces[p.id].o!;
    for (const n of p.nb) {
      const b = s.provinces[n].o!;
      if (a !== b) {
        if (!adjacency.has(a)) adjacency.set(a, new Set());
        adjacency.get(a)!.add(b);
      }
    }
  }
  const colors = assignColors(codes, adjacency);
  for (const code of codes) {
    const g = geoByCode(code)!;
    s.countries[code] = makeCountry(s, g, colors[code]);
  }
  provIndex(s);

  // Столицы
  for (const c of Object.values(s.countries)) {
    const g = geoByCode(c.id)!;
    let cap = g.capital ? provinceOfCity(g.capital) : null;
    const owned = ownedProvs(s, c.id);
    if (cap === null || s.provinces[cap].o !== c.id) {
      cap = owned.slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)[0] ?? 0;
    }
    c.capital = cap;
  }

  // ---------- Организации, договоры, санкции ----------
  for (const o of ORGS_2026) {
    const members = o.members.filter((m) => s.countries[m]);
    s.organizations.push({ id: o.id, name: o.short, kind: o.kind, members, defense: o.defense });
    for (const m of members) s.countries[m].organizations.push(o.id);
  }
  const treaty = (type: Treaty['type'], parties: string[], terms: Record<string, any> = {}) => {
    if (!parties.every((p) => s.countries[p])) return;
    s.treaties.push({ id: nextId(s, 't'), type, parties, signed: START_DAY - 365, inForce: START_DAY - 365, until: null, status: 'in_force', terms });
  };
  for (const [a, b] of ALLIANCES_2026) treaty('alliance', [a, b]);
  for (const [who, target] of SANCTIONS_2026) {
    const list = who === 'WEST' ? WEST : [who];
    for (const w of list) if (w !== target) treaty('sanction', [w, target]);
  }
  for (const [donor, amount] of UKRAINE_AID_2026) treaty('subsidy', [donor, 'UKR'], { amount, purpose: 'Помощь Украине' });
  for (const [a, b] of NO_EMBASSY_2026) {
    if (!s.countries[a] || !s.countries[b]) continue;
    relMut(s, a, b).embassy = false;
    relMut(s, b, a).embassy = false;
  }
  for (const [a, b] of RIVALS_2026) {
    if (!s.countries[a] || !s.countries[b]) continue;
    s.countries[a].ai.rivals.push(b);
    s.countries[b].ai.rivals.push(a);
  }
  for (const cl of CLAIMS_2026) {
    const c = s.countries[cl.by];
    if (!c) continue;
    for (const p of world.provinces) if (p.g === cl.geo && (!cl.test || cl.test(p.lat, p.lon))) {
      if (s.provinces[p.id].o !== cl.by || s.provinces[p.id].c !== cl.by) c.ai.claims.push(p.id);
    }
  }

  // ---------- Торговые партнёры (гравитационная модель) ----------
  computeTradePartners(s);

  // ---------- Экономика, армии ----------
  for (const c of Object.values(s.countries)) initEconomy(s, c);
  for (const c of Object.values(s.countries)) createInitialArmies(s, c);
  for (const c of Object.values(s.countries)) c.mil.upkeep = upkeepRequired(s, c);

  // ---------- Война России и Украины ----------
  if (s.countries.RUS && s.countries.UKR) {
    const war: War = {
      id: nextId(s, 'w'), name: 'Российско-украинская война',
      attackers: { leader: 'RUS', members: ['RUS'], goals: ['Присоединение заявленных областей'] },
      defenders: { leader: 'UKR', members: ['UKR'], goals: ['Восстановление территориальной целостности'] },
      start: toJDN(2022, 2, 24, 'gregorian'), score: 12, battleScore: 4, casualties: { RUS: { killed: 0, wounded: 0, captured: 0 }, UKR: { killed: 0, wounded: 0, captured: 0 } },
      battles: 0, status: 'active', targets: [...s.countries.RUS.ai.claims],
    };
    s.wars.push(war);
    s.countries.RUS.mil.exhaustion = 0.35;
    s.countries.UKR.mil.exhaustion = 0.45;
    s.countries.UKR.mil.mobilization = 0.6;
    s.countries.RUS.mil.mobilization = 0.25;
    s.countries.RUS.ai.target = 'UKR';
    s.countries.RUS.ai.lastWar = war.start;
    s.countries.UKR.ai.lastWar = war.start;
  }

  // Укреплённая линия фронта
  if (s.countries.RUS && s.countries.UKR) {
    for (const p of getWorld().provinces) {
      const c = s.provinces[p.id].c;
      if ((c === 'RUS' || c === 'UKR') && p.nb.some((n) => { const o = s.provinces[n].c; return (o === 'RUS' || o === 'UKR') && o !== c; })) s.provinces[p.id].fort = 3;
    }
  }

  // Политика — после экономики (одобрение зависит от бюджета)
  for (const c of Object.values(s.countries)) initPolitics(s, c);
  // Гражданская война в Судане: Силы быстрого реагирования контролируют Дарфур и часть Кордофана
  if (s.countries.SDN) {
    const rsf = getWorld().provinces.filter((p) => p.g === 'SDN' && p.lon < 28.5 && p.lat < 17).map((p) => p.id);
    const f = createFaction(s, s.countries.SDN, rsf, 'rebels', 'Силы быстрого реагирования', { menShare: 0.0045, silent: true });
    if (f) {
      f.origin = { certainty: 'estimate', note: 'Вооружённое формирование, ведущее войну с правительством Судана с апреля 2023 г.' };
      const w = s.wars[s.wars.length - 1];
      w.start = toJDN(2023, 4, 15, 'gregorian');
      w.name = 'Гражданская война в Судане';
      s.news = [];
      s.history = [];
    }
  }
  // Политики дополнений существуют только при подключённом модуле
  for (const c of Object.values(s.countries)) for (const p of POLICIES) if (p.module && !opts.modules.includes(p.module)) { delete c.laws[p.id]; delete c.lawImpl[p.id]; }
  initModules(s, opts.modules);
  return s;
}

function makeCountry(s: GameState, g: GeoDef, color: string): Country {
  const code = g.code;
  const owned = s.provinces.map((p, i) => (p.o === code ? i : -1)).filter((i) => i >= 0);
  const pop = owned.reduce((a, i) => a + s.provinces[i].pop, 0);
  const gdppc = (g.gdp * 1e9) / Math.max(1, g.pop * 1e6);
  const d = MODERN_DEMOGRAPHY[g.region] ?? MODERN_DEMOGRAPHY.weur;
  const income = clamp(Math.log10(Math.max(500, gdppc) / 1500) / 1.5, 0, 1);
  const urban = clamp(d.urban + (income - 0.5) * 0.1, 0.12, 0.99);
  const literacy = clamp(d.literacy + (income - 0.5) * 0.06, 0.3, 0.995);
  const health = clamp(0.45 + 0.45 * income, 0.3, 0.95);
  const c1 = 1 - d.c0 - d.c2;
  const tech: Record<string, number> = {};
  for (const t of TECHS) if (t.knownAt !== undefined && gdppc >= t.knownAt) tech[t.id] = 1;
  for (const t of KNOWN_2026[code] ?? []) tech[t] = 1;
  if (NUCLEAR.includes(code)) tech.nuclear_weapons = 1;
  const law = initialLaws(g, gdppc);
  const lawImpl: Record<string, number> = {};
  for (const p of POLICIES) lawImpl[p.id] = 1;
  const ph = (hashStr(code) % 28) + 1;
  const elect = ELECTIONS_2026[code];
  const electionDay = law.elections === 'none' ? null
    : elect ? toJDN(elect[0], elect[1], elect[2], 'gregorian')
      : START_DAY + Math.floor(noise(code + 'el') * 4 * 365) + 30;
  const aggression = clamp((g.regime === 'aut' ? 0.45 : g.regime === 'hyb' ? 0.3 : 0.12) + (noise(code + 'ag') - 0.5) * 0.2, 0.02, 0.9);
  const country: Country = {
    id: code, name: g.name, color, capital: owned[0] ?? 0, exists: true, gov: g.gov, regime: g.regime,
    ruler: { name: '', title: RULER_TITLE[law.constitution] ?? 'Глава государства', born: null, since: START_DAY - 365, skill: 0.4 + noise(code + 'sk') * 0.4, heir: null },
    culture: g.culture, religion: g.religion, currency: { name: 'доллар США (расчётная единица)', perUnit: 1 },
    eco: {
      gdp: g.gdp, revenue: 0, expense: 0, treasury: 0, reserved: 0, debt: 0, loans: [], defaults: 0, arrears: 0,
      inflation: INFLATION[code] ?? (gdppc < 3000 ? 0.06 : 0.03), priceIndex: 1, printing: 0, printed12: 0,
      tax: { direct: 0, indirect: 0, tariff: 0 }, budget: emptyBudget(), openness: OPENNESS[code] ?? clamp(0.6 - 0.07 * Math.log10(Math.max(1, g.gdp)), 0.15, 1.2),
      tradeGain: 0, growth: GROWTH[code] ?? 0, ledger: [], collection: 0.9, avgRate: 0.04, marketRate: 0.04, potential: 0, other: 0,
      reserves: RESERVES[code] ?? g.gdp * (gdppc > 10000 ? 0.15 : 0.1), unemployment: UNEMPLOYMENT[code] ?? 0.06,
      acc: { rev: {}, exp: {}, fin: 0, principal: 0 }, monthStart: 0,
    },
    demo: { total: pop, c0: d.c0, c1, c2: d.c2, birth: d.birth, death: 0, growth: 0, urban, literacy, health, food: 1 },
    groups: [], laws: law, lawImpl,
    mil: { manpower: 0, navy: 0, navyReady: 1, mobilization: 0, exhaustion: 0, upkeep: 0 },
    tech: { known: tech, programs: [] },
    stability: 60, legitimacy: 60, adminCap: 100, adminLoad: 0,
    ai: { aggression, caution: clamp(0.5 + (noise(code + 'ca') - 0.5) * 0.4, 0.1, 0.95), trade: clamp(0.5 + (noise(code + 'tr') - 0.5) * 0.5, 0.1, 1), rivals: [], claims: [], lastWar: -1e6, phase: ph, depth: 2, plan: null, target: null },
    nextElection: electionDay, legislature: null, organizations: [], flags: {},
    nuclear: NUCLEAR.includes(code), reputation: 60, trade: {},
    expect: { budget: emptyBudget(), tax: { direct: 0, indirect: 0, tariff: 0 } },
    recognized: !['PSE', 'XKX', 'TWN', 'SOL'].includes(code) || code === 'XKX',
    origin: { certainty: 'estimate', note: 'Стартовые показатели — оценка на 1 января 2026 г. по открытым данным, округлены.' },
  };
  if (code === 'RUS') country.flags.frozenReserves = 300;
  if (code === 'TWN' || code === 'PSE') country.recognized = false;
  // Группы
  country.groups = GROUP_IDS.map((id): Group => ({ id, share: 0, influence: 0, approval: 50, radical: 0.2 }));
  computeGroupShares(country, g.mil);
  computeInfluence(country);
  const leg = LEGISLATURES[code];
  country.legislature = buildLegislature(country, leg?.[0], leg?.[1]);
  return country;
}

/** Доли торговли с партнёрами: ВВП партнёра / расстояние, с бонусом соседства и общего рынка. */
export function computeTradePartners(s: GameState) {
  const list = Object.values(s.countries).filter((c) => c.exists);
  const cap = new Map<string, { lat: number; lon: number }>();
  for (const c of list) { const p = prov(c.capital ?? ownedProvs(s, c.id)[0] ?? 0); cap.set(c.id, { lat: p.lat, lon: p.lon }); }
  for (const a of list) {
    const pa = cap.get(a.id)!;
    const scores: [string, number][] = [];
    for (const b of list) {
      if (b.id === a.id) continue;
      const pb = cap.get(b.id)!;
      const dLat = (pa.lat - pb.lat) * 111, dLon = (pa.lon - pb.lon) * 111 * Math.cos(((pa.lat + pb.lat) / 2) * Math.PI / 180);
      const dist = Math.max(300, Math.sqrt(dLat * dLat + dLon * dLon));
      let sc = b.eco.gdp / Math.pow(dist, 0.9);
      if (s.organizations.some((o) => o.kind === 'economic' && o.members.includes(a.id) && o.members.includes(b.id))) sc *= 2;
      scores.push([b.id, sc]);
    }
    scores.sort((x, y) => y[1] - x[1]);
    const top = scores.slice(0, 14);
    const tot = top.reduce((x, [, v]) => x + v, 0) || 1;
    a.trade = Object.fromEntries(top.map(([k, v]) => [k, Math.round((v / tot) * 1000) / 1000]));
  }
}

/** Стартовые армии: сухопутные силы делятся на группировки у столицы, у границ с соперниками и на фронте. */
function createInitialArmies(s: GameState, c: Country) {
  const g = geoByCode(c.id)!;
  const landMen = Math.round(g.mil * 1000 * 0.6);
  const owned = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id);
  const gdppc = (c.eco.gdp * 1e9) / Math.max(1, c.demo.total);
  const qCap = militaryQualityCap(c);
  const funding = (c.eco.budget.military * c.eco.gdp) / Math.max(1e-6, soldierCost(c) * g.mil * 1000);
  const equip = qCap * clamp(0.55 + funding * 0.15, 0.6, 1);
  c.mil.navy = Math.round(c.eco.budget.military * c.eco.gdp * (c.id === 'USA' ? 0.35 : 0.25) * (0.5 + qCap / 2) * 10) / 10;
  if (landMen < 800 || owned.length === 0) return;
  const front: number[] = [];
  const isRusUkr = c.id === 'RUS' || c.id === 'UKR';
  if (isRusUkr) {
    const enemy = c.id === 'RUS' ? 'UKR' : 'RUS';
    for (const p of getWorld().provinces) {
      const ps = s.provinces[p.id];
      if (ps.c !== c.id) continue;
      if (p.nb.some((n) => s.provinces[n].c === enemy)) front.push(p.id);
    }
  }
  const border: number[] = [];
  for (const r of c.ai.rivals) {
    for (const p of owned) if (prov(p).nb.some((n) => s.provinces[n].o === r)) border.push(p);
  }
  const slots: number[] = [c.capital];
  const nArmies = isRusUkr ? Math.min(front.length + 1, 9) : clamp(Math.ceil(landMen / 90000), 1, 5);
  const pool = isRusUkr ? front : [...new Set(border)];
  const sortedPool = pool.slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop);
  for (const p of sortedPool) { if (slots.length >= nArmies) break; if (!slots.includes(p)) slots.push(p); }
  const big = owned.slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop);
  for (const p of big) { if (slots.length >= nArmies) break; if (!slots.includes(p)) slots.push(p); }
  // Фронтовым группировкам — бо́льшая доля
  const w = slots.map((p, i) => (i === 0 ? (isRusUkr ? 0.6 : 1.4) : isRusUkr ? 1.3 : 1));
  const wt = w.reduce((a, b) => a + b, 0);
  slots.forEach((p, i) => {
    const men = Math.round((landMen * w[i]) / wt);
    if (men < 300) return;
    const id = nextId(s, 'a');
    const army: Army = {
      id, owner: c.id, name: armyName(s, c.id, i), prov: p, path: [], move: 0, men, ready: 1, morale: 0.85, supply: 1,
      equip, training: c.id === 'UKR' || c.id === 'RUS' ? 0.8 : 0.7 + qCap * 0.2, wounded: 0, siege: 0, status: 'idle',
      commander: { name: '', skill: 0.4 + noise(id + c.id) * 0.4 }, stance: 'hold',
    };
    s.armies[id] = army;
  });
  c.mil.manpower = Math.round(c.demo.total * c.demo.c1 * 0.04);
}

export function armyName(s: GameState, owner: CountryId, idx: number): string {
  const n = Object.values(s.armies).filter((a) => a.owner === owner).length + 1;
  const ord = n === 1 ? '1-я' : `${n}-я`;
  return idx === 0 ? `${ord} армия (столичная)` : `${ord} армия`;
}

/** Сводная оценка провинции для интерфейса: выпуск, население. */
export function provinceGdp(s: GameState, id: number) {
  return provinceOutput(s, id);
}
