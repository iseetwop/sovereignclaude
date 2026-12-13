/**
 * Интерактивная карта на Canvas 2D: перетаскивание, масштаб колёсиком и щипком, выбор провинций и армий,
 * режимы карты, линия фронта, оккупация штриховкой, подписи государств и городов.
 */
import { useEffect, useRef, useState } from 'react';
import { getWorld, prov, provinceNames, mainCity } from '../../core/map/world';
import type { GameState, Army } from '../../core/types';
import { buildGeometry, ownerBorders, countryLabels, hitTest, type MapGeo, type Label } from './geometry';
import { provinceColors, hexToRgb } from './colors';
import { store, useStore } from '../store';
import { people, men as fmtMen } from '../../core/format';
import { atWar } from '../../core/state';

interface Cam { k: number; tx: number; ty: number }
let geoCache: MapGeo | null = null;
export function getGeo(): MapGeo { if (!geoCache) geoCache = buildGeometry(getWorld()); return geoCache; }

interface Props {
  /** режим выбора страны в меню новой игры */
  pickMode?: boolean;
  /** подсветка страны (выбор в меню) */
  highlight?: string | null;
  onPick?: (prov: number) => void;
  initialFocus?: number | null;
}

export function MapCanvas({ pickMode, highlight, onPick, initialFocus }: Props) {
  const st = useStore();
  const s = st.s;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Cam>({ k: 0.3, tx: 0, ty: 0 });
  const size = useRef({ w: 800, h: 600, dpr: 1 });
  const dirty = useRef(true);
  const raf = useRef(0);
  const cache = useRef<{ mapRev: number; borders: Path2D | null; front: Path2D | null; labels: Label[]; colors: string[]; colorKey: string; patterns: Map<string, CanvasPattern> }>({ mapRev: -1, borders: null, front: null, labels: [], colors: [], colorKey: '', patterns: new Map() });
  const hitCtx = useRef<CanvasRenderingContext2D | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: string[] } | null>(null);
  const armyHits = useRef<{ id: string; x: number; y: number; r: number }[]>([]);
  const fitted = useRef(false);
  const lastFocus = useRef(0);

  const geo = getGeo();
  const world = getWorld();

  // Пересчёт цветов при изменении версии/режима
  if (s) {
    const key = `${st.version}:${st.mapMode}:${pickMode ? 'p' : ''}`;
    if (cache.current.colorKey !== key) {
      cache.current.colors = provinceColors(s, world, pickMode ? 'political' : st.mapMode);
      cache.current.colorKey = key;
      dirty.current = true;
    }
    if (cache.current.mapRev !== s.mapRev) {
      const ob = ownerBorders(world, s);
      cache.current.borders = ob.borders;
      cache.current.front = ob.front;
      cache.current.labels = countryLabels(world, s);
      cache.current.mapRev = s.mapRev;
      dirty.current = true;
    }
  }
  dirty.current = true;

  const clampCam = () => {
    const c = cam.current, { w, h } = size.current;
    const minK = Math.min(w / geo.width, h / geo.height) * 0.9;
    c.k = Math.max(minK, Math.min(40, c.k));
    const mw = geo.width * c.k, mh = geo.height * c.k;
    c.tx = mw < w ? (w - mw) / 2 : Math.min(w * 0.3, Math.max(w * 0.7 - mw, c.tx));
    c.ty = mh < h ? (h - mh) / 2 : Math.min(h * 0.3, Math.max(h * 0.7 - mh, c.ty));
  };
  /** Центр видимой части карты: на широком экране правая панель закрывает часть холста. */
  const viewCenter = () => {
    const { w, h } = size.current;
    const panelOpen = !pickMode && !!store.panel && w > 700;
    const pw = panelOpen ? Math.min(440, w * 0.45) : 0;
    return { cx: (w - pw) / 2, cy: h / 2 };
  };
  const focusOn = (pid: number, k?: number) => {
    const p = prov(pid);
    const c = cam.current, { w, h } = size.current;
    c.k = k ?? Math.max(c.k, Math.min(w, h) / 260);
    const { cx, cy } = viewCenter();
    c.tx = cx - p.x * c.k;
    c.ty = cy - p.y * c.k;
    clampCam();
    dirty.current = true;
  };

  // Фокус по запросу интерфейса
  useEffect(() => {
    if (st.focus && st.focus.t !== lastFocus.current && fitted.current) {
      lastFocus.current = st.focus.t;
      focusOn(st.focus.prov);
    }
  });

  // Размер и отрисовка
  useEffect(() => {
    const cv = canvasRef.current!;
    const ro = new ResizeObserver(() => {
      const r = cv.getBoundingClientRect();
      // На сенсорных устройствах чуть ниже чёткость — заметно плавнее прокрутка на телефонах среднего уровня
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      const dpr = Math.min(coarse ? 1.75 : 2, window.devicePixelRatio || 1);
      // При изменении размера сохраняем точку карты в центре экрана
      const prev = size.current, c0 = cam.current;
      if (fitted.current && prev.w > 0 && (prev.w !== r.width || prev.h !== r.height)) {
        const mx = (prev.w / 2 - c0.tx) / c0.k, my = (prev.h / 2 - c0.ty) / c0.k;
        c0.tx = r.width / 2 - mx * c0.k;
        c0.ty = r.height / 2 - my * c0.k;
      }
      size.current = { w: r.width, h: r.height, dpr };
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      if (!fitted.current && r.width > 200 && r.height > 150) {
        fitted.current = true;
        const c = cam.current;
        c.k = Math.min(r.width / geo.width, r.height / geo.height) * 1.05;
        c.tx = (r.width - geo.width * c.k) / 2;
        c.ty = (r.height - geo.height * c.k) / 2;
        const f = initialFocus ?? (st.focus ? st.focus.prov : null);
        if (f !== null && f !== undefined) { focusOn(f, Math.min(r.width, r.height) / 420); if (st.focus) lastFocus.current = st.focus.t; }
      }
      clampCam();
      dirty.current = true;
    });
    ro.observe(cv);
    const hc = document.createElement('canvas');
    hc.width = 2; hc.height = 2;
    hitCtx.current = hc.getContext('2d');
    const loop = () => {
      if (dirty.current) { dirty.current = false; draw(); }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pattern(ctx: CanvasRenderingContext2D, color: string): CanvasPattern | null {
    const m = cache.current.patterns;
    let p = m.get(color);
    if (!p) {
      const c = document.createElement('canvas');
      c.width = 10; c.height = 10;
      const g = c.getContext('2d')!;
      g.strokeStyle = color; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(-2, 12); g.lineTo(12, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(8, 12); g.lineTo(12, 8); g.stroke();
      p = ctx.createPattern(c, 'repeat')!;
      m.set(color, p);
    }
    return p;
  }

  function draw() {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const { w, h, dpr } = size.current;
    const { k, tx, ty } = cam.current;
    const S = store.s;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Море
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#0c1f33'); grd.addColorStop(1, '#0a1828');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(140,170,200,0.07)'; ctx.lineWidth = 1 / k;
    ctx.stroke(geo.graticule);
    if (!S) return;
    // Видимая область в координатах карты
    const vx0 = -tx / k, vy0 = -ty / k, vx1 = (w - tx) / k, vy1 = (h - ty) / k;
    const colors = cache.current.colors;
    const visible: number[] = [];
    for (let i = 0; i < geo.paths.length; i++) {
      const b = i * 4;
      if (geo.bbox[b + 2] < vx0 || geo.bbox[b] > vx1 || geo.bbox[b + 3] < vy0 || geo.bbox[b + 1] > vy1) continue;
      visible.push(i);
      ctx.fillStyle = colors[i] ?? '#555';
      ctx.fill(geo.paths[i], 'evenodd');
    }
    const political = pickMode || store.mapMode === 'political';
    // Оккупация: штриховка цветом контролирующей стороны
    for (const i of visible) {
      const p = S.provinces[i];
      if (p.c && p.o && p.c !== p.o) {
        const col = S.countries[p.c]?.color ?? '#888';
        const pat = pattern(ctx, col);
        if (pat) {
          pat.setTransform(new DOMMatrix().scale(1 / k));
          ctx.fillStyle = pat;
          ctx.fill(geo.paths[i], 'evenodd');
        }
      }
    }
    // Подсветка страны
    const hl = highlight ?? (pickMode ? null : store.selCountry);
    if (hl) {
      ctx.fillStyle = 'rgba(255, 236, 190, 0.16)';
      for (const i of visible) if (S.provinces[i].o === hl) ctx.fill(geo.paths[i], 'evenodd');
    }
    // Границы провинций
    if (k > 0.9) {
      ctx.strokeStyle = `rgba(10,15,25,${Math.min(0.45, (k - 0.9) * 0.4)})`;
      ctx.lineWidth = 0.6 / k;
      ctx.stroke(geo.provBorders);
    }
    // Береговая линия и государственные границы
    ctx.strokeStyle = 'rgba(190, 215, 235, 0.35)'; ctx.lineWidth = 1 / k;
    ctx.stroke(geo.coast);
    if (cache.current.borders) {
      ctx.strokeStyle = political ? 'rgba(12,16,24,0.9)' : 'rgba(12,16,24,0.7)';
      ctx.lineWidth = Math.max(0.9, Math.min(2.2, k * 0.9)) / k;
      ctx.stroke(cache.current.borders);
    }
    if (cache.current.front && !pickMode) {
      ctx.strokeStyle = 'rgba(230, 80, 60, 0.95)';
      ctx.lineWidth = 2.2 / k;
      ctx.setLineDash([5 / k, 3 / k]);
      ctx.stroke(cache.current.front);
      ctx.setLineDash([]);
    }
    if (hl) {
      ctx.strokeStyle = 'rgba(255,236,190,0.9)'; ctx.lineWidth = 1.6 / k;
      for (const i of visible) if (S.provinces[i].o === hl && prov(i).nb.some((n) => S.provinces[n].o !== hl)) ctx.stroke(geo.paths[i]);
    }
    if (!pickMode && store.selProv !== null) {
      ctx.strokeStyle = '#f2d48c'; ctx.lineWidth = 2.6 / k;
      ctx.stroke(geo.paths[store.selProv]);
    }
    // Путь выбранной армии
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const toScreen = (x: number, y: number): [number, number] => [x * k + tx, y * k + ty];
    armyHits.current = [];
    if (!pickMode) {
      const sel = store.selArmy ? S.armies[store.selArmy] : null;
      for (const a of Object.values(S.armies)) {
        if (a.owner !== S.player.country && a !== sel) continue;
        if (!a.path.length) continue;
        ctx.strokeStyle = a === sel ? 'rgba(242,212,140,0.95)' : 'rgba(242,212,140,0.45)';
        ctx.lineWidth = a === sel ? 2.4 : 1.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        let [x, y] = toScreen(prov(a.prov).x, prov(a.prov).y);
        ctx.moveTo(x, y);
        for (const p of a.path) { [x, y] = toScreen(prov(p).x, prov(p).y); ctx.lineTo(x, y); }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(242,212,140,0.95)';
        ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      drawArmies(ctx, S, toScreen, w, h, k);
    }
    drawLabels(ctx, S, toScreen, w, h, k, visible);
  }

  function drawArmies(ctx: CanvasRenderingContext2D, S: GameState, toScreen: (x: number, y: number) => [number, number], w: number, h: number, k: number) {
    const me = S.player.country;
    const groups = new Map<string, Army[]>();
    for (const a of Object.values(S.armies)) {
      const relevant = a.owner === me || atWar(S, me, a.owner) || k > 1.2;
      if (!relevant) continue;
      const key = `${a.prov}|${a.owner}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = []));
      g.push(a);
    }
    ctx.font = '600 10.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const perProv = new Map<number, number>();
    for (const [key, list] of groups) {
      const pid = Number(key.split('|')[0]);
      const p = prov(pid);
      const idx = perProv.get(pid) ?? 0;
      perProv.set(pid, idx + 1);
      let [x, y] = toScreen(p.x, p.y);
      y += idx * 17 - 6;
      if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
      const owner = S.countries[list[0].owner];
      const total = list.reduce((t, a) => t + a.men, 0);
      const label = fmtMen(total).replace(' тыс.', 'k').replace(' млн', 'M');
      const bw = Math.max(30, ctx.measureText(label).width + 14), bh = 15;
      const mine = list[0].owner === me;
      const sel = list.some((a) => a.id === store.selArmy);
      const status = list.some((a) => a.status === 'battle') ? 'battle' : list.some((a) => a.status === 'siege') ? 'siege' : list.some((a) => a.status === 'training') ? 'training' : 'ok';
      ctx.fillStyle = 'rgba(8,12,20,0.85)';
      roundRect(ctx, x - bw / 2 - 1.5, y - bh / 2 - 1.5, bw + 3, bh + 3, 4); ctx.fill();
      const [r, g, b] = hexToRgb(owner?.color ?? '#888888');
      ctx.fillStyle = `rgb(${Math.round(r * 0.75)},${Math.round(g * 0.75)},${Math.round(b * 0.75)})`;
      roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 3); ctx.fill();
      if (sel || mine) { ctx.strokeStyle = sel ? '#f2d48c' : 'rgba(242,212,140,0.6)'; ctx.lineWidth = sel ? 2 : 1; roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 3); ctx.stroke(); }
      ctx.fillStyle = '#fff';
      ctx.fillText(label, x + (status !== 'ok' ? 4 : 0), y + 0.5);
      if (status !== 'ok') {
        ctx.fillStyle = status === 'battle' ? '#ff6a50' : status === 'siege' ? '#f2c14e' : '#8fb4e0';
        ctx.beginPath(); ctx.arc(x - bw / 2 + 6, y, 3, 0, Math.PI * 2); ctx.fill();
      }
      for (const a of list) armyHits.current.push({ id: a.id, x, y, r: bw / 2 + 4 });
    }
  }

  function drawLabels(ctx: CanvasRenderingContext2D, S: GameState, toScreen: (x: number, y: number) => [number, number], w: number, h: number, k: number, visible: number[]) {
    const boxes: [number, number, number, number][] = [];
    const free = (x0: number, y0: number, x1: number, y1: number) => !boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const l of cache.current.labels) {
      const fs = l.size * k;
      if (fs < 8.5) continue;
      // Крупные подписи бледнеют и не растут бесконечно — карта остаётся читаемой
      const size = Math.min(fs, 30);
      const [x, y] = toScreen(l.x, l.y);
      if (x < -200 || x > w + 200 || y < -50 || y > h + 50) continue;
      ctx.font = `600 ${size.toFixed(1)}px 'Cormorant Garamond', Georgia, serif`;
      const text = l.name.toUpperCase();
      const tw = ctx.measureText(text).width;
      const box: [number, number, number, number] = [x - tw / 2, y - size / 2, x + tw / 2, y + size / 2];
      if (!free(...box)) continue;
      boxes.push(box);
      ctx.lineWidth = Math.max(2, size / 6);
      ctx.strokeStyle = 'rgba(8,12,20,0.55)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = l.id === S.player.country ? 'rgba(255,231,168,0.95)' : `rgba(250,244,230,${fs > 30 ? 0.6 : 0.9})`;
      ctx.fillText(text, x, y);
    }
    if (k < 1.6) return;
    const names = provinceNames(2026);
    ctx.font = `500 ${k > 4 ? 12 : 11}px Inter, system-ui, sans-serif`;
    for (const i of visible) {
      const p = prov(i);
      const city = mainCity(i, 2026);
      const minPop = k > 5 ? 0 : k > 3 ? 300 : 900;
      if (city && city.pop < minPop) continue;
      const [x, y] = toScreen(p.x, p.y);
      const label = city?.name ?? (k > 4 ? names[i] : null);
      if (!label) continue;
      const tw = ctx.measureText(label).width;
      const box: [number, number, number, number] = [x - tw / 2 - 4, y - 16, x + tw / 2 + 4, y - 3];
      if (!free(...box)) continue;
      boxes.push(box);
      if (city) { ctx.fillStyle = S.countries[S.provinces[i].o ?? '']?.capital === i ? '#f2d48c' : '#e8e1d0'; ctx.beginPath(); ctx.arc(x, y, i === S.countries[S.provinces[i].o ?? '']?.capital ? 3 : 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,12,20,0.75)';
      ctx.strokeText(label, x, y - 10);
      ctx.fillStyle = '#eee6d2';
      ctx.fillText(label, x, y - 10);
    }
  }

  // ---------------- Ввод ----------------
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ moved: boolean; sx: number; sy: number; pinch: number | null } | null>(null);
  const [dragging, setDragging] = useState(false);

  const toMap = (cx: number, cy: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const x = cx - r.left, y = cy - r.top;
    const c = cam.current;
    return { sx: x, sy: y, mx: (x - c.tx) / c.k, my: (y - c.ty) / c.k };
  };
  const zoomAt = (sx: number, sy: number, f: number) => {
    const c = cam.current;
    const mx = (sx - c.tx) / c.k, my = (sy - c.ty) / c.k;
    c.k *= f;
    clampCam();
    c.tx = sx - mx * c.k; c.ty = sy - my * c.k;
    clampCam();
    dirty.current = true;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) drag.current = { moved: false, sx: e.clientX, sy: e.clientY, pinch: null };
    else if (pointers.current.size === 2 && drag.current) {
      const [a, b] = [...pointers.current.values()];
      drag.current.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      drag.current.moved = true;
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'mouse') hover(e.clientX, e.clientY);
      return;
    }
    const d = drag.current;
    if (pointers.current.size >= 2 && d) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toMap((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (d.pinch) zoomAt(mid.sx, mid.sy, dist / d.pinch);
      // смещение центра щипка
      const dx = (e.clientX - prev.x) / 2, dy = (e.clientY - prev.y) / 2;
      cam.current.tx += dx; cam.current.ty += dy; clampCam();
      d.pinch = dist;
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) { d.moved = true; setDragging(true); setTip(null); }
    if (d.moved) {
      cam.current.tx += e.clientX - prev.x;
      cam.current.ty += e.clientY - prev.y;
      clampCam();
      dirty.current = true;
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    drag.current = null;
    setDragging(false);
    if (!d || d.moved) return;
    click(e.clientX, e.clientY);
  };

  function click(cx: number, cy: number) {
    const { sx, sy, mx, my } = toMap(cx, cy);
    const S = store.s;
    if (!S) return;
    // Армии
    if (!pickMode && !store.targeting) {
      const hits = armyHits.current.filter((a) => Math.abs(a.x - sx) <= a.r && Math.abs(a.y - sy) <= 10);
      if (hits.length) {
        const mine = hits.filter((hh) => S.armies[hh.id]?.owner === S.player.country);
        const list = mine.length ? mine : hits;
        const cur = list.findIndex((hh) => hh.id === store.selArmy);
        const next = list[(cur + 1) % list.length];
        store.selArmy = next.id;
        store.selProv = S.armies[next.id].prov;
        store.bump();
        return;
      }
    }
    const id = hitTest(geo, hitCtx.current!, mx, my);
    if (pickMode) { if (id !== null) onPick?.(id); return; }
    if (store.targeting && store.selArmy) {
      if (id !== null) store.act({ type: 'move', army: store.selArmy, to: id });
      store.targeting = false;
      store.bump();
      return;
    }
    store.selArmy = null;
    store.selectProvince(id);
  }

  function hover(cx: number, cy: number) {
    const S = store.s;
    if (!S) return;
    const { mx, my } = toMap(cx, cy);
    const id = hitTest(geo, hitCtx.current!, mx, my);
    if (id === null) { setTip(null); return; }
    const p = S.provinces[id];
    const owner = p.o ? S.countries[p.o] : null;
    const ctrl = p.c && p.c !== p.o ? S.countries[p.c] : null;
    const lines = [provinceNames(2026)[id], owner ? owner.name : 'Ничья земля', `Население: ${people(p.pop)}`];
    if (ctrl) lines.push(`Под контролем: ${ctrl.name}`);
    setTip({ x: cx + 14, y: cy + 12, text: lines });
  }

  const onWheel = (e: React.WheelEvent) => {
    const { sx, sy } = toMap(e.clientX, e.clientY);
    zoomAt(sx, sy, Math.exp(-e.deltaY * 0.0015));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = 60;
    const c = cam.current;
    if (e.key === '+' || e.key === '=') zoomAt(size.current.w / 2, size.current.h / 2, 1.25);
    else if (e.key === '-') zoomAt(size.current.w / 2, size.current.h / 2, 0.8);
    else if (e.key === 'ArrowLeft') c.tx += step; else if (e.key === 'ArrowRight') c.tx -= step;
    else if (e.key === 'ArrowUp') c.ty += step; else if (e.key === 'ArrowDown') c.ty -= step;
    else return;
    e.preventDefault(); clampCam(); dirty.current = true;
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        className={`map-canvas ${dragging ? 'dragging' : ''} ${st.targeting ? 'targeting' : ''}`}
        role="application"
        aria-label="Карта мира: перетаскивайте для перемещения, колесо или щипок — масштаб, щелчок — выбор провинции. Клавиши: стрелки и плюс/минус."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setTip(null)}
        onWheel={onWheel}
        onKeyDown={onKey}
        onDoubleClick={(e) => { const { sx, sy } = toMap(e.clientX, e.clientY); zoomAt(sx, sy, 1.8); }}
      />
      {!pickMode && (
        <div className="zoom">
          <button aria-label="Приблизить" onClick={() => zoomAt(size.current.w / 2, size.current.h / 2, 1.4)}>+</button>
          <button aria-label="Отдалить" onClick={() => zoomAt(size.current.w / 2, size.current.h / 2, 0.7)}>−</button>
        </div>
      )}
      {tip && !dragging && (
        <div className="tooltip" style={{ left: tip.x, top: tip.y }}>
          <b>{tip.text[0]}</b>
          {tip.text.slice(1).map((t, i) => <div key={i} className="muted">{t}</div>)}
        </div>
      )}
    </>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
