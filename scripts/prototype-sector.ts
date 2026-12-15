/**
 * Прототип схемы участка (этап 0, docs/DESIGN.md §11): строит SVG-схему участка фронта
 * из настоящих данных игры и открытых геоданных Natural Earth (общественное достояние).
 *
 * Что берётся из игры: границы государств и местность провинций из стартового состояния
 * 1 января 2026 г. (newGame); в режиме control: 'game' — также линия фактического контроля.
 * Что берётся из Natural Earth (1:10m): реки (`ne_10m_rivers_lake_centerlines`,
 * `ne_10m_rivers_europe`) и населённые пункты с русскими названиями (`ne_10m_populated_places`).
 * Водохранилища не рисуются: Каховское осушено в 2023 г., а в наборе оно ещё есть.
 *
 * Находка этапа 0: расчётные провинции игры слишком крупные — в стартовом состоянии
 * Запорожье и Краматорск числятся под контролем России. Поэтому для макетов взято направление, где фронт
 * идёт по Днепру (control: { river: 'Dnipro' }), а точная линия контроля — задача этапа 2 (регионы).
 *
 * Запуск:
 *   npx tsx scripts/prototype-sector.ts <каталог с geojson Natural Earth> docs/mockups/assets
 * Файлы geojson скачиваются из репозитория nvkelso/natural-earth-vector (каталог geojson/).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { feature, mesh } from 'topojson-client';
import polygonClipping from 'polygon-clipping';
import { initWorld, getWorld } from '../src/core/map/world';
import { project, kmPerUnit } from '../src/core/map/projection';
import { newGame } from '../src/core/scenario';
import '../src/modules';
import '../src/content/eras';
import type { GameState } from '../src/core/types';

type Pt = [number, number];
interface Box { lon0: number; lat0: number; lon1: number; lat1: number }
interface Arrow { from: Pt; to: Pt; kind: 'enemy' | 'plan' | 'feint'; label?: string }
interface Note { at: Pt; text: string; color?: string }
/** Населённый пункт, которого нет в Natural Earth 1:10m; координаты приблизительные (для макета). */
interface Place { name: string; lon: number; lat: number; peak?: boolean }
interface Opts {
  width: number; arrows: Arrow[]; minPop: number; showLabels: boolean; title: string;
  /** Линия контроля: из провинций игры или по руслу реки Natural Earth (там, где фронт идёт по реке). */
  control: 'game' | { river: string } | { line: Pt[] };
  /** Замена современных названий Natural Earth названиями эпохи. */
  rename?: Record<string, string>;
  notes?: Note[];
  extraPlaces?: Place[];
}

const [neDir, outDir] = process.argv.slice(2);
if (!neDir || !outDir) {
  console.error('Использование: npx tsx scripts/prototype-sector.ts <каталог Natural Earth> <каталог вывода>');
  process.exit(1);
}

