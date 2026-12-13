/** Раскраска провинций по режимам карты. */
import type { GameState } from '../../core/types';
import type { MapMode } from '../store';
import type { WorldData } from '../../core/map/world';
import { opinion } from '../../core/systems/diplomacy';
import { atWar, defensiveAllies, treatyBetween } from '../../core/state';

export function hexToRgb(h: string): [number, number, number] {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export const rgb = (r: number, g: number, b: number) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgb(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
/** Многоточечная шкала. */
export function ramp(stops: string[], t: number) {
  t = Math.max(0, Math.min(1, t));
  const n = stops.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  return mix(stops[i], stops[i + 1], t * n - i);
}

export const TERRAIN_COLOR: Record<string, string> = {
  plains: '#8ea56a', steppe: '#b8b276', forest: '#4f7a4a', hills: '#9a8f62', mountains: '#8a7b6a', desert: '#d4bd84', jungle: '#3f7a52', tundra: '#a9b3a6', arctic: '#dfe6ea',
};
export const SEQ = ['#1d2b44', '#2f5a6e', '#4f8f7a', '#a9c06a', '#e9d36b'];
export const HEAT = ['#2a3a2e', '#6a7d3a', '#c2a43a', '#d0703a', '#c23a3a'];
export const DIVERGE = ['#b03a3a', '#c98a5a', '#8a8a82', '#6f9a7a', '#3f8a5a'];

export const BLOCS: { id: string; name: string; color: string }[] = [
  { id: 'nato', name: 'НАТО', color: '#4f74a8' },
  { id: 'csto', name: 'ОДКБ', color: '#a6503e' },
  { id: 'gcc', name: 'ССАГПЗ', color: '#7aa05a' },
  { id: 'sco', name: 'ШОС', color: '#c48a4a' },
  { id: 'asean', name: 'АСЕАН', color: '#8a6fae' },
  { id: 'eu', name: 'ЕС (вне НАТО)', color: '#6f98c8' },
  { id: 'brics', name: 'БРИКС', color: '#b9a050' },
  { id: 'au', name: 'Африканский союз', color: '#6a8a5a' },
];

export function provinceColors(s: GameState, w: WorldData, mode: MapMode): string[] {
  const out: string[] = new Array(s.provinces.length);
  const me = s.player.country;
  const opCache = new Map<string, number>();
  const orgColor = new Map<string, string>();
  if (mode === 'blocs') {
    for (const b of [...BLOCS].reverse()) {
      const org = s.organizations.find((o) => o.id === b.id);
      if (org) for (const m of org.members) orgColor.set(m, b.color);
    }
  }
  let maxDensity = 0;
  for (let i = 0; i < s.provinces.length; i++) {
    const p = s.provinces[i];
    const sp = w.provinces[i];
    const owner = p.o ? s.countries[p.o] : null;
    switch (mode) {
      case 'political': out[i] = owner?.color ?? '#555'; break;
      case 'terrain': out[i] = TERRAIN_COLOR[sp.t] ?? '#777'; break;
      case 'population': {
        const d = p.pop / Math.max(50, sp.a);
        out[i] = ramp(SEQ, Math.log10(d + 1) / 3.2);
        maxDensity = Math.max(maxDensity, d);
        break;
      }
      case 'economy': out[i] = ramp(SEQ, Math.log10(Math.max(300, p.pc) / 300) / 2.4); break;
      case 'unrest': out[i] = ramp(HEAT, p.unrest); break;
      case 'infra': out[i] = ramp(SEQ, p.infra / 1.2); break;
      case 'relations': {
        if (!p.o) { out[i] = '#444'; break; }
        if (p.o === me) { out[i] = '#c9a45c'; break; }
        let v = opCache.get(p.o);
        if (v === undefined) {
          v = atWar(s, me, p.o) ? -100 : opinion(s, me, p.o);
          if (defensiveAllies(s, me).includes(p.o) || treatyBetween(s, 'alliance', me, p.o)) v = Math.max(v, 70);
          opCache.set(p.o, v);
        }
        out[i] = ramp(DIVERGE, (v + 100) / 200);
        break;
      }
      case 'blocs': out[i] = (p.o && orgColor.get(p.o)) ?? '#4a4a48'; break;
    }
  }
  return out;
}

export const MODE_NAMES: Record<MapMode, string> = {
  political: 'Политическая', terrain: 'Рельеф', population: 'Население', economy: 'Экономика', unrest: 'Беспорядки', infra: 'Инфраструктура',
  relations: 'Отношения', blocs: 'Блоки',
};
