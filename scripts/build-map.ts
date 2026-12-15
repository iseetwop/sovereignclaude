/**
 * Генератор карты провинций SOVEREIGN 2.0.
 * Вход: world-atlas (Natural Earth 1:50m), справочники src/content (гео, города, области).
 * Выход: src/data/world.json — квантованная TopoJSON-топология провинций и метаданные.
 *
 * Запуск: npm run map:build. Результат детерминирован (фиксированное зерно).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as topoClient from 'topojson-client';
import * as topoServer from 'topojson-server';
import * as topoSimplify from 'topojson-simplify';
import { Delaunay } from 'd3-delaunay';
import polygonClipping from 'polygon-clipping';
import { geoByKey, geoByCode, isDroppedGeoKey, type MacroRegion } from '../src/content/eras/modern2026/geo';
import { CITIES } from '../src/content/eras/modern2026/cities';
import { REGIONS } from '../src/content/eras/modern2026/regions';
import { MAP_W, LAT_MAX, LAT_MIN, project, unproject, kmPerUnit } from '../src/core/map/projection';
import { terrainAt, HABITABILITY, type Terrain } from '../src/content/terrain';

const require = createRequire(import.meta.url);
type Pt = [number, number];
type Ring = Pt[];
type Poly = Ring[];
type MultiPoly = Poly[];

// ---------- детерминированный ГПСЧ ----------
let seed = 20260101;
const rnd = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------- плотность провинций (радиус в единицах карты) ----------
// Порядок важен: срабатывает первая подходящая зона.
const ZONES: [number, number, number, number, number][] = [
  [-75, 58, -10, 84, 88], // Гренландия
  [-11, 35, 32, 61, 14], // ядро Европы
  [-25, 61, 45, 72, 27], // Северная Европа
  [-18, 31, 37, 38.5, 16], // Средиземноморье Африки
  [32, 41, 60, 61, 22], // Восточная Европа
  [26, 24, 63, 41, 18], // Анатолия, Кавказ, Левант, Иран
  [-17, 15, 40, 31, 42], // Сахара
  [36, 12, 60, 24, 32], // Аравия
  [-20, -36, 52, 15, 26], // Африка к югу от Сахары
  [60, 61, 180, 84, 78], // Сибирь (север)
  [60, 50, 180, 61, 48], // Сибирь (юг)
  [-180, 60, -168, 72, 70], // Чукотка за 180°
  [45, 35, 90, 50, 32], // Средняя Азия
  [66, 6, 92, 36, 18], // Индия
  [98, 20, 124, 42, 19], // Китай
  [124, 30, 146, 46, 15], // Корея, Япония
  [73, 27, 120, 53, 40], // Тибет, Синьцзян, Монголия
  [92, 0, 125, 20, 21], // Индокитай
  [94, -11, 160, 8, 24], // Индонезия, Филиппины, Новая Гвинея
  [-75, -15, -48, 4, 40], // Амазония
  [-75, -56, -62, -38, 36], // Патагония
  [-82, -40, -34, 13, 27], // Южная Америка
  [-120, 7, -60, 24.5, 18], // Мексика, Центр. Америка, Карибы
  [-130, 24.5, -60, 50, 27], // США и юг Канады
  [-170, 60, -52, 84, 75], // Север Канады, Аляска
  [-170, 50, -52, 60, 42], // Канада (юг тайги)
  [118, -32, 148, -19, 55], // глубинка Австралии
  [112, -48, 180, -10, 30], // Австралия, Новая Зеландия
];
const DEFAULT_R = 30;
function radiusAt(lon: number, lat: number): number {
  for (const [a, b, c, d, r] of ZONES) if (lon >= a && lon <= c && lat >= b && lat <= d) return r;
  return DEFAULT_R;
}

// ---------- геометрия ----------
function ringArea(r: Ring): number {
  let s = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return s / 2;
}
function polyArea(p: Poly): number {
  let s = Math.abs(ringArea(p[0]));
  for (let i = 1; i < p.length; i++) s -= Math.abs(ringArea(p[i]));
  return Math.max(0, s);
}
function pointInRing(x: number, y: number, r: Ring): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function pointInPoly(x: number, y: number, p: Poly): boolean {
  if (!pointInRing(x, y, p[0])) return false;
  for (let i = 1; i < p.length; i++) if (pointInRing(x, y, p[i])) return false;
  return true;
}
function bboxOf(mp: MultiPoly): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of mp) for (const [x, y] of p[0]) {
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}
function centroidOf(r: Ring): Pt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) return r[0];
  return [cx / (3 * a), cy / (3 * a)];
}
/** Внутренняя точка многоугольника: центроид, если внутри, иначе лучшая из сетки. */
function interiorPoint(p: Poly): Pt {
  const c = centroidOf(p[0]);
  if (pointInPoly(c[0], c[1], p)) return c;
  const [x0, y0, x1, y1] = bboxOf([p]);
  let best: Pt = p[0][0], bestD = -1;
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
    const x = x0 + ((x1 - x0) * i) / 12, y = y0 + ((y1 - y0) * j) / 12;
    if (!pointInPoly(x, y, p)) continue;
    let d = Infinity;
    for (const ring of p) for (const v of ring) d = Math.min(d, (v[0] - x) ** 2 + (v[1] - y) ** 2);
    if (d > bestD) { bestD = d; best = [x, y]; }
  }
  return best;
}
const r2 = (v: number) => Math.round(v * 100) / 100;


