/**
 * Сюжеты (AGENTS.md, решение 15; docs/DESIGN.md, §8): цепочки событий со стадиями, условиями от
 * состояния кампании, задержками, памятью, развилками и отложенными последствиями.
 *
 * - Ничего не запускается по дате: начало сюжета и каждой стадии — вероятность и условия от состояния.
 * - Одинаковые правила для игрока и ИИ: ИИ проходит те же сюжеты и выбирает вариант сам.
 * - Развилки игрока — решения хода: срочные останавливают ход, обычные ждут до срока.
 * - Последствия идут через механики ядра (бюджет, группы, законы, отношения, армия).
 * Содержание сюжетов даёт пакет эпохи через порт `content.ts`.
 */
import type { Country, CountryId, Decision, Day, GameState, ProvinceId, StoryDoc, StoryRun, StoryState } from '../types';
import { STORIES, STORY_PRESS, STORY_TITLES, GROUPS, START_YEAR, eraGeneration, unitName } from '../content';
import type { StoryCtx, StoryDef, StoryOption, StoryStage, GroupId } from '../content';
import { clamp, nextId, news, chronicle, isPlayer, homeProvs, colonyProvs, warsOf, atWar, addOpinion, setOwner } from '../state';
import { rand } from '../rng';
import { spend, earn } from './economy';
import { bumpGroup } from './politics';
import { declareWar, makePeace } from './war';
import { createFaction } from './events';
import { makeTreaty, imposeSanctions, liftSanctions, opinion, neighbors as countryNeighbors } from './diplomacy';
import { provinceNames, prov, mainCity } from '../map/world';
import { formatDate, ymdArray } from '../calendar';
import { money, pct } from '../format';
import { render, declineName, CASES, type Case } from '../text';

export const emptyStories = (): StoryState => ({ active: [], mem: {}, last: {}, later: [], done: [], docs: [], seq: 0 });

/** Не больше стольких сюжетов одновременно у одной страны (у игрока и ИИ одинаково). */
const MAX_ACTIVE = 5;
/** Сколько новых сюжетов может начаться у страны за месяц: цепочек и одиночных событий. */
const NEW_CHAINS_PER_MONTH = 2;
const NEW_EVENTS_PER_MONTH = 2;
/** Журнал документов: свои документы игрока хранятся дольше, документы мировой печати — меньше. */
const DOCS_KEEP_OWN = 1200;
const DOCS_KEEP_WORLD = 400;
const DONE_KEEP = 1500;

let indexGen = -1;
let INDEX = new Map<string, StoryDef>();
export function storyDef(id: string): StoryDef | undefined {
  if (indexGen !== eraGeneration()) { INDEX = new Map((STORIES ?? []).map((d) => [d.id, d])); indexGen = eraGeneration(); }
  return INDEX.get(id);
}
export const allStories = (): StoryDef[] => STORIES ?? [];

// ---------------------------------------------------------------------------
// Справочники текста

const PRESS_DEFAULT: Record<string, string> = { оппоз: 'Голос оппозиции', делов: 'Деловой курьер', эмигр: 'Голос эмиграции', агент: 'Международное телеграфное агентство', радио: 'Государственное радио', колония: 'Местный листок' };
function press(s: GameState, code: string, dir: string): string {
  const p = STORY_PRESS?.[code]?.[dir as keyof (typeof STORY_PRESS)[string]];
  if (p) return p;
  if (dir === 'правит') return `Вестник ${declineName(capitalName(s, code), 'р')}`;
  return PRESS_DEFAULT[dir] ?? 'Вестник';
}
const DEFAULT_TITLES: Record<string, string> = {
  министр_финансов: 'министр финансов', министр_иностранных_дел: 'министр иностранных дел', военный_министр: 'военный министр',
  министр_внутренних_дел: 'министр внутренних дел', министр_труда: 'министр труда', министр_земледелия: 'министр земледелия',
  министр_здравоохранения: 'министр здравоохранения', начальник_генштаба: 'начальник генерального штаба', министр: 'министр',
  министр_колоний: 'министр колоний', морской_министр: 'морской министр',
};
function title(s: GameState, code: string, key: string): string {
  const c = s.countries[code];
  if (key === 'глава_правительства' || key === 'глава_государства') {
    const t = STORY_TITLES?.[code]?.[key] ?? c?.ruler.title ?? 'глава правительства';
    return t.charAt(0).toLowerCase() + t.slice(1);
  }
  return STORY_TITLES?.[code]?.[key] ?? STORY_TITLES?.['*']?.[key] ?? DEFAULT_TITLES[key] ?? key.replace(/_/g, ' ');
}
/** Должность в падеже: склоняются слова до первого существительного включительно. */
function declineTitle(t: string, cs: Case): string {
  if (cs === 'и') return t;
  const words = t.split(' ');
  let k = 0;
  while (k < words.length - 1 && /(ый|ий|ой|ая|ое)$/.test(words[k])) k++;
  return words.map((w, i) => (i <= k ? declineName(w, cs) : w)).join(' ');
}
function capitalName(s: GameState, code: string): string {
  const c = s.countries[code];
  if (!c) return code;
  return mainCity(c.capital, START_YEAR)?.name ?? provinceNames()[c.capital] ?? c.name;
}

