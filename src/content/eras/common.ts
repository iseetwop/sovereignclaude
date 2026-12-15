/**
 * Общие для пакетов эпох функции построения стартового состояния: раскраска государств,
 * торговые партнёры, пустой бюджет, имена армий.
 */
import type { CountryId, GameState, Budget } from '../../core/types';
import { prov } from '../../core/map/world';
import { ownedProvs } from '../../core/state';
import { hashStr } from '../../core/rng';

/** Палитра для раскраски государств без фиксированного цвета: приглушённые, различимые тона. */
const PALETTE = [
  '#8fb08a', '#c9a26b', '#a7889f', '#7fa4b8', '#c2836b', '#9aa86a', '#b5a07a', '#7f9fa0', '#b07f7f', '#93a1c2', '#c7b26a', '#8aa58f',
  '#b68fae', '#a3b58c', '#c79a8a', '#7e93ad', '#ab9b6b', '#91b0a6', '#c0a0b8', '#a38a6e', '#88a9c9', '#b8b083', '#9f7f95', '#7da07a',
];

export function assignColors(codes: string[], adjacency: Map<string, Set<string>>, fixed: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of codes) if (fixed[c]) out[c] = fixed[c];
  const order = codes.filter((c) => !out[c]).sort((a, b) => (adjacency.get(b)?.size ?? 0) - (adjacency.get(a)?.size ?? 0) || a.localeCompare(b));
  for (const c of order) {
    const used = new Set([...(adjacency.get(c) ?? [])].map((n) => out[n]).filter(Boolean));
    const start = hashStr(c) % PALETTE.length;
    let chosen = PALETTE[start];
    for (let k = 0; k < PALETTE.length; k++) {
      const col = PALETTE[(start + k) % PALETTE.length];
      if (!used.has(col)) { chosen = col; break; }
    }
    out[c] = chosen;
  }
  return out;
}

export function emptyBudget(): Budget {
  return { admin: 0, military: 0, infra: 0, education: 0, health: 0, social: 0, research: 0, court: 0 };
}

/** Доли торговли с партнёрами: ВВП партнёра / расстояние, с бонусом соседства и общего рынка. */
export function computeTradePartners(s: GameState) {
  const list = Object.values(s.countries).filter((c) => c.exists);
  const cap = new Map<string, { lat: number; lon: number }>();
  for (const c of list) { const p = prov(c.capital ?? ownedProvs(s, c.id)[0] ?? 0); cap.set(c.id, { lat: p.lat, lon: p.lon }); }
  for (const a of list) {
    const pa = cap.get(a.id)!;
    const scores: [string, number][] = [];
    for (const b of list) {
      if (b.id === a.id) continue;
      const pb = cap.get(b.id)!;
      const dLat = (pa.lat - pb.lat) * 111, dLon = (pa.lon - pb.lon) * 111 * Math.cos(((pa.lat + pb.lat) / 2) * Math.PI / 180);
      const dist = Math.max(300, Math.sqrt(dLat * dLat + dLon * dLon));
      let sc = b.eco.gdp / Math.pow(dist, 0.9);
      if (s.organizations.some((o) => o.kind === 'economic' && o.members.includes(a.id) && o.members.includes(b.id))) sc *= 2;
      scores.push([b.id, sc]);
    }
    scores.sort((x, y) => y[1] - x[1]);
    const top = scores.slice(0, 14);
    const tot = top.reduce((x, [, v]) => x + v, 0) || 1;
    a.trade = Object.fromEntries(top.map(([k, v]) => [k, Math.round((v / tot) * 1000) / 1000]));
  }
}

export function armyName(s: GameState, owner: CountryId, idx: number): string {
  const n = Object.values(s.armies).filter((a) => a.owner === owner).length + 1;
  const ord = n === 1 ? '1-я' : `${n}-я`;
  return idx === 0 ? `${ord} армия (столичная)` : `${ord} армия`;
}

