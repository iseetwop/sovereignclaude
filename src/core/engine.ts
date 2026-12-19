/**
 * Ход времени. Базовый такт — сутки. Ежемесячные расчёты стран разнесены по дням (ai.phase),
 * страна игрока считается первого числа. Ход целиком (шаг, остановки, сводка) — в turn.ts.
 */
import type { Country, GameState, Decision } from './types';
import { ymdArray, addStep } from './calendar';
import { living, isPlayer, news } from './state';
import { monthlyEconomy } from './systems/economy';
import { monthlyPopulation } from './systems/population';
import { monthlyPolitics } from './systems/politics';
import { dailyMilitary, monthlyMilitary } from './systems/military';
import { dailyDiplomacy, monthlyDiplomacy, resolvePlayerMessage } from './systems/diplomacy';
import { monthlyWars, setupWarHooks } from './systems/war';
import { dailyProjects, monthlyResearch } from './systems/development';
import { monthlyEvents, monthlyWorld } from './systems/events';
import { monthlyStories, dailyStories } from './systems/stories';
import { monthlyAI, aiArmies } from './systems/ai';
import { moduleDaily, moduleMonthly } from './modules';
import { resolveDecision } from './actions';
import { urgentPending } from './urgency';

let hooksReady = false;
export function ensureSetup() {
  if (hooksReady) return;
  setupWarHooks();
  hooksReady = true;
}

export type StopReason = 'decision' | 'important' | 'target' | 'step' | 'limit' | null;

/** Один день мира. Возвращает причину остановки (если игроку нужно вмешаться). */
export function tickDay(s: GameState): StopReason {
  ensureSetup();
  const urgentBefore = urgentPending(s).length;
  const newsBefore = s.news.length;
  s.clock.day += 1;
  const [, , dom] = ymdArray(s.clock.day, s.clock.calendar);

  dailyDiplomacy(s);
  dailyMilitary(s);
  dailyProjects(s);
  dailyStories(s);
  moduleDaily(s);

  if (dom === 1) {
    monthlyWorld(s);
    monthlyWars(s);
    monthlyDiplomacy(s);
  }
  for (const c of living(s)) {
    const due = isPlayer(s, c.id) ? dom === 1 : dom === c.ai.phase;
    if (due) monthlyCountry(s, c);
    if (!isPlayer(s, c.id) && (dom + c.ai.phase) % 3 === 0) aiArmies(s, c);
  }
  expireDecisions(s);
  s.campaign.rev++;

  // Причины остановки
  if (s.settings.pauseOnDecisions && urgentPending(s).length > urgentBefore) return 'decision';
  if (s.settings.pauseOnImportant) {
    for (let i = newsBefore; i < s.news.length; i++) {
      const n = s.news[i];
      if (n.importance >= 3 && (n.scope === s.player.country || n.scope === null)) return 'important';
    }
  }
  if (s.clock.advance && s.clock.day >= s.clock.advance.target) {
    s.clock.advance = null;
    return 'target';
  }
  return null;
}

function monthlyCountry(s: GameState, c: Country) {
  monthlyEconomy(s, c);
  monthlyPopulation(s, c);
  monthlyPolitics(s, c);
  monthlyMilitary(s, c);
  monthlyResearch(s, c);
  moduleMonthly(s, c);
  monthlyEvents(s, c);
  monthlyStories(s, c);
  monthlyAI(s, c);
  recordStats(s, c);
}

function recordStats(s: GameState, c: Country) {
  const [, m] = ymdArray(s.clock.day, s.clock.calendar);
  const player = isPlayer(s, c.id);
  if (!player && m % 3 !== 1) return;
  const arr = (s.stats[c.id] ??= []);
  let army = 0;
  for (const a of Object.values(s.armies)) if (a.owner === c.id) army += a.men;
  arr.push({
    d: s.clock.day, gdp: round(c.eco.gdp), pop: Math.round(c.demo.total), tre: round(c.eco.treasury), debt: round(c.eco.debt),
    stab: Math.round(c.stability * 10) / 10, army, rev: round(c.eco.revenue), exp: round(c.eco.expense),
  });
  const cap = player ? 600 : 120;
  if (arr.length > cap) arr.splice(0, arr.length - cap);
}
const round = (v: number) => Math.round(v * 1000) / 1000;

function expireDecisions(s: GameState) {
  const day = s.clock.day;
  const due = s.pending.filter((d) => d.deadline <= day);
  for (const d of due) {
    resolveDecision(s, d.id, d.fallback, true);
  }
}

/** Запуск до даты/на шаг: возвращает число прошедших дней и причину остановки. */
export function advanceDays(s: GameState, days: number): { days: number; stop: StopReason } {
  let n = 0;
  for (; n < days; n++) {
    const r = tickDay(s);
    if (r) return { days: n + 1, stop: r };
  }
  return { days: n, stop: 'limit' };
}

/** Сделать ход: продвинуть время на шаг кампании (с якорным днём для месяцев). */
export function step(s: GameState): { days: number; stop: StopReason } {
  const { day, anchor } = addStep(s.clock.day, s.clock.step.n, s.clock.step.unit, s.clock.calendar, s.clock.anchor);
  s.clock.anchor = anchor;
  s.clock.advance = { target: day, reason: 'step' };
  const r = advanceDays(s, day - s.clock.day + 1);
  if (r.stop === 'target' || r.stop === 'limit') { s.clock.advance = null; return { days: r.days, stop: 'step' }; }
  return r;
}

export function playerDecisions(s: GameState): Decision[] {
  return s.pending.filter((d) => d.country === s.player.country);
}
export { resolvePlayerMessage, news };