/** Раскрыть текст сюжета для страны и роли. */
export function storyText(s: GameState, run: StoryRun, tpl: string, missing?: string[]): string {
  return render(tpl, {
    countryName: (code) => s.countries[code]?.name,
    role: (name) => (name === 'страна' ? run.country : name === 'игрок' ? s.player.country : run.roles[name]),
    value: (name) => run.vars[name],
    special: (key, args) => {
      const cs = (CASES as string[]).includes(args[args.length - 1] ?? '') ? (args[args.length - 1] as Case) : 'и';
      switch (key) {
        case 'деньги': { const v = run.vars[args[0]]; return typeof v === 'number' ? money(v) : undefined; }
        case 'процент': { const v = run.vars[args[0]]; return typeof v === 'number' ? pct(v, Math.abs(v) < 0.1 ? 1 : 0) : undefined; }
        case 'дата': return args[0] === 'кратко' ? formatDate(s.clock.day, s.clock.calendar).replace(/ \d{4} г\.$/, '') : formatDate(s.clock.day, s.clock.calendar);
        case 'издание': { const who = args[1] && run.roles[args[1]] ? run.roles[args[1]] : run.country; return `«${press(s, who, args[0]).replace(/«/g, '„').replace(/»/g, '“')}»`; }
        case 'должность': { const who = args[1] && run.roles[args[1]] ? run.roles[args[1]] : run.country; return declineTitle(title(s, who, args[0]), cs); }
        case 'лицо': {
          const who = args[1] && run.roles[args[1]] ? run.roles[args[1]] : run.country;
          const x = s.countries[who];
          if ((args[0] === 'глава_правительства' || args[0] === 'глава_государства') && x?.ruler.name) return x.ruler.name;
          return declineTitle(title(s, who, args[0]), cs);
        }
        case 'столица': { const who = args[0] && run.roles[args[0]] ? run.roles[args[0]] : run.country; return declineName(capitalName(s, who), cs); }
        case 'группа': return (GROUPS[args[0] as GroupId]?.name ?? args[0]).toLowerCase();
        default: return undefined;
      }
    },
  }, missing).replace(/^\s+|\s+$/g, '');
}

// ---------------------------------------------------------------------------
// Контекст сюжета

