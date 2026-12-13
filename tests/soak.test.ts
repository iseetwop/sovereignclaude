import { describe, it, expect } from 'vitest';
import { tickDay } from '../src/core/engine';
import { resolveDecision } from '../src/core/actions';
import { serialize } from '../src/core/save';
import { game } from './helpers';

describe('длительный прогон', () => {
  it('10 лет мира без NaN, отрицательного населения и падений', () => {
    const s = game('BRA', 2026);
    const t0 = Date.now();
    for (let i = 0; i < 3653; i++) {
      tickDay(s);
      for (const d of [...s.pending]) resolveDecision(s, d.id, d.fallback, true);
    }
    const ms = Date.now() - t0;
    for (const c of Object.values(s.countries)) {
      if (!c.exists) continue;
      for (const [k, v] of Object.entries({ gdp: c.eco.gdp, debt: c.eco.debt, treasury: c.eco.treasury, inflation: c.eco.inflation, stability: c.stability, pop: c.demo.total })) {
        expect(Number.isFinite(v), `${c.id}.${k}=${v}`).toBe(true);
      }
      expect(c.demo.total).toBeGreaterThan(0);
      expect(c.eco.gdp).toBeGreaterThan(0);
      expect(c.stability).toBeGreaterThanOrEqual(0);
      expect(c.stability).toBeLessThanOrEqual(100);
    }
    for (const p of s.provinces) expect(p.pop).toBeGreaterThanOrEqual(0);
    const size = serialize(s).length;
    console.log(`10 лет: ${(ms / 1000).toFixed(1)} с (${(ms / 3653).toFixed(2)} мс/день); сохранение ${(size / 1024 / 1024).toFixed(2)} МБ; войн всего ${s.wars.length}, идёт ${s.wars.filter((w) => w.status === 'active').length}`);
    expect(size).toBeLessThan(12 * 1024 * 1024);
  }, 300000);
});
