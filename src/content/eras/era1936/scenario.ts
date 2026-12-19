/**
 * Пакет эпохи 1936: построение стартового состояния «Мир на 1 января 1936 г.» из статической карты
 * провинций и справочников эпохи. Показатели — оценки (origin.certainty = 'estimate'); должности
 * и имена руководителей — факт (AGENTS.md, правило 8).
 *
 * Причинность (§2 оригинала): события после 1 января 1936 г. здесь не запускаются. Из прошлого в
 * кампанию переходят только уже идущие процессы: война Италии с Эфиопией, гражданская война в Китае,
 * перемирие в Чако, санкции Лиги Наций, назначенные по сроку выборы и действующие договоры.
 */
import type { Army, Country, GameState, Group, ProvinceState, Treaty, War, ResearchProgram } from '../../../core/types';
import { getWorld, provinceOfCity, prov } from '../../../core/map/world';
import { CITIES } from '../../cities';
import {
  allStates, stateByCode, assignProvince, unitPop2026, UNIT_POP_1936, COLONY_PC_REGION, COLONY_PC_UNIT, GK_TO_REAL, LEADERS,
  type StateDef,
} from './states';
import {
  START_YEAR, UNIT, INFLATION, GROWTH, MODERN_DEMOGRAPHY, OPENNESS, RESERVES, UNEMPLOYMENT, LEGISLATURES,
  ELECTIONS_1936, COLORS, RULER_TITLE, NAVY_1936,
} from './params';
import {
  ORGS_1936, ALLIANCES_1936, NAP_1936, GUARANTEES_1936, CEASEFIRES_1936, SANCTIONS_1936, RIVALS_1936,
  OVERLORDS_1936, UNRECOGNIZED_1936, CLAIMS_1936,
  STORY_FLAGS_1936,
} from './world';
import { GROUP_IDS } from './groups';
import { POLICIES } from './laws';
import { TECHS, KNOWN_1936, PROGRAMS_1936 } from './tech';
import { initialLaws } from './initial-laws';
import { toJDN } from '../../../core/calendar';
import { seedRng, noise } from '../../../core/rng';
import { ENGINE_VERSION, SAVE_VERSION, clamp, nextId, relMut, ownedProvs, homeProvs, provIndex } from '../../../core/state';
import { initPolitics, computeGroupShares, computeInfluence, buildLegislature } from '../../../core/systems/politics';
import { initEconomy } from '../../../core/systems/economy';
import { militaryQualityCap, soldierCost, upkeepRequired } from '../../../core/systems/military';
import { initModules } from '../../../core/modules';
import { emptyStories } from '../../../core/systems/stories';
import { createFaction } from '../../../core/systems/events';
import { assignColors, emptyBudget, computeTradePartners, armyName } from '../common';
import { geoByCode as unitDef } from '../modern2026/geo';
import type { NewGameOptions } from '../../../core/scenario';

const START_DAY = toJDN(START_YEAR, 1, 1, 'gregorian');
const day = (d: [number, number, number]) => toJDN(d[0], d[1], d[2], 'gregorian');

/** Стороны, которые не выбираются игроком: советский район КПК — повстанческое движение внутри Китая. */
const NOT_PLAYABLE = new Set(['CCP']);

/** Государства, доступные игроку: независимые государства и группировки 1936 г., имеющие провинции. */
export function playable1936(): StateDef[] {
  const owners = new Set<string>();
  for (const p of getWorld().provinces) { const a = assignProvince(p.g, p.lat, p.lon); if (a && !a.colony) owners.add(a.owner); }
  return allStates().filter((st) => owners.has(st.code) && !NOT_PLAYABLE.has(st.code));
}