/** Контекст сюжета для страны (нужен и проверкам: вероятности начала сюжетов). */
export function makeCtx(s: GameState, run: StoryRun, cached = false): StoryCtx {
  const c = s.countries[run.country];
  const who = (code?: CountryId) => s.countries[code ?? run.country];
  const x: StoryCtx = {
    s, c, run, isPlayer: isPlayer(s, run.country),
    rand: () => rand(s),
    chance: (p) => rand(s) < p,
    pick: (list) => list[Math.floor(rand(s) * list.length) % Math.max(1, list.length)],
    between: (a, b) => a + Math.floor(rand(s) * (b - a + 1)),
    season: () => { const m = ymdArray(s.clock.day, s.clock.calendar)[1]; return m <= 2 || m === 12 ? 'зима' : m <= 5 ? 'весна' : m <= 8 ? 'лето' : 'осень'; },
    age: () => s.clock.day - run.started,
    stageAge: () => s.clock.day - run.since,
    approval: (g) => c.groups.find((x) => x.id === g)?.approval ?? 50,
    law: (p) => c.laws[p],
    role: (name) => (name === 'страна' ? c : name === 'игрок' ? s.countries[s.player.country] : s.countries[run.roles[name]]),
    v: (name) => run.vars[name],
    num: (name) => Number(run.vars[name] ?? 0),
    set: (name, value) => { run.vars[name] = value; },
    flag: (name, country) => s.stories.mem[`${country ?? run.country}|${name}`],
    setFlag: (name, value = 1, country) => { s.stories.mem[`${country ?? run.country}|${name}`] = value; },
    worldFlag: (name) => s.stories.mem[`*|${name}`],
    setWorldFlag: (name, value = 1) => { s.stories.mem[`*|${name}`] = value; },
    picked: (o) => run.picks.some((p) => p.option === o),
    atWar: (other) => (other ? atWar(s, c.id, other) : warsOf(s, c.id).length > 0),
    opinionOf: (other) => opinion(s, c.id, other),
    gdp: () => c.eco.gdp,
    daysToElection: () => (c.nextElection === null ? null : c.nextElection - s.clock.day),
    member: (org, code) => !!s.organizations.find((o) => o.id === org)?.members.includes(code ?? c.id),
    colonies: (code) => {
      const by = new Map<string, ProvinceId[]>();
      for (const p of colonyProvs(s, code ?? c.id)) { const u = prov(p).g; let l = by.get(u); if (!l) by.set(u, (l = [])); l.push(p); }
      return [...by.entries()].map(([unit, provinces]) => {
        const pop = provinces.reduce((a, p) => a + s.provinces[p].pop, 0);
        const unrest = pop > 0 ? provinces.reduce((a, p) => a + s.provinces[p].pop * s.provinces[p].unrest, 0) / pop : 0;
        return { unit, name: unitName(unit), provinces, pop, unrest };
      }).sort((a, b) => b.pop - a.pop);
    },
    group: (g, d) => bumpGroup(c, g, d),
    stab: (d) => { c.flags.stabShock = (c.flags.stabShock ?? 0) + d; },
    legit: (d) => { c.legitimacy = clamp(c.legitimacy + d, 0, 100); },
    growth: (d) => { c.flags.growthShock = (c.flags.growthShock ?? 0) + d; },
    spend: (share, line = 'relief') => { const a = Math.max(0, c.eco.gdp * share); spend(c, line, a); return a; },
    earn: (share, line = 'misc') => { const a = Math.max(0, c.eco.gdp * share); earn(c, line, a); return a; },
    budget: (line, d) => { c.eco.budget[line] = Math.max(0, c.eco.budget[line] + d); },
    tax: (k, d) => { c.eco.tax[k] = clamp(c.eco.tax[k] + d, 0, 0.8); },
    setLaw: (p, o, impl = 0.3) => { if (c.laws[p] === o) return; c.laws[p] = o; c.lawImpl[p] = clamp(impl, 0, 1); },
    opinion: (other, d, mutual = false) => { if (!s.countries[other]) return; addOpinion(s, other, c.id, d); if (mutual) addOpinion(s, c.id, other, d); },
    unrest: (d, provs) => { for (const p of provs ?? homeProvs(s, c.id)) s.provinces[p].unrest = clamp(s.provinces[p].unrest + d, 0, 1); },
    reputation: (d) => { c.reputation = clamp(c.reputation + d, 0, 100); },
    mobilize: (d) => { c.mil.mobilization = clamp(c.mil.mobilization + d, 0, 1); },
    armyShock: (equip, ready = 1) => { for (const a of Object.values(s.armies)) if (a.owner === c.id) { a.equip = clamp(a.equip * equip, 0.1, 1.3); a.ready = clamp(a.ready * ready, 0.1, 1); } },
    inflation: (d) => { c.flags.inflBias = (c.flags.inflBias ?? 0) + d; },
    unemployment: (d) => { c.eco.unemployment = clamp(c.eco.unemployment + d, 0.005, 0.5); c.flags.uNat = clamp((c.flags.uNat ?? 0.05) + d * 0.5, 0.005, 0.45); },
    loyalty: (d, country) => { const t = who(country); if (t?.overlord) t.overlord.loyalty = clamp(t.overlord.loyalty + d, 0, 100); },
    cadres: (d) => { c.flags.cadreLoss = clamp((c.flags.cadreLoss ?? 0) + d, 0, 0.6); },
    setRuler: (name, t, born = null) => { c.ruler = { name, title: t ?? c.ruler.title, born, since: s.clock.day, skill: 0.35 + rand(s) * 0.4, heir: null }; },
    callElection: (days) => { c.nextElection = s.clock.day + Math.max(14, days); },
    joinOrg: (org, code) => { const o = s.organizations.find((x) => x.id === org); const id = code ?? c.id; if (o && !o.members.includes(id)) { o.members.push(id); s.countries[id]?.organizations.push(org); } },
    leaveOrg: (org, code) => { const id = code ?? c.id; const o = s.organizations.find((x) => x.id === org); if (o) o.members = o.members.filter((m) => m !== id); const k = s.countries[id]; if (k) k.organizations = k.organizations.filter((x) => x !== org); },
    peace: (other) => {
      const w = s.wars.find((x) => x.status === 'active' && ((x.attackers.members.includes(c.id) && x.defenders.members.includes(other)) || (x.defenders.members.includes(c.id) && x.attackers.members.includes(other))));
      if (!w) return false;
      makePeace(s, w, c.id, other, { kind: 'white', winner: c.id });
      return true;
    },
    war: (a, b, goal) => { if (!s.countries[a]?.exists || !s.countries[b]?.exists || atWar(s, a, b)) return false; return typeof declareWar(s, a, b, goal) !== 'string'; },
    revolt: (provs, name, menShare) => {
      const own = provs.filter((p) => s.provinces[p].o === c.id && s.provinces[p].c === c.id && p !== c.capital);
      const f = createFaction(s, c, own, 'rebels', name, { menShare, silent: true });
      return f?.id ?? null;
    },
    cede: (provs, to) => { for (const p of provs) setOwner(s, p, to); },
    treaty: (type, other, years) => { if (s.countries[other]) makeTreaty(s, type, [c.id, other], {}, years ?? null); },
    sanction: (on, enable) => { if (enable) imposeSanctions(s, c.id, on); else liftSanctions(s, c.id, on); },
    later: (key, [a, b]) => {
      s.stories.later.push({ uid: run.uid, story: run.story, country: run.country, due: s.clock.day + a + Math.floor(rand(s) * (b - a + 1)), key, roles: { ...run.roles }, vars: { ...run.vars } });
    },
    start: (story, country, roles, vars) => !!startStory(s, story, country ?? run.country, roles, vars),
    news: (t, text, world = false) => { news(s, world ? 'world' : 'national', t, text, { scope: run.country, importance: world ? 1 : 2 }); },
    money: (a) => money(a),
    bigCity: (code) => { const p = homeProvs(s, code ?? c.id).slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)[0]; return p !== undefined ? (mainCity(p, START_YEAR)?.name ?? provinceNames()[p]) : capitalName(s, code ?? c.id); },
    port: (code) => { const p = homeProvs(s, code ?? c.id).filter((i) => prov(i).coast).sort((a, b) => s.provinces[b].pop - s.provinces[a].pop)[0]; return p !== undefined ? (mainCity(p, START_YEAR)?.name ?? provinceNames()[p]) : undefined; },
    capitalCity: (code) => capitalName(s, code ?? c.id),
    provinces: (code) => homeProvs(s, code ?? c.id).slice().sort((a, b) => s.provinces[b].pop - s.provinces[a].pop),
    borderWith: (other, code) => homeProvs(s, code ?? c.id).filter((p) => prov(p).nb.some((n) => s.provinces[n].o === other)),
    neighbors: (code) => [...countryNeighbors(s, code ?? c.id)].filter((n) => s.countries[n]?.exists),
    provName: (p) => provinceNames()[p],
  };
  if (cached) {
    // Проба вероятностей ничего не меняет в мире: дорогие чтения (отношения, соседи) запоминаются на время пробы
    const op = new Map<CountryId, number>();
    const nb = new Map<CountryId, CountryId[]>();
    const opinionOf = x.opinionOf, neighbours = x.neighbors;
    x.opinionOf = (other) => { let v = op.get(other); if (v === undefined) op.set(other, (v = opinionOf(other))); return v; };
    x.neighbors = (code) => { const k = code ?? c.id; let v = nb.get(k); if (!v) nb.set(k, (v = neighbours(code))); return v; };
  }
  return x;
}

