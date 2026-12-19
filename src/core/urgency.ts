/**
 * Срочность развилок (AGENTS.md, решение 11; docs/DESIGN.md, §2.3). Срочные останавливают ход и держат
 * время, пока игрок не ответит; обычные ждут во «Входящих» до срока, затем действует вариант по умолчанию.
 */
import type { Decision, GameState } from './types';

/** Послания, которые нельзя оставить «на потом»: от ответа зависят война и мир. */
const URGENT_MESSAGES = new Set(['ultimatum', 'call_to_arms', 'peace', 'demand_peace']);
/** События с необратимым эффектом, требующие ответа сразу (переворот, катастрофы, кризисы). */
export const URGENT_EVENTS: ReadonlySet<string> = new Set(['coup_plot', 'earthquake', 'storm', 'epidemic', 'terror', 'fin_crisis', 'incident']);

export function isUrgent(s: GameState, d: Decision): boolean {
  if (d.kind === 'cash_gap') return true;
  if (d.kind === 'diplomacy') {
    const m = s.messages.find((x) => x.id === d.data?.message);
    return !!m && URGENT_MESSAGES.has(m.kind);
  }
  if (d.kind.startsWith('event:')) return URGENT_EVENTS.has(d.kind.slice(6));
  if (d.kind.startsWith('module:') || d.kind.startsWith('story:')) return !!d.data?.urgent;
  return false;
}
export const URGENT_MESSAGE_KINDS: ReadonlySet<string> = URGENT_MESSAGES;

const playerPending = (s: GameState) => s.pending.filter((d) => d.country === s.player.country);
export const urgentPending = (s: GameState) => playerPending(s).filter((d) => isUrgent(s, d));
export const regularPending = (s: GameState) => playerPending(s).filter((d) => !isUrgent(s, d));