/** Национальные валюты и курс к доллару США в начале 1936 г. (единиц за доллар). */
const CURRENCY: Record<string, [string, number]> = {
  USA: ['доллар', 1], GBR: ['фунт стерлингов', 0.201], DEU: ['рейхсмарка', 2.49], FRA: ['франк', 15.2], ITA: ['лира', 12.6],
  SOV: ['рубль', 5.06], JPN: ['иена', 3.5], CHN: ['юань (фаби)', 3.3], POL: ['злотый', 5.3], ESP: ['песета', 7.3],
  CSK: ['крона', 24], ROU: ['лей', 140], YUG: ['динар', 44], HUN: ['пенгё', 3.4], AUT: ['шиллинг', 5.3], CHE: ['франк', 3.1],
  NLD: ['гульден', 1.47], BEL: ['белга', 5.9], SWE: ['крона', 3.9], NOR: ['крона', 4.0], DNK: ['крона', 4.5], FIN: ['марка', 45],
  TUR: ['лира', 1.26], GRC: ['драхма', 106], BGR: ['лев', 82], PRT: ['эскудо', 22], CAN: ['доллар', 1], AUS: ['фунт', 0.25],
  NZL: ['фунт', 0.25], ZAF: ['фунт', 0.2], IRL: ['фунт', 0.2], ARG: ['песо', 3.4], BRA: ['мильрейс', 17], MEX: ['песо', 3.6],
  MAN: ['юань', 3.5], EGY: ['фунт', 0.2], IRN: ['риал', 16], ETH: ['талер Марии Терезии', 2.5],
};

/** Агрессивность ИИ на старте: склонность решать споры силой (оценка по внешней политике 1935 г.). */
const AGGRESSION: Record<string, number> = {
  DEU: 0.6, ITA: 0.7, JPN: 0.6, SOV: 0.4, HUN: 0.35, BGR: 0.3, MAN: 0.2, PRY: 0.3, BOL: 0.3,
  // Державы статус-кво: защищают границы 1919–1921 гг. и сами споров силой не начинают
  FRA: 0.03, GBR: 0.03, POL: 0.08, CSK: 0.03, ROU: 0.05, YUG: 0.05, GRC: 0.05, TUR: 0.08, BEL: 0.02, NLD: 0.02,
};

/** Доля сухопутных войск в численности вооружённых сил (остальное — флот и авиация). */
const LAND_SHARE: Record<string, number> = { USA: 0.5, GBR: 0.75, JPN: 0.7, ITA: 0.75, FRA: 0.75, ETH: 1, NLD: 0.75 };

/** Гарнизоны за пределами метрополии: [владелец, единица карты или государство-место, тыс. чел., название, командующий]. */
const GARRISONS: [string, string, number, string, string][] = [
  ['GBR', 'IND', 200, 'Армия Индии', ''], ['GBR', 'ISR', 15, 'Войска в Палестине', ''], ['GBR', 'MYS', 10, 'Гарнизон Малайи', ''],
  ['GBR', 'KEN', 8, 'Королевские африканские стрелки', ''], ['GBR', 'NGA', 7, 'Западноафриканские пограничные войска', ''],
  ['FRA', 'DZA', 90, 'Армия Северной Африки', ''], ['FRA', 'MAR', 50, 'Войска в Марокко', ''], ['FRA', 'VNM', 30, 'Войска Индокитая', ''],
  ['FRA', 'SEN', 25, 'Сенегальские стрелки', ''], ['FRA', 'SYR', 20, 'Войска Леванта', ''],
  ['ITA', 'LBY', 50, 'Войска Ливии', 'Итало Бальбо'], ['NLD', 'IDN', 35, 'Королевская нидерландско-индийская армия', ''],
  ['BEL', 'COD', 15, 'Форс Публик', ''], ['PRT', 'AGO', 6, 'Войска Анголы', ''], ['PRT', 'MOZ', 4, 'Войска Мозамбика', ''],
  ['ESP', 'MAR', 40, 'Африканская армия', ''], ['JPN', 'KOR', 40, 'Корейская армия', ''], ['JPN', 'TWN', 10, 'Тайваньская армия', ''],
  ['JPN', '@MAN', 120, 'Квантунская армия', ''], ['USA', 'PHL', 10, 'Филиппинский департамент', ''],
];