// ---------------------------------------------------------------------------
// Запуск и продвижение

const activeOf = (s: GameState, country: CountryId) => s.stories.active.filter((r) => r.country === country);
/** Сюжеты, которые сейчас требуют внимания страны: ожидающие условия (конца войны и т. п.) идут фоном и не считаются. */
const busyOf = (s: GameState, country: CountryId) => activeOf(s, country).filter((r) => !storyDef(r.story)?.stages[r.stage]?.when).length;

/** Может ли сюжет начаться у страны по правилам повторяемости (без учёта вероятности). */
function canStart(s: GameState, def: StoryDef, country: CountryId, running?: Set<string>): boolean {
  if (running ? running.has(def.id) : s.stories.active.some((r) => r.story === def.id && r.country === country)) return false;
  if (def.once === 'world' && s.stories.last[def.id] !== undefined) return false;
  const last = s.stories.last[`${def.id}|${country}`];
  if (last !== undefined) {
    if (def.once === 'country') return false;
    if (s.clock.day - last < (def.cooldown ?? (def.kind === 'event' ? 730 : 1095))) return false;
  }
  return true;
}

/** Начать сюжет (из другого сюжета, из теста или из ежемесячной проверки). */
export function startStory(s: GameState, id: string, country: CountryId, roles: Record<string, CountryId> = {}, vars: Record<string, number | string> = {}): StoryRun | null {
  const def = storyDef(id);
  const c = s.countries[country];
  if (!def || !c?.exists || c.faction) return null;
  if (!canStart(s, def, country)) return null;
  const run: StoryRun = {
    uid: `st${(++s.stories.seq).toString(36)}`, story: id, country, stage: def.first, since: s.clock.day, due: s.clock.day,
    started: s.clock.day, roles: { ...roles }, vars: { ...vars }, picks: [],
  };
  const x = makeCtx(s, run);
  if (def.setup && def.setup(x) === false) return null;
  // подготовка может начать сюжет с другой стадии (например, сопротивление после уже оконченной войны)
  if (!def.stages[run.stage]) run.stage = def.first;
  const st = def.stages[run.stage];
  run.due = s.clock.day + delayOf(s, st);
  s.stories.active.push(run);
  s.stories.last[`${id}|${country}`] = s.clock.day;
  if (def.once === 'world') s.stories.last[id] = s.clock.day;
  return run;
}
const delayOf = (s: GameState, st: StoryStage | undefined) => (st?.delay ? st.delay[0] + Math.floor(rand(s) * (st.delay[1] - st.delay[0] + 1)) : 0);

