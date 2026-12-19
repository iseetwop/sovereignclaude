/**
 * Общие операции над состоянием: идентификаторы, поиск, индексы, журнал событий.
 * Здесь нет игровых правил — только доступ к данным.
 */
import type { Country, CountryId, GameState, NewsItem, NewsRubric, ProvinceId, Relation, Certainty, War, Treaty, TreatyType } from './types';
import { fromJDN } from './calendar';

export const ENGINE_VERSION = '2.0.0-alpha.4';
export const SAVE_VERSION = 5;

export function nextId(s: GameState, prefix: string): string {
  s.seq += 1;
  return `${prefix}${s.seq.toString(36)}`;
}

export const C = (s: GameState, id: CountryId): Country => s.countries[id];
export const living = (s: GameState): Country[] => Object.values(s.countries).filter((c) => c.exists);
export const year = (s: GameState): number => fromJDN(s.clock.day, s.clock.calendar).y;
export const month = (s: GameState): number => fromJDN(s.clock.day, s.clock.calendar).m;
export const isPlayer = (s: GameState, id: CountryId | null | undefined) => !!id && s.player.country === id;

// ---------- Индексы владений (кэшируются по версии карты) ----------
interface Index { rev: number; owned: Map<CountryId, ProvinceId[]>; ctrl: Map<CountryId, ProvinceId[]>; home: Map<CountryId, ProvinceId[]>; colonies: Map<CountryId, ProvinceId[]> }
const indexCache = new WeakMap<GameState, Index>();

export function provIndex(s: GameState): Index {
  const cached = indexCache.get(s);
  if (cached && cached.rev === s.mapRev) return cached;
  const owned = new Map<CountryId, ProvinceId[]>();
  const ctrl = new Map<CountryId, ProvinceId[]>();
  const home = new Map<CountryId, ProvinceId[]>();
  const colonies = new Map<CountryId, ProvinceId[]>();
  const push = (m: Map<CountryId, ProvinceId[]>, k: CountryId, i: ProvinceId) => { let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(i); };
  s.provinces.forEach((p, i) => {
    if (p.o) { push(owned, p.o, i); push(p.colony ? colonies : home, p.o, i); }
    if (p.c) push(ctrl, p.c, i);
  });
  const idx = { rev: s.mapRev, owned, ctrl, home, colonies };
  indexCache.set(s, idx);
  return idx;
}
export const ownedProvs = (s: GameState, id: CountryId) => provIndex(s).owned.get(id) ?? [];
export const ctrlProvs = (s: GameState, id: CountryId) => provIndex(s).ctrl.get(id) ?? [];
/** Провинции метрополии (без колоний): по ним считаются население, общество и экономика страны. */
export const homeProvs = (s: GameState, id: CountryId) => provIndex(s).home.get(id) ?? [];
/** Колонии, протектораты и подмандатные территории государства. */
export const colonyProvs = (s: GameState, id: CountryId) => provIndex(s).colonies.get(id) ?? [];

/** Смена контроля/владения провинции с инвалидацией индексов. */
export function setControl(s: GameState, p: ProvinceId, controller: CountryId | null) {
  if (s.provinces[p].c === controller) return;
  s.provinces[p].c = controller;
  s.mapRev++;
}
export function setOwner(s: GameState, p: ProvinceId, owner: CountryId | null) {
  const ps = s.provinces[p];
  if (ps.o === owner && ps.c === owner) return;
  ps.o = owner;
  ps.c = owner;
  ps.integ = 0.2;
  s.mapRev++;
}

// ---------- Отношения ----------
export const relKey = (a: CountryId, b: CountryId) => `${a}>${b}`;
const EMPTY_REL: Relation = { opinion: 0, trust: 50, mods: [], embassy: true };
export function relGet(s: GameState, a: CountryId, b: CountryId): Relation {
  return s.relations[relKey(a, b)] ?? EMPTY_REL;
}
export function relMut(s: GameState, a: CountryId, b: CountryId): Relation {
  const k = relKey(a, b);
  let r = s.relations[k];
  if (!r) s.relations[k] = r = { opinion: 0, trust: 50, mods: [], embassy: true };
  return r;
}
/** Изменить мнение a о b (накопленная часть), с затуханием через модификатор при until. */
export function addOpinion(s: GameState, a: CountryId, b: CountryId, v: number, key?: string, days?: number) {
  if (a === b) return;
  const r = relMut(s, a, b);
  if (key && days) {
    const ex = r.mods.find((m) => m.k === key);
    if (ex) { ex.v = Math.max(-100, Math.min(100, ex.v + v)); ex.until = s.clock.day + days; }
    else r.mods.push({ k: key, v, until: s.clock.day + days });
  } else {
    r.opinion = Math.max(-100, Math.min(100, r.opinion + v));
  }
}
export function addTrust(s: GameState, a: CountryId, b: CountryId, v: number) {
  if (a === b) return;
  const r = relMut(s, a, b);
  r.trust = Math.max(0, Math.min(100, r.trust + v));
}