/** Армии сторон идущей войны в Восточной Африке: [владелец, единица карты, широта ≥, тыс. чел., название, командующий]. */
const EAST_AFRICA: [string, string, (lat: number, lon: number) => boolean, number, string, string][] = [
  ['ITA', 'ETH', (lat, lon) => lat > 13 && lon > 39.5, 250, 'Северный фронт', 'Пьетро Бадольо'],
  ['ITA', 'ETH', (lat, lon) => lat > 6 && lat < 7 && lon > 44, 80, 'Южный фронт', 'Родольфо Грациани'],
  ['ETH', 'ETH', (lat, lon) => lat > 13 && lon < 38.5, 100, 'Северная армия', 'рас Касса и рас Сыюм'],
  ['ETH', 'ETH', (lat, lon) => lat > 9.5 && lat < 10 && lon > 40, 80, 'Армия центра', 'рас Мулугета'],
  ['ETH', 'ETH', (lat, lon) => lat > 8 && lat < 9 && lon > 42, 50, 'Южная армия', 'рас Насибу'],
  ['ETH', 'ETH', (lat, lon) => lat > 5.9 && lat < 6.1 && lon < 40, 20, 'Армия Сидамо', 'рас Деста'],
];

export function buildStart1936(opts: NewGameOptions): GameState {
  const world = getWorld();
  const seed = (opts.seed ?? (Date.now() & 0x7fffffff)) >>> 0;
  const s: GameState = {
    format: 'SOVEREIGN',
    v: SAVE_VERSION,
    meta: { engine: ENGINE_VERSION, map: world.version, scenario: 'world1936', seed, created: new Date().toISOString(), unit: UNIT, era: { id: 'era1936', version: '1' } },
    settings: { pauseOnImportant: false, pauseOnDecisions: true },
    campaign: { id: `c${seed.toString(36)}`, branch: 'main', rev: 0, mode: opts.mode, origin: { scenario: 'world1936', startDay: START_DAY, note: 'Мир на 1 января 1936 г.' } },
    clock: { day: START_DAY, calendar: 'gregorian', step: { n: 1, unit: 'month' }, auto: true, anchor: 1, advance: null },
    rng: seedRng(seed),
    world: { oil: 1, cycle: 0, inflation: 0.01 },
    player: { country: opts.country, role: 'state', delegation: { autoBudget: false, autoBorrow: true, autoDecisions: false, autoDiplomacy: false } },
    countries: {}, provinces: [], armies: {}, wars: [], treaties: [], organizations: [], relations: {}, messages: [], projects: [],
    orders: [], turns: [], pending: [], news: [], history: [], events: {}, modules: {}, stats: {}, seq: 0, mapRev: 1, stories: emptyStories(),
  };

  // ---------- Провинции: владелец, население, выпуск ----------
  const assigned = world.provinces.map((p) => assignProvince(p.g, p.lat, p.lon));
  const ratio = (unit: string) => { const u = UNIT_POP_1936[unit]; const now = unitPop2026(unit); return u !== undefined && now > 0 ? u / now : 0.3; };
  const pop = world.provinces.map((p) => p.pop * ratio(p.g));
  // Население государств нормируется к оценке 1936 г. по провинциям метрополии
  const homeOf = new Map<string, number[]>();
  world.provinces.forEach((p, i) => { const a = assigned[i]; if (a && !a.colony) { const l = homeOf.get(a.owner) ?? []; l.push(i); homeOf.set(a.owner, l); } });
  for (const [code, list] of homeOf) {
    const st = stateByCode(code);
    if (!st) continue;
    const sumPop = list.reduce((a, i) => a + pop[i], 0) || 1;
    for (const i of list) pop[i] *= (st.pop * 1e6) / sumPop;
  }
  // Выпуск: внутри государства — по весу городов (как в эпохе 2026), колонии — по региону
  const weight = world.provinces.map((p) => 1 + 0.9 * Math.min(1, p.cities.reduce((a, ci) => a + CITIES[ci][4] * 1000, 0) / Math.max(1, p.pop)));
  const pc = new Array<number>(world.provinces.length).fill(0);
  for (const [code, list] of homeOf) {
    const st = stateByCode(code);
    if (!st) continue;
    const weighted = list.reduce((a, i) => a + pop[i] * weight[i], 0) || 1;
    for (const i of list) pc[i] = (st.gdp * 1e9 / weighted) * weight[i];
  }
  world.provinces.forEach((p, i) => {
    const a = assigned[i];
    if (a && !a.colony) return;
    const gk = COLONY_PC_UNIT[p.g] ?? COLONY_PC_REGION[p.mr] ?? 700;
    pc[i] = gk * GK_TO_REAL * (0.8 + 0.2 * weight[i]);
  });
  for (const p of world.provinces) {
    const a = assigned[p.id];
    const unit = p.g;
    const owner = a?.owner === 'CCP' ? 'CHN' : a?.owner ?? null;
    const ps: ProvinceState = {
      o: owner, c: owner, pop: pop[p.id], pc: pc[p.id],
      infra: clamp(0.15 + 0.2 * Math.log10(Math.max(300, pc[p.id]) / 1000), 0.08, 0.85),
      fort: 0, dmg: 0, unrest: 0, integ: a?.colony ? 0.6 : 1, colony: !!a?.colony,
      culture: a?.culture ?? unitCulture(unit),
      religion: a?.religion ?? unitReligion(unit),
      b: {},
    };
    s.provinces.push(ps);
  }

  // ---------- Государства ----------
  const states = allStates().filter((st) => homeOf.has(st.code) && st.code !== 'CCP');
  const adjacency = new Map<string, Set<string>>();
  for (const p of world.provinces) {
    const a = s.provinces[p.id].o;
    if (!a) continue;
    for (const n of p.nb) {
      const b = s.provinces[n].o;
      if (b && a !== b) { if (!adjacency.has(a)) adjacency.set(a, new Set()); adjacency.get(a)!.add(b); }
    }
  }
  const colors = assignColors(states.map((st) => st.code), adjacency, COLORS);
  for (const st of states) s.countries[st.code] = makeCountry(s, st, colors[st.code]);
  provIndex(s);

  // Столицы
  for (const c of Object.values(s.countries)) {
    const st = stateByCode(c.id)!;
    let cap = st.capital ? provinceOfCity(st.capital) : null;
    const home = homeProvs(s, c.id);
    if (cap === null || s.provinces[cap].o !== c.id) cap = home.slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)[0] ?? ownedProvs(s, c.id)[0] ?? 0;
    c.capital = cap;
  }

  // ---------- Организации, договоры, санкции, зависимости ----------
  for (const o of ORGS_1936) {
    const members = o.members.filter((m) => s.countries[m]);
    s.organizations.push({ id: o.id, name: o.short, kind: o.kind, members, defense: o.defense });
    for (const m of members) s.countries[m].organizations.push(o.id);
  }
  const treaty = (type: Treaty['type'], parties: string[], terms: Record<string, any> = {}) => {
    if (!parties.every((p) => s.countries[p])) return;
    s.treaties.push({ id: nextId(s, 't'), type, parties, signed: START_DAY - 365, inForce: START_DAY - 365, until: null, status: 'in_force', terms });
  };
  for (const [a, b, name] of ALLIANCES_1936) treaty('alliance', [a, b], { name });
  for (const [a, b] of NAP_1936) treaty('nap', [a, b]);
  for (const [a, b] of GUARANTEES_1936) treaty('guarantee', [a, b], { name: 'Локарнские гарантии (1925)' });
  for (const [a, b, name] of CEASEFIRES_1936) treaty('ceasefire', [a, b], { name });
  for (const [w, t] of SANCTIONS_1936) if (w !== t) treaty('sanction', [w, t], { name: 'Санкции Лиги Наций' });
  treaty('access', ['JPN', 'MAN'], { name: 'Размещение Квантунской армии' });
  for (const [a, b, str] of RIVALS_1936) {
    if (!s.countries[a] || !s.countries[b] || str < 20) continue;
    s.countries[a].ai.rivals.push(b);
    s.countries[b].ai.rivals.push(a);
  }
  for (const [code, flag, value] of STORY_FLAGS_1936) if (code === '*' || s.countries[code]) s.stories.mem[`${code}|${flag}`] = value;
  for (const [sub, over, kind, loyalty] of OVERLORDS_1936) if (s.countries[sub] && s.countries[over]) s.countries[sub].overlord = { id: over, kind, loyalty };
  for (const cl of CLAIMS_1936) {
    const c = s.countries[cl.by];
    if (!c || !s.countries[cl.on]) continue;
    for (const p of world.provinces) if (s.provinces[p.id].o === cl.on && (!cl.test || cl.test(p.lat, p.lon))) c.ai.claims.push(p.id);
  }
  // Дипломатических отношений с Маньчжоу-го и Восточным Хэбэем у большинства стран нет
  for (const x of ['MAN', 'EHB']) for (const c of Object.values(s.countries)) {
    if (c.id === x || c.id === 'JPN' || (x === 'MAN' && c.id === 'EHB') || (x === 'EHB' && c.id === 'MAN')) continue;
    relMut(s, c.id, x).embassy = false; relMut(s, x, c.id).embassy = false;
  }

  // ---------- Война Италии и Эфиопии: занятые к 1 января 1936 г. районы ----------
  for (const p of world.provinces) {
    if (s.provinces[p.id].o !== 'ETH') continue;
    if ((p.lat > 13 && p.lon > 39.5) || (p.lat > 6 && p.lat < 7 && p.lon > 44)) s.provinces[p.id].c = 'ITA';
  }
  s.mapRev++;

  // ---------- Экономика, армии ----------
  computeTradePartners(s);
  for (const c of Object.values(s.countries)) {
    initEconomy(s, c);
    // Великая депрессия отступает: половина безработицы сверх 5% — циклическая и уходит с ростом
    c.flags.uNat -= 0.5 * Math.max(0, c.eco.unemployment - 0.05);
  }
  for (const c of Object.values(s.countries)) createInitialArmies(s, c);
  for (const c of Object.values(s.countries)) c.mil.upkeep = upkeepRequired(s, c);

  if (s.countries.ITA && s.countries.ETH) {
    const war: War = {
      id: nextId(s, 'w'), name: 'Итало-эфиопская война',
      attackers: { leader: 'ITA', members: ['ITA'], goals: ['Завоевание Эфиопии'] },
      defenders: { leader: 'ETH', members: ['ETH'], goals: ['Изгнание итальянских войск'] },
      start: toJDN(1935, 10, 3, 'gregorian'), score: 15, battleScore: 4,
      casualties: { ITA: { killed: 0, wounded: 0, captured: 0 }, ETH: { killed: 0, wounded: 0, captured: 0 } },
      battles: 0, status: 'active', targets: ownedProvs(s, 'ETH').slice(),
    };
    s.wars.push(war);
    Object.assign(s.countries.ITA.mil, { mobilization: 0.25, exhaustion: 0.05 });
    Object.assign(s.countries.ETH.mil, { mobilization: 0.6, exhaustion: 0.15 });
    s.countries.ITA.ai.target = 'ETH';
    // Цель Италии — вся Эфиопия: войска наступают вглубь страны, а не только вдоль границы колоний
    s.countries.ITA.ai.claims.push(...war.targets);
    s.countries.ITA.ai.lastWar = war.start;
    s.countries.ETH.ai.lastWar = war.start;
  }

  // Политика — после экономики (одобрение зависит от бюджета)
  for (const c of Object.values(s.countries)) initPolitics(s, c);

  // ---------- Гражданская война в Китае: советский район КПК на севере Шэньси ----------
  const ccp = world.provinces.filter((p) => assigned[p.id]?.owner === 'CCP').map((p) => p.id);
  if (s.countries.CHN && ccp.length) {
    const f = createFaction(s, s.countries.CHN, ccp, 'rebels', 'Советский район КПК', { menShare: 0.03, silent: true });
    if (f) {
      const L = LEADERS.CCP;
      f.ruler = { name: L.name, title: L.title, born: L.born?.[0] ?? null, since: day(L.since), skill: 0.6 + noise('CCPsk') * 0.3, heir: null };
      f.laws.agrarian = 'reform';
      f.laws.property = 'mixed';
      f.origin = { certainty: 'estimate', note: 'Красная армия после Великого похода (октябрь 1935 г.) удерживает район на севере Шэньси. Численность — оценка.' };
      const w = s.wars[s.wars.length - 1];
      w.start = toJDN(1927, 8, 1, 'gregorian');
      w.name = 'Гражданская война в Китае';
      // Северо-Восточная армия (штаб «подавления бандитов» в Сиани) с начала 1936 г. держала с Красной армией
      // фактическое перемирие: в войну она вступает только по сюжету «Единый фронт», если Нанкин этого добьётся
      s.news = [];
      s.history = [];
    }
  }

  // Политики дополнений существуют только при подключённом модуле; колониальное управление — только у колониальных держав
  for (const c of Object.values(s.countries)) for (const p of POLICIES) {
    const drop = (p.module && !opts.modules.includes(p.module)) || (p.colonial && !ownedProvs(s, c.id).some((i) => s.provinces[i].colony));
    if (drop) { delete c.laws[p.id]; delete c.lawImpl[p.id]; }
  }
  initModules(s, opts.modules);
  return s;
}