/** Разрезает многоугольник, кольца которого пересекают 180° меридиан, на западную и восточную части. */
function splitAntimeridian(poly: number[][][]): number[][][][] {
  const crosses = poly.some((ring) => ring.some((c, i) => i > 0 && Math.abs(c[0] - ring[i - 1][0]) > 180));
  if (!crosses) return [poly];
  const unwrapped = poly.map((ring) => ring.map(([lon, lat]) => [lon < 0 ? lon + 360 : lon, lat] as Pt));
  const west = polygonClipping.intersection(unwrapped as any, [[[0, -90], [180, -90], [180, 90], [0, 90], [0, -90]]] as any) as any as number[][][][];
  const east = polygonClipping.intersection(unwrapped as any, [[[180, -90], [360, -90], [360, 90], [180, 90], [180, -90]]] as any) as any as number[][][][];
  const eastShifted = east.map((p) => p.map((r) => r.map(([lon, lat]) => [lon - 360, lat])));
  return [...west, ...eastShifted];
}

// ---------- 1. загрузка и группировка по гео-кодам ----------
const world = require('world-atlas/countries-50m.json');
const fc = topoClient.feature(world, world.objects.countries) as any;
const geoPolys = new Map<string, MultiPoly>();
const unknown: string[] = [];
let antimeridianWarnings = 0;

for (const f of fc.features) {
  const key: string = f.properties.name;
  if (isDroppedGeoKey(key)) continue;
  const def = geoByKey(key);
  if (!def) { unknown.push(key); continue; }
  const code = def.code;
  const g = f.geometry;
  const polys: number[][][][] = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const out = geoPolys.get(code) ?? [];
  for (const rawPoly of polys) {
    for (const poly of splitAntimeridian(rawPoly)) {
      const rings: Poly = [];
      for (const ring of poly) {
        const pr: Ring = [];
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          if (i > 0 && Math.abs(lon - ring[i - 1][0]) > 180) antimeridianWarnings++;
          const cl = Math.max(LAT_MIN, Math.min(LAT_MAX, lat));
          const [x, y] = project(Math.max(-180, Math.min(180, lon)), cl);
          pr.push([r2(x), r2(y)]);
        }
        if (pr.length >= 4) rings.push(pr);
      }
      if (rings.length && polyArea(rings) > 0.02) out.push(rings);
    }
  }
  if (out.length) geoPolys.set(code, out);
}
if (unknown.length) {
  console.error('Неизвестные объекты world-atlas (добавьте в src/content/geo.ts):', unknown);
  process.exit(1);
}
console.log(`гео-единиц: ${geoPolys.size}; пересечений 180° внутри колец: ${antimeridianWarnings}`);

