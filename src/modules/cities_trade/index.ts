/**
 * DLC «Города и торговые пути» (cities_trade).
 * Города — узлы сети (население, порт, столица). Морские торговые пути связывают макрорегионы
 * и проходят через узкие места (проливы и каналы). Контроль узкого места даёт транзитные сборы
 * и возможность перекрыть путь; перебои бьют по росту и ценам зависимых стран.
 */
import type { Country, CountryId, GameState, ProvinceId } from '../../core/types';
import type { ModuleDef, ActionResult } from '../../core/modules';
import type { MacroRegion } from '../../core/content';
import { getWorld, prov, provinceNames, mainCity } from '../../core/map/world';
import { CITIES, cityNameAt, START_YEAR } from '../../core/content';
import { opennessEff } from '../../core/systems/economy';
import { addOpinion, news, isPlayer, living, ownedProvs, atWar, nextId, chronicle, clamp } from '../../core/state';
import { addOrder } from '../../core/actions';
import { rand } from '../../core/rng';
import { money, pct } from '../../core/format';

export interface Chokepoint { id: string; name: string; lat: number; lon: number; baseFee: number; tollFree: boolean }
export interface Route { id: string; name: string; a: MacroRegion[]; b: MacroRegion[]; via: string[]; share: number }

export const CHOKEPOINTS: Chokepoint[] = [
  { id: 'suez', name: 'Суэцкий канал', lat: 30.6, lon: 32.3, baseFee: 9, tollFree: false },
  { id: 'panama', name: 'Панамский канал', lat: 9.1, lon: -79.7, baseFee: 5, tollFree: false },
  { id: 'malacca', name: 'Малаккский пролив', lat: 1.4, lon: 103.8, baseFee: 0, tollFree: true },
  { id: 'hormuz', name: 'Ормузский пролив', lat: 26.4, lon: 56.3, baseFee: 0, tollFree: true },
  { id: 'bosporus', name: 'Босфор и Дарданеллы', lat: 41.1, lon: 29.0, baseFee: 0, tollFree: true },
  { id: 'gibraltar', name: 'Гибралтарский пролив', lat: 36.1, lon: -5.4, baseFee: 0, tollFree: true },
  { id: 'babelmandeb', name: 'Баб-эль-Мандебский пролив', lat: 12.7, lon: 43.4, baseFee: 0, tollFree: true },
  { id: 'danish', name: 'Датские проливы', lat: 55.7, lon: 12.6, baseFee: 0, tollFree: true },
  { id: 'taiwan', name: 'Тайваньский пролив', lat: 24.5, lon: 119.5, baseFee: 0, tollFree: true },
];

const EUR: MacroRegion[] = ['weur', 'neur', 'seur', 'ceur', 'eeur'];
const ASIA: MacroRegion[] = ['china', 'korea', 'japan', 'seasia', 'sasia'];
const GULF: MacroRegion[] = ['arab', 'iran'];
export const ROUTES: Route[] = [
  { id: 'eu_asia', name: 'Европа — Азия через Суэц', a: EUR, b: ASIA, via: ['babelmandeb', 'suez', 'malacca'], share: 0.12 },
  { id: 'gulf_asia', name: 'Нефть Залива — Азия', a: GULF, b: ASIA, via: ['hormuz', 'malacca'], share: 0.09 },
  { id: 'gulf_eu', name: 'Нефть Залива — Европа', a: GULF, b: EUR, via: ['hormuz', 'babelmandeb', 'suez'], share: 0.04 },
  { id: 'transpacific', name: 'Транстихоокеанский путь', a: ['nam'], b: ['china', 'korea', 'japan', 'seasia'], via: ['taiwan'], share: 0.13 },
  { id: 'us_asia_panama', name: 'Восточное побережье США — Азия', a: ['nam', 'carib'], b: ['china', 'korea', 'japan'], via: ['panama'], share: 0.05 },
  { id: 'black_sea', name: 'Черноморский путь', a: ['eeur', 'cauc'], b: ['seur', 'egypt', 'levant', 'maghreb'], via: ['bosporus'], share: 0.03 },
  { id: 'baltic', name: 'Балтийский путь', a: ['neur', 'eeur'], b: ['weur'], via: ['danish'], share: 0.03 },
  { id: 'med_atlantic', name: 'Средиземноморье — Атлантика', a: ['seur', 'maghreb', 'egypt', 'levant', 'anat'], b: ['nam', 'weur', 'soam', 'wafr'], via: ['gibraltar'], share: 0.05 },
  { id: 'east_asia_sea', name: 'Внутренние моря Восточной Азии', a: ['china'], b: ['japan', 'korea', 'seasia'], via: ['taiwan'], share: 0.06 },
];

export interface CTData {
  /** провинция узкого места */
  cp: Record<string, ProvinceId>;
  /** ставка сбора: множитель базовой (1 — обычная) */
  fees: Record<string, number>;
  /** перекрыто контролёром */
  closed: Record<string, boolean>;
  /** перебои по пути: до какого дня и почему */
  disrupted: Record<string, { until: number; reason: string }>;
}
const data = (s: GameState): CTData => s.modules.cities_trade.data as CTData;

