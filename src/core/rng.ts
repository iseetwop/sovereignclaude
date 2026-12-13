/**
 * Детерминированный генератор xoshiro128**. Состояние хранится в GameState.rng,
 * поэтому повторная загрузка сохранения не перебрасывает уже определённые исходы (§4 оригинала).
 */
import type { GameState } from './types';

export function seedRng(seed: number): [number, number, number, number] {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
  return [next(), next(), next(), next() || 1];
}

function rotl(x: number, k: number) {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** Равномерное число [0,1) из состояния игры. */
export function rand(s: GameState): number {
  const r = s.rng;
  const result = Math.imul(rotl(Math.imul(r[1], 5) >>> 0, 7), 9) >>> 0;
  const t = (r[1] << 9) >>> 0;
  r[2] ^= r[0]; r[3] ^= r[1]; r[1] ^= r[2]; r[0] ^= r[3];
  r[2] = (r[2] ^ t) >>> 0;
  r[3] = rotl(r[3], 11);
  r[0] >>>= 0; r[1] >>>= 0;
  return result / 4294967296;
}

export const chance = (s: GameState, p: number) => rand(s) < p;
export const between = (s: GameState, a: number, b: number) => a + (b - a) * rand(s);
export function pick<T>(s: GameState, arr: T[]): T {
  return arr[Math.floor(rand(s) * arr.length) % arr.length];
}
export function weighted<T>(s: GameState, items: [T, number][]): T {
  const total = items.reduce((a, [, w]) => a + Math.max(0, w), 0);
  let x = rand(s) * total;
  for (const [it, w] of items) {
    x -= Math.max(0, w);
    if (x <= 0) return it;
  }
  return items[items.length - 1][0];
}

/** Стабильный хэш строки — для детерминированного «шума» без расхода состояния ГПСЧ. */
export function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export const noise = (key: string) => hashStr(key) / 4294967296;