// ---------- 2. семена провинций ----------
interface Seed { x: number; y: number; r: number; }
const provinceFeatures: any[] = [];
const provMeta: { geo: string; x: number; y: number }[] = [];

const codes = [...geoPolys.keys()].sort();
for (const code of codes) {
  const mp = geoPolys.get(code)!;
  const [bx0, by0, bx1, by1] = bboxOf(mp);
  const seeds: Seed[] = [];
  const cell = 64;
  const grid = new Map<string, Seed[]>();
  const gk = (x: number, y: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  const tooClose = (x: number, y: number, r: number) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const arr = grid.get(`${cx + i},${cy + j}`);
      if (!arr) continue;
      for (const s of arr) {
        const need = (r + s.r) / 2;
        if ((s.x - x) ** 2 + (s.y - y) ** 2 < need * need) return true;
      }
    }
    return false;
  };
  const add = (x: number, y: number, r: number) => {
    const s = { x, y, r };
    seeds.push(s);
    const k = gk(x, y);
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(s);
  };
  const polyBoxes = mp.map((p) => bboxOf([p]));
  const inside = (x: number, y: number) => {
    for (let i = 0; i < mp.length; i++) {
      const b = polyBoxes[i];
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      if (pointInPoly(x, y, mp[i])) return true;
    }
    return false;
  };
  // пробные точки только внутри рамок частей (не всей рамки страны)
  let totalBoxArea = 0;
  for (const b of polyBoxes) totalBoxArea += (b[2] - b[0]) * (b[3] - b[1]);
  const nCand = Math.min(220000, Math.max(300, Math.round((totalBoxArea / (13 * 13)) * 5)));
  for (let k = 0; k < nCand; k++) {
    // выбор части пропорционально площади её рамки
    let t = rnd() * totalBoxArea, pi = 0;
    for (; pi < polyBoxes.length - 1; pi++) {
      const b = polyBoxes[pi];
      t -= (b[2] - b[0]) * (b[3] - b[1]);
      if (t <= 0) break;
    }
    const b = polyBoxes[pi];
    const x = b[0] + rnd() * (b[2] - b[0]);
    const y = b[1] + rnd() * (b[3] - b[1]);
    if (!pointInPoly(x, y, mp[pi])) continue;
    const [lon, lat] = unproject(x, y);
    const r = radiusAt(lon, lat);
    if (tooClose(x, y, r)) continue;
    add(x, y, r);
  }
  // острова и крупные части без семени
  for (const p of mp) {
    const [lon, lat] = unproject(...centroidOf(p[0]));
    const r = radiusAt(lon, lat);
    const area = polyArea(p);
    const has = seeds.some((s) => pointInPoly(s.x, s.y, p));
    if (!has && (area >= 0.35 * r * r || seeds.length === 0 && p === mp.reduce((a, q) => (polyArea(q) > polyArea(a) ? q : a)))) {
      const ip = interiorPoint(p);
      add(ip[0], ip[1], r);
    }
  }
  if (seeds.length === 0) {
    const biggest = mp.reduce((a, q) => (polyArea(q) > polyArea(a) ? q : a));
    const ip = interiorPoint(biggest);
    add(ip[0], ip[1], DEFAULT_R);
  }

  // ---------- 3. Вороной и обрезка по контуру ----------
  const pad = 50;
  const pts = seeds.map((s) => [s.x, s.y] as Pt);
  let cells: (Ring | null)[];
  if (seeds.length === 1) {
    cells = [[[bx0 - pad, by0 - pad], [bx1 + pad, by0 - pad], [bx1 + pad, by1 + pad], [bx0 - pad, by1 + pad], [bx0 - pad, by0 - pad]]];
  } else {
    const vor = Delaunay.from(pts).voronoi([bx0 - pad, by0 - pad, bx1 + pad, by1 + pad]);
    cells = pts.map((_, i) => (vor.cellPolygon(i) as Ring | null));
  }
  const parts: { mp: MultiPoly; seed: Seed }[] = [];
  for (let i = 0; i < seeds.length; i++) {
    const cellRing = cells[i];
    if (!cellRing) continue;
    const cb = bboxOf([[cellRing]]);
    const relevant = mp.filter((_, k) => {
      const b = polyBoxes[k];
      return !(b[2] < cb[0] || b[0] > cb[2] || b[3] < cb[1] || b[1] > cb[3]);
    });
    if (!relevant.length) continue;
    let res: MultiPoly;
    try {
      res = polygonClipping.intersection([cellRing] as any, relevant as any) as any;
    } catch (e) {
      console.warn('ошибка обрезки', code, i, (e as Error).message);
      continue;
    }
    const cleaned: MultiPoly = [];
    for (const poly of res) {
      const rings = poly.map((ring) => ring.map(([x, y]) => [r2(x), r2(y)] as Pt)).filter((ring) => ring.length >= 4);
      if (rings.length && polyArea(rings) > 0.01) cleaned.push(rings);
    }
    if (cleaned.length) parts.push({ mp: cleaned, seed: seeds[i] });
  }
  // упорядочим провинции гео-единицы с севера на юг, с запада на восток — стабильные ID
  parts.sort((a, b) => a.seed.y - b.seed.y || a.seed.x - b.seed.x);
  for (const p of parts) {
    const id = provinceFeatures.length;
    provinceFeatures.push({ type: 'Feature', id, properties: {}, geometry: { type: 'MultiPolygon', coordinates: p.mp } });
    provMeta.push({ geo: code, x: p.seed.x, y: p.seed.y });
  }
}
console.log(`провинций: ${provinceFeatures.length}`);

