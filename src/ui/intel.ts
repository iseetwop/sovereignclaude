/**
 * Осведомлённость (§2 оригинала): сведения о чужих странах точны лишь при наличии посольства,
 * союзе или в аркадном режиме; иначе — оценка с погрешностью, стабильной в пределах месяца.
 */
import type { GameState, CountryId, Certainty } from '../core/types';
import { modeFactor, relGet, defensiveAllies } from '../core/state';
import { hashStr } from '../core/rng';

export function intelError(s: GameState, target: CountryId): number {
  const me = s.player.country;
  if (target === me) return 0;
  const base = modeFactor(s, 'fog');
  if (base === 0) return 0;
  if (defensiveAllies(s, me).includes(target)) return base * 0.3;
  return relGet(s, me, target).embassy ? base * 0.6 : base * 2;
}

export function seen(s: GameState, target: CountryId, value: number, key: string): { v: number; c: Certainty } {
  const err = intelError(s, target);
  if (err === 0) return { v: value, c: 'fact' };
  const month = Math.floor(s.clock.day / 30);
  const n = (hashStr(`${target}:${key}:${month}`) / 4294967296 - 0.5) * 2;
  return { v: value * (1 + n * err), c: 'estimate' };
}
