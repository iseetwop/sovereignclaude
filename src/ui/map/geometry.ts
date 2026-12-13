/**
 * Геометрия карты для отрисовки: Path2D провинций, береговая линия, сетка для попадания курсором,
 * границы государств (пересчитываются при смене владельцев), места подписей.
 */
import { feature, mesh } from 'topojson-client';
import type { WorldData } from '../../core/map/world';
import type { GameState } from '../../core/types';
import { project } from '../../core/map/projection';

export interface MapGeo {
  paths: Path2D[];
  bbox: Float32Array;
  grid: Map<number, number[]>;
  cell: number;
  coast: Path2D;
  provBorders: Path2D;
  graticule: Path2D;
  width: number;
  height: number;
}

function ringsToPath(path: Path2D, coords: number[][][]) {
  for (const ring of coords) {
    if (!ring.length) continue;
    path.moveTo(ring[0][0], ring[0][1]);
    for (let i = 1; i < ring.length; i++) path.lineTo(ring[i][0], ring[i][1]);
    path.closePath();
  }
}
function linesToPath(path: Path2D, lines: number[][][]) {
  for (const l of lines) {
    if (!l.length) continue;
    path.moveTo(l[0][0], l[0][1]);
    for (let i = 1; i < l.length; i++) path.lineTo(l[i][0], l[i][1]);
  }
}

export function buildGeometry(w: WorldData): MapGeo {
  const topo = w.topology;
  const obj = topo.objects.p;
  const fc: any = feature(topo, obj);
  const n = w.provinces.length;
  const paths: Path2D[] = new Array(n);
  const bbox = new Float32Array(n * 4);
  const cell = 50;
  const grid = new Map<number, number[]>();
  for (const f of fc.features) {
    const id = Number(f.id);
    const p = new Path2D();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const polys: number[][][][] = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      ringsToPath(p, poly);
      for (const ring of poly) for (const [x, y] of ring) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    }
    paths[id] = p;
    bbox[id * 4] = x0; bbox[id * 4 + 1] = y0; bbox[id * 4 + 2] = x1; bbox[id * 4 + 3] = y1;
    for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) {
      for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) {
        const k = gx * 10000 + gy;
        let arr = grid.get(k);
        if (!arr) grid.set(k, (arr = []));
        arr.push(id);
      }
    }
  }
  const coast = new Path2D();
  linesToPath(coast, (mesh(topo, obj, (a: any, b: any) => a === b) as any).coordinates);
  const provBorders = new Path2D();
  linesToPath(provBorders, (mesh(topo, obj, (a: any, b: any) => a !== b) as any).coordinates);
  const graticule = new Path2D();
  for (let lon = -180; lon <= 180; lon += 15) {
    const [x, y0] = project(lon, 84), [, y1] = project(lon, -57);
    graticule.moveTo(x, y0); graticule.lineTo(x, y1);
  }
  for (let lat = -45; lat <= 75; lat += 15) {
    const [x0, y] = project(-180, lat), [x1] = project(180, lat);
    graticule.moveTo(x0, y); graticule.lineTo(x1, y);
  }
  return { paths, bbox, grid, cell, coast, provBorders, graticule, width: w.width, height: w.height };
}

/** Границы государств по владельцам (и линия фронта по фактическому контролю). */
export function ownerBorders(w: WorldData, s: GameState): { borders: Path2D; front: Path2D } {
  const topo = w.topology, obj = topo.objects.p;
  const borders = new Path2D();
  linesToPath(borders, (mesh(topo, obj, (a: any, b: any) => a !== b && s.provinces[a.id].o !== s.provinces[b.id].o) as any).coordinates);
  const front = new Path2D();
  linesToPath(front, (mesh(topo, obj, (a: any, b: any) => {
    if (a === b) return false;
    const ca = s.provinces[a.id].c, cb = s.provinces[b.id].c;
    if (!ca || !cb || ca === cb) return false;
    return s.wars.some((war) => war.status === 'active' && ((war.attackers.members.includes(ca) && war.defenders.members.includes(cb)) || (war.attackers.members.includes(cb) && war.defenders.members.includes(ca))));
  }) as any).coordinates);
  return { borders, front };
}

export interface Label { id: string; name: string; x: number; y: number; size: number; span: number }

/** Подписи государств: центр главной связной части территории, размер — по её протяжённости. */
export function countryLabels(w: WorldData, s: GameState): Label[] {
  const byOwner = new Map<string, number[]>();
  s.provinces.forEach((p, i) => { if (p.o) { let a = byOwner.get(p.o); if (!a) byOwner.set(p.o, (a = [])); a.push(i); } });
  const out: Label[] = [];
  for (const [owner, list] of byOwner) {
    const c = s.countries[owner];
    if (!c || !c.exists) continue;
    const set = new Set(list);
    const seen = new Set<number>();
    let best: number[] = [], bestArea = 0;
    for (const start of list) {
      if (seen.has(start)) continue;
      const comp: number[] = [];
      const stack = [start];
      seen.add(start);
      let area = 0;
      while (stack.length) {
        const cur = stack.pop()!;
        comp.push(cur);
        area += w.provinces[cur].a;
        for (const n of w.provinces[cur].nb) if (set.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
      }
      if (area > bestArea) { bestArea = area; best = comp; }
    }
    let sx = 0, sy = 0, sa = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const id of best) {
      const p = w.provinces[id];
      const a = Math.sqrt(p.a);
      sx += p.x * a; sy += p.y * a; sa += a;
      if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
    }
    if (!sa) continue;
    const span = Math.max(8, Math.min((x1 - x0) * 0.9, (y1 - y0) * 2.2 + 30));
    const size = Math.max(4, Math.min(60, (span / Math.max(4, c.name.length)) * 1.3));
    out.push({ id: owner, name: c.name, x: sx / sa, y: sy / sa, size, span });
  }
  return out.sort((a, b) => b.size - a.size);
}

/** Провинция под точкой карты. */
export function hitTest(geo: MapGeo, ctx: CanvasRenderingContext2D, x: number, y: number): number | null {
  const k = Math.floor(x / geo.cell) * 10000 + Math.floor(y / geo.cell);
  const cands = geo.grid.get(k);
  if (!cands) return null;
  for (const id of cands) {
    const b = id * 4;
    if (x < geo.bbox[b] || x > geo.bbox[b + 2] || y < geo.bbox[b + 1] || y > geo.bbox[b + 3]) continue;
    if (ctx.isPointInPath(geo.paths[id], x, y, 'evenodd')) return id;
  }
  return null;
}