// ---------- Войны и договоры ----------
export function warBetween(s: GameState, a: CountryId, b: CountryId): War | null {
  for (const w of s.wars) {
    if (w.status !== 'active') continue;
    const aAtt = w.attackers.members.includes(a), aDef = w.defenders.members.includes(a);
    if (!aAtt && !aDef) continue;
    if ((aAtt && w.defenders.members.includes(b)) || (aDef && w.attackers.members.includes(b))) return w;
  }
  return null;
}
export const atWar = (s: GameState, a: CountryId, b: CountryId) => warBetween(s, a, b) !== null;
export function warsOf(s: GameState, a: CountryId): War[] {
  return s.wars.filter((w) => w.status === 'active' && (w.attackers.members.includes(a) || w.defenders.members.includes(a)));
}
export function enemiesOf(s: GameState, a: CountryId): Set<CountryId> {
  const out = new Set<CountryId>();
  for (const w of warsOf(s, a)) {
    const mine = w.attackers.members.includes(a) ? w.defenders : w.attackers;
    for (const m of mine.members) out.add(m);
  }
  return out;
}
export function sideOf(w: War, a: CountryId): 'att' | 'def' | null {
  if (w.attackers.members.includes(a)) return 'att';
  if (w.defenders.members.includes(a)) return 'def';
  return null;
}

export function treatiesOf(s: GameState, a: CountryId, type?: TreatyType): Treaty[] {
  return s.treaties.filter((t) => (t.status === 'in_force' || t.status === 'ratification') && t.parties.includes(a) && (!type || t.type === type));
}
export function treatyBetween(s: GameState, type: TreatyType, a: CountryId, b: CountryId): Treaty | null {
  for (const t of s.treaties) {
    if (t.type !== type || (t.status !== 'in_force' && t.status !== 'ratification')) continue;
    if (type === 'sanction' || type === 'subsidy' || type === 'guarantee') {
      if (t.parties[0] === a && t.parties[1] === b) return t;
    } else if (t.parties.includes(a) && t.parties.includes(b)) return t;
  }
  return null;
}
/** a вводит санкции против b */
export const sanctions = (s: GameState, a: CountryId, b: CountryId) => treatyBetween(s, 'sanction', a, b) !== null;

/** Союзники по оборонительным договорам и организациям коллективной обороны. */
export function defensiveAllies(s: GameState, a: CountryId): CountryId[] {
  const out = new Set<CountryId>();
  for (const t of treatiesOf(s, a, 'alliance')) for (const p of t.parties) if (p !== a) out.add(p);
  for (const o of s.organizations) if (o.defense && o.members.includes(a)) for (const m of o.members) if (m !== a) out.add(m);
  return [...out].filter((x) => s.countries[x]?.exists);
}
export function sameOrg(s: GameState, a: CountryId, b: CountryId, onlyDefense = false): boolean {
  return s.organizations.some((o) => (!onlyDefense || o.defense) && o.members.includes(a) && o.members.includes(b));
}

// ---------- Новости и хроника ----------
export function news(
  s: GameState,
  rubric: NewsRubric,
  title: string,
  text: string,
  opts: { scope?: CountryId | null; certainty?: Certainty; importance?: number; delay?: number } = {},
): NewsItem {
  const item: NewsItem = {
    id: nextId(s, 'n'),
    day: s.clock.day,
    known: s.clock.day + (opts.delay ?? 0),
    rubric,
    scope: opts.scope ?? null,
    title,
    text,
    certainty: opts.certainty ?? 'fact',
    importance: opts.importance ?? 1,
  };
  s.news.push(item);
  if (s.news.length > 600) s.news.splice(0, s.news.length - 600);
  return item;
}

export function chronicle(s: GameState, text: string, kind: string, country: CountryId | null = null) {
  s.history.push({ day: s.clock.day, text, kind, country });
  if (s.history.length > 2000) s.history.splice(0, s.history.length - 2000);
}

/** Отметка «событие произошло» — для правил повторяемости. */
export function lastEvent(s: GameState, key: string): number {
  return s.events[key] ?? -1e9;
}

/**
 * Режим сложности одинаково влияет на всех участников: скорость бюрократии, сроки переговоров,
 * точность сведений о других странах. Он не даёт игроку отдельных бонусов.
 */
export function modeFactor(s: GameState, key: 'diplomacy' | 'projects' | 'laws' | 'fog'): number {
  const m = s.campaign.mode;
  const table = {
    arcade: { diplomacy: 0.5, projects: 0.75, laws: 1.5, fog: 0 },
    realistic: { diplomacy: 1, projects: 1, laws: 1, fog: 0.08 },
    hardcore: { diplomacy: 1.4, projects: 1.2, laws: 0.8, fog: 0.15 },
  } as const;
  return table[m]?.[key] ?? 1;
}
export const MODE_NAMES = { arcade: 'Аркадный', realistic: 'Реалистичный', hardcore: 'Хардкор' } as const;
export const MODE_DESC = {
  arcade: 'Переговоры и стройки идут быстрее, сведения о других странах точны.',
  realistic: 'Обычные сроки; о странах без посольства известны лишь оценки.',
  hardcore: 'Медленная бюрократия и переговоры; данные о неблизких странах заметно неточны.',
} as const;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sum = (arr: number[]) => arr.reduce((x, y) => x + y, 0);