initWorld({
  ...JSON.parse(readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8')),
  topology: JSON.parse(readFileSync(new URL('../data/world-topology.json', import.meta.url), 'utf8')).topology,
});
const state: GameState = newGame({ country: 'UKR', mode: 'realistic', seed: 7, modules: [], era: 'modern2026' });
const world = getWorld();
const topo = world.topology;
const obj = topo.objects.p;

const rivers = [
  ...JSON.parse(readFileSync(join(neDir, 'ne_10m_rivers_lake_centerlines.geojson'), 'utf8')).features,
  ...JSON.parse(readFileSync(join(neDir, 'ne_10m_rivers_europe.geojson'), 'utf8')).features,
];
const places = JSON.parse(readFileSync(join(neDir, 'ne_10m_populated_places.geojson'), 'utf8')).features;

// Суша 1:10m (world-atlas, Natural Earth): береговая линия точнее, чем у провинций игры (1:50m).
const require = createRequire(import.meta.url);
const land10: any = require('world-atlas/land-10m.json');
const landFc: any = feature(land10, land10.objects.land);
const landPolys: number[][][][] = [];
for (const f of landFc.type === 'FeatureCollection' ? landFc.features : [landFc]) {
  const g = f.geometry;
  if (g.type === 'Polygon') landPolys.push(g.coordinates);
  else if (g.type === 'MultiPolygon') landPolys.push(...g.coordinates);
}

function render(box: Box, o: Opts): string {
  const [x0, y0] = project(box.lon0, box.lat1);
  const [x1, y1] = project(box.lon1, box.lat0);
  const k = o.width / (x1 - x0);
  const H = Math.round((y1 - y0) * k);
  const W = o.width;
  const px = (x: number, y: number): Pt => [+((x - x0) * k).toFixed(1), +((y - y0) * k).toFixed(1)];
  const ll = (lon: number, lat: number): Pt => { const [x, y] = project(lon, lat); return px(x, y); };
  /** Путь по точкам с отбрасыванием точек ближе 1,2 px к предыдущей (схеме не нужна лишняя точность). */
  const thin = (pts: Pt[]): Pt[] => {
    const res: Pt[] = [];
    for (const q of pts) {
      const last = res[res.length - 1];
      if (!last || Math.abs(q[0] - last[0]) + Math.abs(q[1] - last[1]) > 1.2) res.push(q);
    }
    if (pts.length && res[res.length - 1] !== pts[pts.length - 1]) res.push(pts[pts.length - 1]);
    return res;
  };
  const near = ([x, y]: Pt) => x > -60 && x < W + 60 && y > -60 && y < H + 60;
  const ringPath = (ring: number[][]) => {
    const pts = thin(ring.map(([x, y]) => px(x, y)));
    return pts.length < 3 ? '' : pts.map((q, i) => `${i ? 'L' : 'M'}${q[0]} ${q[1]}`).join('') + 'Z';
  };
  /** Линия, обрезанная до окрестности схемы: остаются только участки рядом с видимой областью. */
  const linePath = (line: number[][], proj: (p: number[]) => Pt) => {
    let d = '';
    let run: Pt[] = [];
    const flush = () => { const t = thin(run); if (t.length > 1) d += t.map((q, i) => `${i ? 'L' : 'M'}${q[0]} ${q[1]}`).join(''); run = []; };
    for (const p of line) { const q = proj(p); if (near(q)) run.push(q); else flush(); }
    flush();
    return d;
  };
  const inBox = (lon: number, lat: number, pad = 0.6) =>
    lon > box.lon0 - pad && lon < box.lon1 + pad && lat > box.lat0 - pad && lat < box.lat1 + pad;

  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, system-ui, sans-serif">`);
  out.push(`<title>${o.title}</title>`);
  out.push(`<defs>
  <clipPath id="clip"><rect width="${W}" height="${H}"/></clipPath>
  <pattern id="occ" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="rgba(208,97,79,0.10)"/><line x1="0" y1="0" x2="0" y2="7" stroke="rgba(208,97,79,0.45)" stroke-width="1.6"/></pattern>
  <marker id="ah-enemy" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#e0715e"/></marker>
  <marker id="ah-plan" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#e2c27f"/></marker>
  <marker id="ah-feint" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#9fb6d4"/></marker>
</defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="#0e2238"/>`);
  out.push(`<g clip-path="url(#clip)">`);

  // Суша: обрезка 1:10m по рамке схемы.
  const pad = 0.3;
  const rect = [[[box.lon0 - pad, box.lat0 - pad], [box.lon1 + pad, box.lat0 - pad], [box.lon1 + pad, box.lat1 + pad], [box.lon0 - pad, box.lat1 + pad], [box.lon0 - pad, box.lat0 - pad]]];
  const nearPolys = landPolys.filter((poly) => poly[0].some(([lon, lat]) => inBox(lon, lat, 3)));
  const clipped = polygonClipping.intersection(nearPolys as any, rect as any) as number[][][][];
  const llRing = (ring: number[][]) => {
    const pts = thin(ring.map(([lon, lat]) => ll(lon, lat)));
    return pts.length < 3 ? '' : pts.map((q, i) => `${i ? 'L' : 'M'}${q[0]} ${q[1]}`).join('') + 'Z';
  };
  const landD = clipped.map((poly) => poly.map(llRing).join('')).join('');
  out.push(`<path d="${landD}" fill="#1e2a3d" stroke="#5b7a99" stroke-width="1.1" fill-rule="evenodd"/>`);

  // Занятая территория по данным игры — штриховкой (только в режиме control: 'game').
  if (o.control === 'game') {
    const fc: any = feature(topo, obj);
    out.push(`<clipPath id="landclip"><path d="${landD}" fill-rule="evenodd"/></clipPath><g clip-path="url(#landclip)">`);
    for (const f of fc.features) {
      const sp = world.provinces[Number(f.id)];
      const ps = state.provinces[sp.id];
      if (!inBox(sp.lon, sp.lat, 1.2) || !ps.o || !ps.c || ps.o === ps.c) continue;
      const polys: number[][][][] = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      const d = polys.map((poly) => poly.map(ringPath).join('')).join('');
      if (d) out.push(`<path d="${d}" fill="url(#occ)"/>`);
    }
    out.push('</g>');
  }

  // Реки
  for (const f of rivers) {
    const g = f.geometry;
    if (!g) continue;
    const lines: number[][][] = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
    if (!lines.some((l) => l.some(([lon, lat]) => inBox(lon, lat, 0.2)))) continue;
    const rank = Number(f.properties.scalerank ?? 10);
    const w = rank <= 4 ? 2.6 : rank <= 7 ? 1.7 : 0.9;
    for (const l of lines) out.push(`<path d="${linePath(l, ([lon, lat]) => ll(lon, lat))}" fill="none" stroke="#3f6d96" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`);
  }

  // Границы государств и линия фронта
  const owner = (g: any) => state.provinces[Number(g.id)].o;
  const ctrl = (g: any) => state.provinces[Number(g.id)].c;
  const borders: any = mesh(topo, obj, (a: any, b: any) => a !== b && owner(a) !== owner(b));
  const front: any = mesh(topo, obj, (a: any, b: any) => {
    const ca = ctrl(a), cb = ctrl(b);
    return a !== b && ca !== cb && (ca === 'RUS' || ca === 'UKR') && (cb === 'RUS' || cb === 'UKR');
  });
  const meshPath = (m: any) => m.coordinates.map((l: number[][]) => linePath(l, ([x, y]) => px(x, y))).join('');
  out.push(`<path d="${meshPath(borders)}" fill="none" stroke="#c9c2b0" stroke-width="1.2" stroke-dasharray="5 3" opacity="0.75"/>`);
  let frontD = '';
  if (o.control === 'game') frontD = meshPath(front);
  else if ('line' in o.control) frontD = linePath(o.control.line, ([lon, lat]) => ll(lon, lat));
  else {
    const name = o.control.river;
    for (const f of rivers) {
      if (f.properties.name !== name || !f.geometry) continue;
      const lines: number[][][] = f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates];
      for (const l of lines) frontD += linePath(l, ([lon, lat]) => ll(lon, lat));
    }
  }
  out.push(`<path d="${frontD}" fill="none" stroke="#d0614f" stroke-width="9" opacity="0.22" stroke-linejoin="round" stroke-linecap="round"/>`);
  out.push(`<path d="${frontD}" fill="none" stroke="#e0715e" stroke-width="2.2" stroke-dasharray="${o.control === 'game' ? '' : '10 4'}" stroke-linejoin="round"/>`);
  for (const n of o.notes ?? []) {
    const [nx, ny] = ll(...n.at);
    out.push(`<text x="${nx}" y="${ny}" fill="${n.color ?? '#b3ab98'}" font-size="12" font-style="italic" paint-order="stroke" stroke="#0b1220" stroke-width="3">${n.text}</text>`);
  }

  // Стрелки операций
  for (const a of o.arrows) {
    const [ax, ay] = ll(...a.from), [bx, by] = ll(...a.to);
    const mx = (ax + bx) / 2 + (by - ay) * 0.12, my = (ay + by) / 2 - (bx - ax) * 0.12;
    const color = a.kind === 'enemy' ? '#e0715e' : a.kind === 'plan' ? '#e2c27f' : '#9fb6d4';
    const dash = a.kind === 'enemy' ? '' : ' stroke-dasharray="7 5"';
    out.push(`<path d="M${ax} ${ay}Q${mx.toFixed(1)} ${my.toFixed(1)} ${bx} ${by}" fill="none" stroke="${color}" stroke-width="3.2"${dash} marker-end="url(#ah-${a.kind})" stroke-linecap="round"/>`);
    if (a.label) out.push(`<text x="${(ax + 7).toFixed(1)}" y="${(ay + (by > ay ? -6 : 12)).toFixed(1)}" fill="${color}" font-size="12" font-weight="600" paint-order="stroke" stroke="#0b1220" stroke-width="3">${a.label}</text>`);
  }

  // Населённые пункты
  for (const f of places) {
    const p = f.properties;
    const [lon, lat] = f.geometry.coordinates;
    if (!inBox(lon, lat, 0) || !p.NAME_RU || (p.POP_MAX ?? 0) < o.minPop) continue;
    const [cx, cy] = ll(lon, lat);
    const r = p.POP_MAX > 700000 ? 5.5 : p.POP_MAX > 250000 ? 4.2 : 3.2;
    out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e8e1d0" stroke="#0b1220" stroke-width="1.4"/>`);
    if (o.showLabels) out.push(`<text x="${(cx + r + 3).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="#e8e1d0" font-size="${p.POP_MAX > 700000 ? 14 : 12}" font-weight="${p.POP_MAX > 700000 ? 600 : 500}" paint-order="stroke" stroke="#0b1220" stroke-width="3.2">${o.rename?.[p.NAME_RU] ?? p.NAME_RU}</text>`);
  }
  for (const p of o.extraPlaces ?? []) {
    if (!inBox(p.lon, p.lat, 0)) continue;
    const [cx, cy] = ll(p.lon, p.lat);
    if (p.peak) out.push(`<path d="M${cx} ${cy - 5}L${cx + 5} ${cy + 3}L${cx - 5} ${cy + 3}z" fill="#c9a45c" stroke="#0b1220" stroke-width="1.2"/>`);
    else out.push(`<circle cx="${cx}" cy="${cy}" r="2.8" fill="#e8e1d0" stroke="#0b1220" stroke-width="1.2"/>`);
    if (o.showLabels) out.push(`<text x="${(cx + 6).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="#d9d2c1" font-size="11.5" paint-order="stroke" stroke="#0b1220" stroke-width="3">${p.name}</text>`);
  }
  out.push(`</g>`);

  // Масштаб и север
  const midLat = (box.lat0 + box.lat1) / 2;
  const kmPerPx = kmPerUnit(midLat)[0] / k;
  const barKm = (W * kmPerPx) > 300 ? 50 : (W * kmPerPx) > 120 ? 20 : 10;
  const barPx = barKm / kmPerPx;
  out.push(`<g transform="translate(14 24)"><rect x="-6" y="-18" width="${(barPx + 52).toFixed(0)}" height="28" rx="4" fill="rgba(11,18,32,0.75)"/><line x1="0" y1="0" x2="${barPx.toFixed(1)}" y2="0" stroke="#e8e1d0" stroke-width="2"/><line x1="0" y1="-5" x2="0" y2="0" stroke="#e8e1d0" stroke-width="2"/><line x1="${barPx.toFixed(1)}" y1="-5" x2="${barPx.toFixed(1)}" y2="0" stroke="#e8e1d0" stroke-width="2"/><text x="${(barPx + 6).toFixed(1)}" y="4" fill="#e8e1d0" font-size="12">${barKm} км</text></g>`);
  out.push(`<g transform="translate(${(barPx + 84).toFixed(0)} 22)"><path d="M0 -12L6 6L0 2L-6 6z" fill="#e2c27f"/><text x="12" y="4" fill="#e2c27f" font-size="11">С</text></g>`);
  out.push(`<text x="${W - 8}" y="${H - 8}" fill="#9a937f" font-size="9" text-anchor="end" paint-order="stroke" stroke="#0b1220" stroke-width="3">${o.control === 'game' ? 'линия контроля — по данным игры, условно' : 'line' in o.control ? 'линия — приблизительно, для макета' : 'линия — по руслу реки'} · Natural Earth</text>`);
  out.push('</svg>');
  return out.join('\n');
}