function nearestProvince(lat: number, lon: number): ProvinceId {
  let best = 0, bd = Infinity;
  for (const p of getWorld().provinces) {
    const d = (p.lat - lat) ** 2 + ((p.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bd) { bd = d; best = p.id; }
  }
  return best;
}

/** Состояние узкого места: кто контролирует, открыт ли. */
export function chokeStatus(s: GameState, id: string): { ctrl: CountryId | null; open: boolean; reason: string } {
  const d = data(s);
  const p = d.cp[id];
  const ctrl = s.provinces[p]?.c ?? null;
  if (d.closed[id]) return { ctrl, open: false, reason: `перекрыт по решению страны ${ctrl ? s.countries[ctrl]?.name : ''}` };
  return { ctrl, open: true, reason: '' };
}

export function routeStatus(s: GameState, r: Route): { open: boolean; reason: string } {
  const d = data(s);
  const dis = d.disrupted[r.id];
  if (dis && dis.until > s.clock.day) return { open: false, reason: dis.reason };
  for (const v of r.via) {
    const st = chokeStatus(s, v);
    if (!st.open) return { open: false, reason: `${CHOKEPOINTS.find((c) => c.id === v)?.name}: ${st.reason}` };
  }
  return { open: true, reason: '' };
}

/** Зависимость страны от пути: доля мировой торговли × открытость экономики. */
export function routeDependency(c: Country, r: Route): number {
  const mr = prov(c.capital).mr;
  if (!r.a.includes(mr) && !r.b.includes(mr)) return 0;
  return r.share * Math.min(1.5, opennessEff(c)) * 2;
}

/** Транзитный доход контролёра узкого места, млрд $/год. */
export function transitIncome(s: GameState, cpId: string): number {
  const cp = CHOKEPOINTS.find((x) => x.id === cpId)!;
  const d = data(s);
  if (d.closed[cpId]) return 0;
  const f = d.fees[cpId] ?? (cp.tollFree ? 0 : 1);
  const traffic = ROUTES.filter((r) => r.via.includes(cpId) && routeStatus(s, r).open).reduce((a, r) => a + r.share, 0) / Math.max(1e-6, ROUTES.filter((r) => r.via.includes(cpId)).reduce((a, r) => a + r.share, 0));
  const base = cp.tollFree ? 2 : cp.baseFee;
  const diversion = 1 / (1 + 0.6 * Math.max(0, f - 1));
  return base * f * traffic * diversion;
}

export interface CityNode { name: string; prov: ProvinceId; pop: number; port: boolean; capital: boolean; hist: string | null }
export function citiesOf(s: GameState, c: Country): CityNode[] {
  const out: CityNode[] = [];
  for (const p of ownedProvs(s, c.id)) {
    for (const ci of prov(p).cities) {
      const row = CITIES[ci];
      const name = cityNameAt(row, START_YEAR);
      if (!name) continue;
      out.push({ name, prov: p, pop: row[4] * 1000, port: !!prov(p).coast, capital: p === c.capital && mainCity(p, START_YEAR)?.idx === ci, hist: row[6] ?? null });
    }
  }
  return out.sort((a, b) => b.pop - a.pop);
}

const ok = (message: string, orderId?: string): ActionResult => ({ ok: true, message, orderId });
const fail = (message: string): ActionResult => ({ ok: false, message });

export const citiesTrade: ModuleDef = {
  id: 'cities_trade', name: 'Города и торговые пути', version: '1.0.0', engine: '2.0.0',
  desc: 'Города как узлы, морские торговые пути через проливы и каналы, транзитные сборы, блокады и перебои, порты.',
  init: () => {
    const cp: Record<string, ProvinceId> = {};
    for (const c of CHOKEPOINTS) cp[c.id] = nearestProvince(c.lat, c.lon);
    return { cp, fees: {}, closed: {}, disrupted: {} } as CTData;
  },
  validate: (d) => (d && d.cp && d.fees && d.closed && d.disrupted ? null : 'повреждены данные торговых путей'),
  annualFlows: (s, c) => {
    let income = 0;
    for (const cp of CHOKEPOINTS) if (chokeStatus(s, cp.id).ctrl === c.id) income += transitIncome(s, cp.id);
    return income > 0 ? { rev: { transit: income } } : null;
  },
  growthFactors: (s, c) => {
    let loss = 0;
    const why: string[] = [];
    for (const r of ROUTES) {
      const st = routeStatus(s, r);
      if (st.open) continue;
      const dep = routeDependency(c, r);
      if (dep > 0) { loss += dep * 0.25; why.push(r.name); }
    }
    return loss > 0 ? [{ label: `Перебои на торговых путях (${why.join(', ')})`, value: -loss }] : null;
  },
  inflationFactors: (s, c) => {
    let v = 0;
    for (const r of ROUTES) if (!routeStatus(s, r).open) v += routeDependency(c, r) * 0.2;
    return v > 0 ? [{ label: 'Перебои в поставках', value: v }] : null;
  },
  daily: (s) => {
    // Война контролёра с соседями по пути может прервать судоходство
    const d = data(s);
    if (s.clock.day % 30 !== 0) return;
    // Атаки на судоходство в Красном море при нестабильности региона
    const yem = s.countries.YEM;
    const tension = yem && yem.exists ? (100 - yem.stability) / 100 : 0;
    const regionWar = ['ISR', 'IRN', 'YEM', 'SAU'].some((x) => s.countries[x] && s.wars.some((w) => w.status === 'active' && (w.attackers.members.includes(x) || w.defenders.members.includes(x))));
    const p = tension * 0.03 + (regionWar ? 0.15 : 0);
    if (rand(s) < p && !(d.disrupted.eu_asia?.until > s.clock.day)) {
      const until = s.clock.day + 60 + Math.floor(rand(s) * 120);
      d.disrupted.eu_asia = { until, reason: 'атаки на суда в Красном море' };
      d.disrupted.gulf_eu = { until, reason: 'атаки на суда в Красном море' };
      news(s, 'economic', 'Атаки на суда в Красном море', 'Судоходные компании уводят суда вокруг Африки: путь Европа — Азия удлиняется, фрахт дорожает.', { importance: 2 });
    }
    for (const cp of CHOKEPOINTS) {
      const st = chokeStatus(s, cp.id);
      // Война контролёра с крупным пользователем пути — перебои
      if (st.ctrl && living(s).some((x) => x.eco.gdp > 1000 && atWar(s, x.id, st.ctrl!))) {
        for (const r of ROUTES) if (r.via.includes(cp.id) && !(d.disrupted[r.id]?.until > s.clock.day)) d.disrupted[r.id] = { until: s.clock.day + 31, reason: `боевые действия у пролива: ${cp.name}` };
      }
    }
  },
  actions: {
    ct_fee: (s, a) => {
      const me = s.player.country;
      const cp = CHOKEPOINTS.find((x) => x.id === a.id);
      if (!cp) return fail('Нет такого узкого места.');
      if (chokeStatus(s, cp.id).ctrl !== me) return fail('Мы не контролируем этот проход.');
      const f = clamp(Number(a.fee), 0, 3);
      data(s).fees[cp.id] = f;
      if (cp.tollFree && f > 0) {
        for (const r of ROUTES.filter((x) => x.via.includes(cp.id))) for (const c of living(s)) if (routeDependency(c, r) > 0 && c.id !== me) addOpinion(s, c.id, me, -8, `toll:${cp.id}`, 720);
        s.countries[me].reputation = clamp(s.countries[me].reputation - 4, 0, 100);
      }
      const o = addOrder(s, 'trade', `Транзитный сбор: ${cp.name}`, cp.tollFree ? (f > 0 ? `Введён сбор (×${f.toFixed(1)}) в нарушение режима свободного прохода` : 'Свободный проход') : `Ставка ×${f.toFixed(2)} от обычной`, 'done');
      return ok(`Ожидаемый доход: ${money(transitIncome(s, cp.id))} в год`, o.id);
    },
    ct_close: (s, a) => {
      const me = s.player.country;
      const cp = CHOKEPOINTS.find((x) => x.id === a.id);
      if (!cp) return fail('Нет такого узкого места.');
      if (chokeStatus(s, cp.id).ctrl !== me) return fail('Мы не контролируем этот проход.');
      const close = !!a.close;
      data(s).closed[cp.id] = close;
      if (close) {
        for (const c of living(s)) {
          if (c.id === me) continue;
          const dep = ROUTES.filter((r) => r.via.includes(cp.id)).reduce((x, r) => x + routeDependency(c, r), 0);
          if (dep > 0) addOpinion(s, c.id, me, -Math.min(40, 10 + dep * 200), `blockade:${cp.id}`, 1825);
        }
        s.countries[me].reputation = clamp(s.countries[me].reputation - 10, 0, 100);
        news(s, 'world', `${s.countries[me].name} перекрывает ${cp.name}`, 'Судоходство остановлено; мировые цены растут, зависимые страны в ярости.', { importance: 3, scope: me });
        chronicle(s, `Перекрыт ${cp.name}`, 'trade', me);
      } else news(s, 'world', `${cp.name} снова открыт`, 'Судоходство возобновляется.', { importance: 2, scope: me });
      const o = addOrder(s, 'trade', `${close ? 'Перекрытие' : 'Открытие'}: ${cp.name}`, close ? 'Блокада пути' : 'Свободный проход восстановлен', 'done');
      return ok(close ? 'Проход перекрыт' : 'Проход открыт', o.id);
    },
  },
};
export { provinceNames, nextId, pct, isPlayer };