/** Ежемесячно для страны: начать новые сюжеты по вероятностям от состояния. */
export function monthlyStories(s: GameState, c: Country) {
  if (c.faction || !STORIES?.length) return;
  let chains = 0, events = 0;
  // порядок проверки — случайный, чтобы ранние записи справочника не имели преимущества; первыми — неотложные
  const list = STORIES.slice();
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  list.sort((a, b) => Number(!!b.priority) - Number(!!a.priority));
  const probe: StoryRun = { uid: '', story: '', country: c.id, stage: '', since: s.clock.day, due: s.clock.day, started: s.clock.day, roles: {}, vars: {}, picks: [] };
  const x = makeCtx(s, probe, true);
  const running = new Set(activeOf(s, c.id).map((r) => r.story));
  let busy = busyOf(s, c.id);
  for (const def of list) {
    if (!def.priority) {
      if (busy >= MAX_ACTIVE) break;
      if (def.kind === 'chain' ? chains >= NEW_CHAINS_PER_MONTH : events >= NEW_EVENTS_PER_MONTH) continue;
    }
    if (!canStart(s, def, c.id, running)) continue;
    const p = def.chance(x);
    if (!(p > 0) || rand(s) >= p) continue;
    if (startStory(s, def.id, c.id)) {
      running.add(def.id); busy++;
      if (!def.priority) { if (def.kind === 'chain') chains++; else events++; }
    }
  }
}