/** Культура и религия единицы карты (по населению провинции, а не по государству-владельцу). */
const unitCulture = (unit: string) => unitDef(unit)?.culture ?? 'anglo';
const unitReligion = (unit: string) => unitDef(unit)?.religion ?? 'protestant';

function makeCountry(s: GameState, st: StateDef, color: string): Country {
  const code = st.code;
  const home = s.provinces.map((p, i) => (p.o === code && !p.colony ? i : -1)).filter((i) => i >= 0);
  const pop = home.reduce((a, i) => a + s.provinces[i].pop, 0);
  const pcReal = (st.gdp * 1e9) / Math.max(1, st.pop * 1e6);
  const d = MODERN_DEMOGRAPHY[st.region] ?? MODERN_DEMOGRAPHY.weur;
  const income = clamp(Math.log10(Math.max(500, pcReal) / 1500) / 1.5, 0, 1);
  const urban = clamp(d.urban + (income - 0.4) * 0.15, 0.05, 0.85);
  const literacy = LITERACY[code] ?? clamp(d.literacy + (income - 0.4) * 0.1, 0.03, 0.99);
  const health = clamp(0.3 + 0.45 * income, 0.2, 0.85);
  const c1 = 1 - d.c0 - d.c2;
  const known: Record<string, number> = {};
  for (const t of TECHS) if (t.knownAt !== undefined && pcReal >= t.knownAt) known[t.id] = 1;
  for (const t of KNOWN_1936[code] ?? []) known[t] = 1;
  const programs: ResearchProgram[] = (PROGRAMS_1936[code] ?? []).filter(([t]) => !known[t]).map(([tech, progress], i) => ({
    id: `r0${code}${i}`, tech, progress, share: 1, started: START_DAY - Math.round(progress * 1500), status: 'active' as const,
  }));
  for (const p of programs) known[p.tech] = p.progress;
  if (programs.length) for (const p of programs) p.share = 1 / programs.length;
  const law = initialLaws(st);
  const lawImpl: Record<string, number> = {};
  for (const p of POLICIES) lawImpl[p.id] = 1;
  const ph = (hashCode(code) % 28) + 1;
  const elect = ELECTIONS_1936[code];
  const electionDay = law.elections === 'none' ? null
    : elect ? toJDN(elect[0], elect[1], elect[2], 'gregorian')
      : START_DAY + Math.floor(noise(code + 'el') * 4 * 365) + 30;
  const aggression = AGGRESSION[code] ?? clamp((st.regime === 'aut' ? 0.2 : st.regime === 'hyb' ? 0.1 : 0.05) + (noise(code + 'ag') - 0.5) * 0.1, 0.02, 0.9);
  const L = LEADERS[code];
  const cur = CURRENCY[code];
  const country: Country = {
    id: code, name: st.name, look: st.looks[0].id, color, capital: home[0] ?? 0, exists: true, gov: st.gov, regime: st.regime,
    ruler: {
      name: L?.name ?? '', title: L?.title ?? RULER_TITLE[law.constitution] ?? 'Глава государства', born: L?.born?.[0] ?? null,
      since: L ? day(L.since) : START_DAY - 365, skill: 0.4 + noise(code + 'sk') * 0.4, heir: null,
    },
    culture: st.culture, religion: st.religion, currency: { name: cur?.[0] ?? 'местная валюта', perUnit: cur?.[1] ?? 1 },
    eco: {
      gdp: st.gdp, revenue: 0, expense: 0, treasury: 0, reserved: 0, debt: 0, loans: [], defaults: 0, arrears: 0,
      inflation: INFLATION[code] ?? 0.01, priceIndex: 1, printing: 0, printed12: 0,
      tax: { direct: 0, indirect: 0, tariff: 0 }, budget: emptyBudget(), openness: OPENNESS[code] ?? 0.1,
      tradeGain: 0, growth: GROWTH[code] ?? 0.015, ledger: [], collection: 0.9, avgRate: 0.04, marketRate: 0.04, potential: 0, other: 0,
      reserves: RESERVES[code] ?? st.gdp * 0.02, unemployment: UNEMPLOYMENT[code] ?? 0.04,
      acc: { rev: {}, exp: {}, fin: 0, principal: 0 }, monthStart: 0,
    },
    demo: { total: pop, c0: d.c0, c1, c2: d.c2, birth: d.birth, death: 0, growth: 0, urban, literacy, health, food: 1 },
    groups: [], laws: law, lawImpl,
    mil: { manpower: 0, navy: 0, navyReady: 1, mobilization: 0, exhaustion: 0, upkeep: 0 },
    tech: { known, programs },
    stability: 60, legitimacy: 60, adminCap: 100, adminLoad: 0,
    ai: { aggression, caution: clamp(0.5 + (noise(code + 'ca') - 0.5) * 0.4, 0.1, 0.95), trade: clamp(0.5 + (noise(code + 'tr') - 0.5) * 0.5, 0.1, 1), rivals: [], claims: [], lastWar: -1e6, phase: ph, depth: 2, plan: null, target: null },
    nextElection: electionDay, legislature: null, organizations: [], flags: {},
    nuclear: false, reputation: code === 'ITA' ? 40 : code === 'JPN' || code === 'DEU' ? 50 : 60, trade: {},
    expect: { budget: emptyBudget(), tax: { direct: 0, indirect: 0, tariff: 0 } },
    recognized: !UNRECOGNIZED_1936.includes(code),
    origin: {
      certainty: 'estimate',
      note: `Стартовые показатели — оценка на 1 января 1936 г.: население по переписям 1930-х годов, выпуск — порядок величин по базе Мэддисона. ${L ? `Руководитель (${L.name}) — факт; его действия в кампании — симуляция.` : ''}`.trim(),
    },
  };
  country.groups = GROUP_IDS.map((id): Group => ({ id, share: 0, influence: 0, approval: 50, radical: 0.2 }));
  computeGroupShares(country, st.mil);
  computeInfluence(country);
  const leg = LEGISLATURES[code];
  country.legislature = buildLegislature(country, leg?.[0], leg?.[1]);
  return country;
}