// ---------- 4. топология и упрощение ----------
let topo: any = topoServer.topology({ p: { type: 'FeatureCollection', features: provinceFeatures } as any });
topo = topoSimplify.presimplify(topo, topoSimplify.planarTriangleArea);
// маленькие замкнутые дуги (островки) не упрощаем, чтобы они не исчезли
for (const arc of topo.arcs as number[][][]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of arc) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  if (Math.hypot(x1 - x0, y1 - y0) < 5) for (const pt of arc) pt[2] = Infinity;
}
topo = topoSimplify.simplify(topo, 0.12);
const geoms = topo.objects.p.geometries;

// соседство по общим дугам
const neighbors: number[][] = topoClient.neighbors(geoms);
// дуги, используемые одной провинцией — побережье или внешняя граница
const arcUse = new Map<number, number>();
const walk = (arcs: any): void => {
  if (typeof arcs === 'number') { const k = arcs < 0 ? ~arcs : arcs; arcUse.set(k, (arcUse.get(k) ?? 0) + 1); }
  else for (const a of arcs) walk(a);
};
for (const g of geoms) walk(g.arcs);

// декодированная геометрия для метрик
const decoded: MultiPoly[] = geoms.map((g: any) => {
  const f = topoClient.feature(topo, g) as any;
  if (!f.geometry) return [];
  return f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
});

const coastal: boolean[] = geoms.map((g: any) => {
  let c = false;
  const w = (arcs: any): void => {
    if (typeof arcs === 'number') { if (arcUse.get(arcs < 0 ? ~arcs : arcs) === 1) c = true; }
    else for (const a of arcs) w(a);
  };
  w(g.arcs);
  return c;
});