/** Ежедневно: продвинуть сюжеты, у которых наступил срок, и выполнить отложенные последствия. */
export function dailyStories(s: GameState) {
  const day = s.clock.day;
  if (s.stories.later.length) {
    const due = s.stories.later.filter((l) => l.due <= day);
    if (due.length) {
      s.stories.later = s.stories.later.filter((l) => l.due > day);
      for (const l of due) {
        const def = storyDef(l.story);
        const fn = def?.later?.[l.key];
        if (!fn || !s.countries[l.country]?.exists) continue;
        fn(makeCtx(s, { uid: l.uid, story: l.story, country: l.country, stage: '', since: day, due: day, started: day, roles: l.roles, vars: l.vars, picks: [] }));
      }
    }
  }
  for (const run of s.stories.active.slice()) {
    if (run.decision || run.due > day) continue;
    advance(s, run);
  }
}

function finish(s: GameState, run: StoryRun, outcome: string) {
  s.stories.active = s.stories.active.filter((r) => r !== run);
  const def = storyDef(run.story);
  const tpl = def?.chronicle?.[outcome];
  const line = tpl ? storyText(s, run, tpl) : '';
  // Итоги одиночных событий у ИИ не нужны ни хронике, ни игроку: храним цепочки и всё, что касается игрока
  if (def?.kind === 'chain' || isPlayer(s, run.country)) {
    s.stories.done.push({ story: run.story, country: run.country, uid: run.uid, start: run.started, end: s.clock.day, outcome, line });
    if (s.stories.done.length > DONE_KEEP) s.stories.done.splice(0, s.stories.done.length - DONE_KEEP);
  }
  if (line && (isPlayer(s, run.country) || def?.public)) chronicle(s, line, 'story', run.country);
}

function nextOf(x: StoryCtx, n: StoryStage['next']): string | null {
  return typeof n === 'function' ? n(x) : n ?? null;
}
function goTo(s: GameState, run: StoryRun, next: string | null, outcome: string) {
  const def = storyDef(run.story)!;
  if (next === null || !def.stages[next]) { finish(s, run, outcome); return; }
  run.stage = next;
  run.since = s.clock.day;
  run.due = s.clock.day + Math.max(1, delayOf(s, def.stages[next]));
}

const str = (x: StoryCtx, v: string | ((x: StoryCtx) => string) | undefined) => (typeof v === 'function' ? v(x) : v ?? '');
const DOC_SOURCE: Record<string, string> = {
  газета: '{издание:правит}', хроника: 'Хроника', бюллетень: '{издание:делов}', телеграмма: '{издание:агент}', радио: '{издание:радио}',
  доклад: 'Доклад аппарата', донесение: 'Донесение разведки', нота: 'Дипломатическая нота', прошение: 'Прошение', сводка: 'Военная сводка',
};

/** Виды документов, которые видят другие страны: печать, телеграфные агентства, радио и ноты. Доклады, донесения, сводки и прошения — внутренние. */
const PUBLIC_KINDS = new Set(['газета', 'хроника', 'бюллетень', 'телеграмма', 'радио', 'нота']);
const capital1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function logDoc(s: GameState, run: StoryRun, stage: StoryStage, x: StoryCtx, pub: boolean): StoryDoc {
  const doc: StoryDoc = {
    day: s.clock.day, country: run.country, story: run.story, uid: run.uid, doc: stage.doc,
    source: storyText(s, run, str(x, stage.source) || DOC_SOURCE[stage.doc] || ''),
    title: capital1(storyText(s, run, str(x, stage.title))), text: capital1(storyText(s, run, str(x, stage.text))), public: pub,
  };
  s.stories.docs.push(doc);
  trimDocs(s);
  return doc;
}

function trimDocs(s: GameState) {
  const docs = s.stories.docs;
  if (docs.length <= DOCS_KEEP_OWN + DOCS_KEEP_WORLD) return;
  const pl = s.player.country;
  let own = 0, world = 0;
  for (const d of docs) if (d.country === pl) own++; else world++;
  let dropOwn = Math.max(0, own - DOCS_KEEP_OWN), dropWorld = Math.max(0, world - DOCS_KEEP_WORLD);
  s.stories.docs = docs.filter((d) => {
    if (d.country === pl) { if (dropOwn > 0) { dropOwn--; return false; } return true; }
    if (dropWorld > 0) { dropWorld--; return false; }
    return true;
  });
}