mkdirSync(outDir, { recursive: true });

const KHERSON_TOWNS: Place[] = [
  { name: 'Олешки', lon: 32.72, lat: 46.62 },
  { name: 'Голая Пристань', lon: 32.52, lat: 46.52 },
  { name: 'Новая Каховка', lon: 33.35, lat: 46.755 },
  { name: 'Берислав', lon: 33.43, lat: 46.84 },
  { name: 'Каховка', lon: 33.48, lat: 46.81 },
];

// Обзор направления (макет 05): фронт идёт по Днепру — линию строим по руслу.
writeFileSync(join(outDir, 'sector-overview.svg'), render(
  { lon0: 31.9, lat0: 46.3, lon1: 35.0, lat1: 47.75 },
  {
    width: 340, arrows: [], minPop: 20000, showLabels: true, title: 'Херсонское направление: фронт по Днепру',
    control: { river: 'Dnipro' }, extraPlaces: KHERSON_TOWNS.filter((t) => ['Новая Каховка'].includes(t.name)),
    notes: [
      { at: [32.25, 47.2], text: 'правый берег — Украина', color: '#9fb6d4' },
      { at: [32.75, 46.5], text: 'левый берег — под контролем России', color: '#e0a395' },
    ],
  },
));

// Крупный план для эпизода (макет 07): условные стрелки над руслом Днепра восточнее Херсона.
writeFileSync(join(outDir, 'sector-episode.svg'), render(
  { lon0: 32.5, lat0: 46.47, lon1: 33.3, lat1: 46.93 },
  {
    width: 340, minPop: 10000, showLabels: true, title: 'Эпизод: оборона речного рубежа (условно)',
    control: { river: 'Dnipro' },
    notes: [
      { at: [32.86, 46.9], text: 'правый берег — Украина', color: '#9fb6d4' },
      { at: [32.53, 46.51], text: 'левый берег — под контролем России', color: '#e0a395' },
    ],
    arrows: [
      { from: [32.93, 46.58], to: [32.94, 46.675], kind: 'enemy', label: 'Противник' },
      { from: [33.16, 46.62], to: [33.15, 46.705], kind: 'enemy' },
      { from: [33.02, 46.85], to: [32.95, 46.705], kind: 'plan', label: 'Вариант А' },
      { from: [32.66, 46.8], to: [32.84, 46.73], kind: 'feint', label: 'Резерв' },
    ],
  },
));
// Эпоха 1936 (макеты 13–14): северный фронт войны Италии и Эфиопии, январь 1936 г.
// Линия — приблизительная, по общеизвестному положению сторон; уточняется на этапе 2.
const TIGRAY_1936: Place[] = [
  { name: 'Адуа', lon: 38.895, lat: 14.165 },
  { name: 'Абий-Адди', lon: 38.98, lat: 13.62 },
  { name: 'Хаузен', lon: 39.43, lat: 13.98 },
  { name: 'Амба-Арадам', lon: 39.53, lat: 13.33, peak: true },
  { name: 'Амба-Алаги', lon: 39.55, lat: 12.98, peak: true },
];
const FRONT_1936: Pt[] = [[38.4, 13.97], [38.75, 13.93], [39.05, 13.84], [39.25, 13.7], [39.37, 13.55], [39.45, 13.43], [39.65, 13.42], [40.0, 13.45]];
writeFileSync(join(outDir, 'sector-1936-tigray.svg'), render(
  { lon0: 38.45, lat0: 12.88, lon1: 39.95, lat1: 14.6 },
  {
    width: 340, minPop: 30000, showLabels: true, title: 'Северный фронт, январь 1936 г. (условно)',
    control: { line: FRONT_1936 }, extraPlaces: TIGRAY_1936, rename: { 'Адди-Грат': 'Адиграт' },
    notes: [
      { at: [39.12, 14.5], text: 'Эритрея — колония Италии', color: '#e0a395' },
      { at: [38.5, 14.04], text: 'занято Италией осенью 1935 г.', color: '#e0a395' },
      { at: [38.55, 13.2], text: 'Эфиопия', color: '#9fb6d4' },
    ],
    arrows: [
      { from: [39.47, 13.47], to: [39.52, 13.37], kind: 'enemy' },
      { from: [39.75, 13.6], to: [39.6, 13.38], kind: 'enemy' },
      { from: [38.95, 13.47], to: [39.36, 13.6], kind: 'plan', label: 'Вариант В' },
      { from: [39.6, 13.29], to: [39.6, 13.05], kind: 'feint', label: 'Вариант Б' },
    ],
  },
));
console.log('Готово:', outDir);