// ---------- 5. морские переходы ----------
const SEA_LINK = 26; // ед. карты между ближайшими точками побережий
const coastPts: { id: number; x: number; y: number }[] = [];
decoded.forEach((mp, id) => {
  if (!coastal[id]) return;
  for (const poly of mp) for (const ring of poly) for (let i = 0; i < ring.length; i += 2) coastPts.push({ id, x: ring[i][0], y: ring[i][1] });
});
const sgrid = new Map<string, typeof coastPts>();
for (const p of coastPts) {
  const k = `${Math.floor(p.x / SEA_LINK)},${Math.floor(p.y / SEA_LINK)}`;
  (sgrid.get(k) ?? sgrid.set(k, []).get(k)!).push(p);
}
const seaPairs = new Map<string, number>();
for (const p of coastPts) {
  const cx = Math.floor(p.x / SEA_LINK), cy = Math.floor(p.y / SEA_LINK);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const arr = sgrid.get(`${cx + i},${cy + j}`);
    if (!arr) continue;
    for (const q of arr) {
      if (q.id <= p.id) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d > SEA_LINK) continue;
      const k = `${p.id},${q.id}`;
      const prev = seaPairs.get(k);
      if (prev === undefined || d < prev) seaPairs.set(k, d);
    }
  }
}
const seaLinks: number[][] = provinceFeatures.map(() => []);
for (const [k, d] of seaPairs) {
  const [a, b] = k.split(',').map(Number);
  if (neighbors[a].includes(b)) continue;
  if (d < 0.5) continue; // фактически касаются — сухопутная связь через узкую точку
  seaLinks[a].push(b); seaLinks[b].push(a);
}
// ограничим число морских связей у провинции (ближайшие), чтобы граф был разреженным
for (let a = 0; a < seaLinks.length; a++) {
  if (seaLinks[a].length > 6) {
    const da = (b: number) => seaPairs.get(a < b ? `${a},${b}` : `${b},${a}`) ?? 99;
    seaLinks[a].sort((x, y) => da(x) - da(y));
  }
}

// ---------- 6. метаданные: площадь, местность, города, области, население ----------
function macroRegion(code: string, lon: number, lat: number): MacroRegion {
  const def = geoByCode(code)!;
  let r = def.region;
  if (code === 'RUS' && (lon >= 60 || lon < -160)) r = 'sib';
  const european = ['weur', 'seur', 'neur', 'ceur', 'eeur'].includes(r);
  if (european && lon < -30) r = lat > 12 ? 'carib' : 'soam';
  if (european && lat < -5 && lon > 30) r = 'eafr';
  if (r !== 'oce' && (lon < -150 || (lon > 160 && lat < 0))) r = 'oce';
  if (code === 'CHL' && lon < -100) r = 'oce';
  return r;
}

const cityToProv = new Map<number, number>();
const provCities: number[][] = provinceFeatures.map(() => []);
const provBoxes = decoded.map((mp) => (mp.length ? bboxOf(mp) : [0, 0, 0, 0]));
CITIES.forEach((c, ci) => {
  const [x, y] = project(c[2], c[1]);
  let found = -1;
  for (let id = 0; id < decoded.length && found < 0; id++) {
    const b = provBoxes[id];
    if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    for (const poly of decoded[id]) if (pointInPoly(x, y, poly)) { found = id; break; }
  }
  if (found < 0) {
    // ближайшая провинция той же гео-единицы (прибрежные города вне упрощённого контура)
    let best = -1, bd = Infinity;
    provMeta.forEach((m, id) => {
      if (m.geo !== c[3]) return;
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < bd) { bd = d; best = id; }
    });
    if (best >= 0 && bd < 80) found = best;
  }
  if (found >= 0) { cityToProv.set(ci, found); provCities[found].push(ci); }
});
for (const list of provCities) list.sort((a, b) => CITIES[b][4] - CITIES[a][4]);