function advance(s: GameState, run: StoryRun) {
  const def = storyDef(run.story);
  const c = s.countries[run.country];
  if (!def || !c?.exists) { s.stories.active = s.stories.active.filter((r) => r !== run); return; }
  const st = def.stages[run.stage];
  if (!st) { finish(s, run, 'end'); return; }
  const x = makeCtx(s, run);
  if (st.when && !st.when(x)) {
    if (s.clock.day - run.since > (st.wait ?? 120)) finish(s, run, 'fizzle');
    else run.due = s.clock.day + 7;
    return;
  }
  st.onEnter?.(x);
  const player = isPlayer(s, run.country);
  const pub = !!(def.public || st.public) && PUBLIC_KINDS.has(st.doc);
  const opts = (st.options ?? []).filter((o) => !o.when || o.when(x));
  const visible = player || pub;
  const doc = visible ? logDoc(s, run, st, x, pub) : null;
  if (doc) {
    if (player) news(s, 'special', doc.title, doc.text, { scope: run.country, importance: opts.length ? 2 : 1 });
    else news(s, 'world', `${c.name}: ${doc.title.charAt(0).toLowerCase()}${doc.title.slice(1)}`, doc.text, { scope: run.country, importance: 1 });
  }
  if (!opts.length) { goTo(s, run, nextOf(x, st.next), st.outcome ?? 'end'); return; }
  const aiPick = pickAi(x, st, opts);
  if (player && !(s.player.delegation.autoDecisions && !st.urgent)) {
    const d: Decision = {
      id: nextId(s, 'd'), country: run.country, kind: `story:${run.uid}`, title: doc!.title, text: doc!.text,
      options: opts.map((o) => ({ id: o.id, label: storyText(s, run, str(x, o.label)), hint: storyText(s, run, str(x, o.hint)) })),
      created: s.clock.day, deadline: s.clock.day + (st.deadline ?? 30), fallback: aiPick,
      data: { uid: run.uid, story: run.story, stage: run.stage, doc: st.doc, source: doc!.source, urgent: !!st.urgent },
      certainty: st.doc === 'донесение' ? 'estimate' : 'fact',
    };
    s.pending.push(d);
    run.decision = d.id;
    return;
  }
  choose(s, run, aiPick, player ? 'deputy' : 'ai');
}

function pickAi(x: StoryCtx, st: StoryStage, opts: StoryOption[]): string {
  const want = st.ai?.(x);
  return opts.some((o) => o.id === want) ? want! : opts[0].id;
}

/** Применить вариант стадии и перейти дальше. */
function choose(s: GameState, run: StoryRun, optionId: string, by: 'player' | 'ai' | 'deputy'): string {
  const def = storyDef(run.story)!;
  const st = def.stages[run.stage];
  const x = makeCtx(s, run);
  const opt = st.options?.find((o) => o.id === optionId) ?? st.options?.[0];
  if (!opt) return '';
  run.picks.push({ stage: run.stage, option: opt.id, day: s.clock.day, by });
  const res = opt.apply?.(x);
  const result = typeof res === 'string' ? storyText(s, run, res) : '';
  const last = [...s.stories.docs].reverse().find((d) => d.uid === run.uid);
  const label = storyText(s, run, str(x, opt.label));
  if (last && last.choice === undefined) { last.choice = label; if (result) last.result = result; }
  if (by === 'deputy') news(s, 'national', `По поручению: ${label}`, result || `Аппарат выбрал вариант «${label}».`, { scope: run.country, importance: 1 });
  const next = opt.next === undefined ? nextOf(x, st.next) : nextOf(x, opt.next);
  goTo(s, run, next, opt.outcome ?? st.outcome ?? opt.id);
  return result;
}

/** Ответ игрока на развилку сюжета (из `resolveDecision`). */
export function resolveStoryDecision(s: GameState, d: Decision, option: string, auto: boolean): string {
  const run = s.stories.active.find((r) => r.uid === d.data?.uid);
  if (!run) return '';
  run.decision = undefined;
  return choose(s, run, option, auto ? 'deputy' : 'player');
}

/** Документы сюжетов, видимые стране за промежуток (для сводки хода и раздела «Сюжеты»). */
export function storyDocs(s: GameState, country: CountryId, from: Day, to: Day = Infinity): StoryDoc[] {
  return s.stories.docs.filter((d) => d.day > from && d.day <= to && (d.country === country || d.public));
}

/** Название сюжета по идентификатору. */
export const storyTitle = (id: string) => storyDef(id)?.title ?? id;

