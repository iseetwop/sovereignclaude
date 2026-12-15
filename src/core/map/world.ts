/**
 * Статическая карта: провинции, соседство, топология для отрисовки.
 * Ядро не загружает файл само — данные передаются через initWorld (браузер: fetch, тесты: fs).
 */
import type { ProvinceId, StaticProvince } from '../types';
import { greatCircleKm } from './projection';
import { CITIES, cityNameAt } from '../content';
import { REGIONS } from '../content';
import { unitName, START_YEAR, eraGeneration } from '../content';

export interface WorldData {
  version: number;
  width: number;
  height: number;
  /** геометрия провинций — только для инструментов разработки (data/world-topology.json); в игру не входит */
  topology?: any;
  provinces: StaticProvince[];
}

let world: WorldData | null = null;
let namesYear = '';
let names: string[] = [];

export function initWorld(data: WorldData): void {
  world = data;
  namesYear = '';
}

export function getWorld(): WorldData {
  if (!world) throw new Error('Карта не загружена: вызовите initWorld()');
  return world;
}

export const prov = (id: ProvinceId): StaticProvince => getWorld().provinces[id];
export const provCount = () => getWorld().provinces.length;

/** Расстояние между опорными точками провинций, км. */
export function provDistance(a: ProvinceId, b: ProvinceId): number {
  const pa = prov(a), pb = prov(b);
  return greatCircleKm(pa.lat, pa.lon, pb.lat, pb.lon);
}

const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
const COMPASS = ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад'];

/**
 * Имена провинций на год сценария: крупнейший существовавший город, иначе историческая область,
 * иначе «<гео-единица> (<сторона света>)». Дубликаты нумеруются.
 */
export function provinceNames(year: number = START_YEAR): string[] {
  const key = `${year}:${eraGeneration()}`;
  if (key === namesYear) return names;
  const w = getWorld();
  const raw: string[] = [];
  const geoCenter = new Map<string, [number, number, number]>();
  for (const p of w.provinces) {
    const c = geoCenter.get(p.g) ?? [0, 0, 0];
    c[0] += p.lat; c[1] += p.lon; c[2]++;
    geoCenter.set(p.g, c);
  }
  for (const p of w.provinces) {
    let name: string | null = null;
    for (const ci of p.cities) {
      const n = cityNameAt(CITIES[ci], year);
      if (n) { name = n; break; }
    }
    if (!name) {
      for (const ri of p.regs) {
        const r = REGIONS[ri];
        if ((r[4] === undefined || r[4] <= year) && (r[5] === undefined || r[5] >= year)) { name = r[0]; break; }
      }
    }
    if (!name) {
      const c = geoCenter.get(p.g)!;
      const dLat = p.lat - c[0] / c[2], dLon = p.lon - c[1] / c[2];
      const ang = Math.atan2(dLon, dLat);
      const idx = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
      name = `${unitName(p.g)} (${COMPASS[idx]})`;
    }
    raw.push(name);
  }
  const seen = new Map<string, number>();
  names = raw.map((n) => {
    const k = seen.get(n) ?? 0;
    seen.set(n, k + 1);
    return k === 0 ? n : `${n}${ROMAN[Math.min(k, 9)] || ` ${k + 1}`}`;
  });
  namesYear = key;
  return names;
}

/** Все соседи: суша и морские переходы. */
export function allNeighbors(id: ProvinceId): { id: ProvinceId; sea: boolean }[] {
  const p = prov(id);
  return [...p.nb.map((n) => ({ id: n, sea: false })), ...p.sea.map((n) => ({ id: n, sea: true }))];
}

/** Главный город провинции в году (для узлов торговли и столиц). */
export function mainCity(id: ProvinceId, year: number): { idx: number; name: string; pop: number } | null {
  for (const ci of prov(id).cities) {
    const n = cityNameAt(CITIES[ci], year);
    if (n) return { idx: ci, name: n, pop: CITIES[ci][4] };
  }
  return null;
}

/** Провинция, где находится город (по названию на любом языке справочника). */
export function provinceOfCity(name: string): ProvinceId | null {
  const w = getWorld();
  for (const p of w.provinces) for (const ci of p.cities) if (CITIES[ci][0] === name) return p.id;
  for (const p of w.provinces) for (const ci of p.cities) {
    const hist = CITIES[ci][6];
    if (hist && hist.split('|').some((h) => h.slice(h.indexOf(':') + 1) === name)) return p.id;
  }
  return null;
}