const provinces = provMeta.map((m, id) => {
  const [lon, lat] = unproject(m.x, m.y);
  const [kx, ky] = kmPerUnit(lat);
  let areaUnits = 0;
  for (const poly of decoded[id]) areaUnits += polyArea(poly);
  const terrain: Terrain = terrainAt(lon, lat);
  // ближайшие исторические области (до 4)
  const regs = REGIONS.map((r, ri) => {
    const d = haversine(lat, lon, r[1], r[2]);
    return { ri, d, ok: d <= r[3] };
  }).filter((r) => r.ok).sort((a, b) => a.d - b.d).slice(0, 4).map((r) => r.ri);
  return {
    id, g: m.geo, x: r2(m.x), y: r2(m.y), lon: Math.round(lon * 100) / 100, lat: Math.round(lat * 100) / 100,
    a: Math.round(areaUnits * kx * ky), t: terrain, coast: coastal[id] ? 1 : 0,
    nb: neighbors[id], sea: seaLinks[id].slice(0, 6), cities: provCities[id], regs,
    mr: macroRegion(m.geo, lon, lat), pop: 0,
  };
});

function haversine(la1: number, lo1: number, la2: number, lo2: number): number {
  const R = 6371, toR = Math.PI / 180;
  const dla = (la2 - la1) * toR, dlo = (lo2 - lo1) * toR;
  const a = Math.sin(dla / 2) ** 2 + Math.cos(la1 * toR) * Math.cos(la2 * toR) * Math.sin(dlo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// население 2026: городское — из справочника, сельское — по площади и пригодности местности
const byGeo = new Map<string, typeof provinces>();
for (const p of provinces) (byGeo.get(p.g) ?? byGeo.set(p.g, []).get(p.g)!).push(p);
for (const [code, list] of byGeo) {
  const def = geoByCode(code)!;
  const total = def.pop * 1e6;
  let urban = 0;
  for (const p of list) for (const ci of p.cities) urban += CITIES[ci][4] * 1000;
  const urbanCap = total * 0.85;
  const urbanScale = urban > urbanCap ? urbanCap / urban : 1;
  const rural = Math.max(0, total - urban * urbanScale);
  let w = 0;
  const weights = list.map((p) => {
    const ww = Math.max(1, p.a) * HABITABILITY[p.t] + 50;
    w += ww;
    return ww;
  });
  list.forEach((p, i) => {
    let u = 0;
    for (const ci of p.cities) u += CITIES[ci][4] * 1000 * urbanScale;
    p.pop = Math.round(u + (w > 0 ? (rural * weights[i]) / w : 0));
  });
}

// ---------- 7. запись ----------
const quantized: any = topoClient.quantize(topo, 1e5);
for (const g of quantized.objects.p.geometries) { delete g.properties; }
const head = {
  version: 1,
  generated: 'scripts/build-map.ts',
  source: 'Natural Earth 1:50m (world-atlas 2.0.2), проекция Миллера',
  width: MAP_W,
  height: Math.round(project(0, LAT_MIN)[1]),
};
// Игра текстовая (AGENTS.md, решение 10): в приложение входят только данные провинций.
// Геометрия нужна инструментам разработки (scripts/prototype-sector.ts) и лежит отдельно.
mkdirSync('public/data', { recursive: true });
mkdirSync('data', { recursive: true });
writeFileSync('public/data/world.json', JSON.stringify({ ...head, provinces }));
writeFileSync('data/world-topology.json', JSON.stringify({ ...head, topology: quantized }));
const size = readFileSync('public/data/world.json').length;
const landLinks = provinces.reduce((s, p) => s + p.nb.length, 0) / 2;
const seaCount = provinces.reduce((s, p) => s + p.sea.length, 0) / 2;
const unnamed = provinces.filter((p) => !p.cities.length && !p.regs.length).length;
console.log(`файл: ${(size / 1024).toFixed(0)} КБ; сухопутных связей ${landLinks}; морских ${seaCount}; городов привязано ${cityToProv.size}/${CITIES.length}; провинций без имени-кандидата ${unnamed}`);
const counts = [...byGeo.entries()].map(([g, l]) => `${g}:${l.length}`).sort((a, b) => Number(b.split(':')[1]) - Number(a.split(':')[1]));
console.log('крупнейшие:', counts.slice(0, 25).join(' '));