/** Грамотность 1930-х там, где региональная оценка заметно расходится с переписями. */
const LITERACY: Record<string, number> = {
  GBR: 0.99, DEU: 0.99, FRA: 0.96, USA: 0.96, ITA: 0.79, SOV: 0.75, POL: 0.77, ESP: 0.7, PRT: 0.4, JPN: 0.92, CHN: 0.2, TUR: 0.2,
  BRA: 0.44, ARG: 0.85, MEX: 0.4, EGY: 0.15, ETH: 0.05, GRC: 0.6, ROU: 0.6, YUG: 0.55, BGR: 0.7, HUN: 0.9, CSK: 0.95, FIN: 0.98,
  EST: 0.95, LVA: 0.9, LTU: 0.85, CHL: 0.75, URY: 0.85, CUB: 0.7, SIA: 0.3, IRN: 0.1, MAN: 0.25, CAN: 0.96, AUS: 0.97, NZL: 0.98,
};

const hashCode = (t: string) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };

/** Стартовые армии: войска метрополии у столицы и у границ с соперниками, гарнизоны колоний, фронты идущих войн. */
function createInitialArmies(s: GameState, c: Country) {
  const st = stateByCode(c.id)!;
  const world = getWorld();
  const qCap = militaryQualityCap(c);
  const funding = (c.eco.budget.military * c.eco.gdp) / Math.max(1e-6, soldierCost(c) * st.mil * 1000);
  const equip = qCap * clamp(0.55 + funding * 0.1, 0.55, 1);
  c.mil.navy = NAVY_1936[c.id] ?? Math.round(c.eco.budget.military * c.eco.gdp * 0.2 * 10) / 10;
  let landMen = Math.round(st.mil * 1000 * (LAND_SHARE[c.id] ?? 0.65));
  const mk = (prov0: number, men: number, name: string, commander: string, training = 0.7 + qCap * 0.2) => {
    if (men < 300) return;
    const id = nextId(s, 'a');
    const army: Army = {
      id, owner: c.id, name, prov: prov0, path: [], move: 0, men, ready: 1, morale: 0.85, supply: 1, equip, training, wounded: 0, siege: 0,
      status: 'idle', commander: { name: commander, skill: 0.4 + noise(id + c.id) * 0.4 }, stance: 'hold',
    };
    s.armies[id] = army;
  };
  // Фронты Восточной Африки
  for (const [owner, unit, test, men, name, cmd] of EAST_AFRICA) {
    if (owner !== c.id) continue;
    const p = world.provinces.find((x) => x.g === unit && test(x.lat, x.lon));
    if (!p) continue;
    mk(p.id, men * 1000, name, cmd, c.id === 'ETH' ? 0.35 : 0.7);
    landMen -= men * 1000;
  }
  // Гарнизоны вне метрополии
  for (const [owner, where, men, name, cmd] of GARRISONS) {
    if (owner !== c.id) continue;
    let p: number | undefined;
    if (where.startsWith('@')) p = s.countries[where.slice(1)]?.capital;
    else p = ownedProvs(s, c.id).filter((i) => world.provinces[i].g === where && s.provinces[i].c === c.id).sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)[0];
    if (p === undefined) continue;
    mk(p, men * 1000, name, cmd);
    landMen -= men * 1000;
  }
  const owned = homeProvs(s, c.id).filter((p) => s.provinces[p].c === c.id);
  if (landMen < 800 || owned.length === 0) { c.mil.manpower = Math.round(c.demo.total * c.demo.c1 * 0.04); return; }
  const border: number[] = [];
  for (const r of c.ai.rivals) for (const p of owned) if (prov(p).nb.some((n) => s.provinces[n].o === r)) border.push(p);
  const slots: number[] = [c.capital];
  const nArmies = clamp(Math.ceil(landMen / 120000), 1, 6);
  for (const p of [...new Set(border)].sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)) { if (slots.length >= nArmies) break; if (!slots.includes(p)) slots.push(p); }
  for (const p of owned.slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)) { if (slots.length >= nArmies) break; if (!slots.includes(p)) slots.push(p); }
  const w = slots.map((_, i) => (i === 0 ? 1.4 : 1));
  const wt = w.reduce((a, b) => a + b, 0);
  slots.forEach((p, i) => mk(p, Math.round((landMen * w[i]) / wt), armyName(s, c.id, i), ''));
  c.mil.manpower = Math.round(c.demo.total * c.demo.c1 * 0.04);
}
