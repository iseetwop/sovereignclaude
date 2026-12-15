/**
 * Ход (§4 оригинала; AGENTS.md, решение 11). Время идёт только по команде игрока: шаг выбирается
 * по обстановке (мир — месяц, война — неделя) или задаётся игроком, либо «до даты». Ход останавливается
 * на первой развилке, которая требует решения, и объясняет причину. После хода остаётся запись
 * (TurnRecord) — основа сводки хода.
 *
 * Развилки делятся на срочные (останавливают ход) и обычные (ждут во «Входящих» до срока; по сроку
 * действует вариант по умолчанию). Ход не начинается, пока открыта срочная развилка.
 */
import type { Country, Day, GameState, OrderStatus, StepUnit } from './types';
import { addStep, formatDate, stepLabel } from './calendar';
import { tickDay } from './engine';
import { warsOf } from './state';
import { urgentPending } from './urgency';
export { isUrgent, urgentPending, regularPending } from './urgency';

// ---------------------------------------------------------------------------
// План шага

export interface TurnPlan { from: Day; target: Day; label: string; reason: string | null; anchor: number | null }
export interface TurnOptions { to?: Day }

/** Каким будет следующий ход: до какой даты и почему такой шаг. */
export function planTurn(s: GameState, opts: TurnOptions = {}): TurnPlan {
  const from = s.clock.day;
  const cal = s.clock.calendar;
  if (opts.to !== undefined) {
    const target = Math.max(from + 1, opts.to);
    return { from, target, label: `до ${formatDate(target, cal)}`, reason: null, anchor: s.clock.anchor };
  }
  let n = s.clock.step.n, unit: StepUnit = s.clock.step.unit, reason: string | null = null;
  if (s.clock.auto) {
    const wars = warsOf(s, s.player.country);
    if (wars.length) { n = 1; unit = 'week'; reason = `идёт война: ${wars[0].name}`; }
    else { n = 1; unit = 'month'; }
  }
  const { day, anchor } = addStep(from, n, unit, cal, unit === 'month' || unit === 'year' ? s.clock.anchor : null);
  return { from, target: Math.max(from + 1, day), label: stepLabel(n, unit), reason, anchor: anchor ?? s.clock.anchor };
}

/** Можно ли начать ход: срочная развилка держит время (§4 оригинала). */
export function canStartTurn(s: GameState): { ok: true } | { ok: false; reason: string; decision: string } {
  const u = urgentPending(s)[0];
  if (u) return { ok: false, reason: `Сначала ответьте на срочный вопрос: «${u.title}».`, decision: u.id };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Снимок показателей

export interface Snapshot {
  day: Day;
  treasury: number; revenue: number; expense: number; gdp: number; growth: number; inflation: number; unemployment: number; debt: number;
  stability: number; legitimacy: number; pop: number; army: number; exhaustion: number;
  approvals: Record<string, number>;
  /** счёт каждой войны в нашу пользу */
  wars: Record<string, number>;
  /** наши потери в каждой войне с начала войны: убитые, раненые, пленные */
  losses: Record<string, number>;
}

export function snapshot(s: GameState): Snapshot {
  const c: Country = s.countries[s.player.country];
  let army = 0;
  for (const a of Object.values(s.armies)) if (a.owner === c.id) army += a.men;
  const wars: Record<string, number> = {};
  const losses: Record<string, number> = {};
  for (const w of warsOf(s, c.id)) {
    wars[w.id] = w.attackers.leader === c.id || w.attackers.members.includes(c.id) ? w.score : -w.score;
    const k = w.casualties[c.id];
    losses[w.id] = k ? k.killed + k.wounded + k.captured : 0;
  }
  return {
    day: s.clock.day,
    treasury: c.eco.treasury, revenue: c.eco.revenue, expense: c.eco.expense, gdp: c.eco.gdp, growth: c.eco.growth,
    inflation: c.eco.inflation, unemployment: c.eco.unemployment, debt: c.eco.debt,
    stability: c.stability, legitimacy: c.legitimacy, pop: c.demo.total, army, exhaustion: c.mil.exhaustion,
    approvals: Object.fromEntries(c.groups.map((g) => [g.id, g.approval])),
    wars,
    losses,
  };
}

// ---------------------------------------------------------------------------
// Ход

export type StopKind = 'decision' | 'war' | 'important' | 'country_lost' | 'manual';
export interface TurnStop { kind: StopKind; day: Day; text: string; decision?: string }
export interface OrderChange { id: string; title: string; was: OrderStatus | null; now: OrderStatus; note: string | null }

export interface TurnRecord {
  n: number;
  from: Day;
  to: Day;
  planned: { target: Day; label: string; reason: string | null };
  stop: TurnStop | null;
  before: Snapshot;
  after: Snapshot;
  orders: OrderChange[];
}

/** Ход в процессе: держит то, что было до хода, чтобы распознать новое. */
export interface TurnRun {
  plan: TurnPlan;
  before: Snapshot;
  orderStatus: Record<string, OrderStatus>;
  pendingBefore: Set<string>;
  warsBefore: Set<string>;
  stop: TurnStop | null;
  done: boolean;
}

export function beginTurn(s: GameState, opts: TurnOptions = {}): TurnRun {
  const me = s.player.country;
  const plan = planTurn(s, opts);
  s.clock.anchor = plan.anchor;
  return {
    plan,
    before: snapshot(s),
    orderStatus: Object.fromEntries(s.orders.filter((o) => o.country === me).map((o) => [o.id, o.status])),
    pendingBefore: new Set(s.pending.map((d) => d.id)),
    warsBefore: new Set(warsOf(s, me).map((w) => w.id)),
    stop: null,
    done: false,
  };
}

/** Продвинуть ход не больше чем на maxDays дней. Возвращает true, когда ход закончен. */
export function runTurn(s: GameState, run: TurnRun, maxDays = Infinity): boolean {
  if (run.done) return true;
  const me = s.player.country;
  for (let i = 0; i < maxDays; i++) {
    if (s.clock.day >= run.plan.target) { run.done = true; break; }
    const r = tickDay(s);
    if (!s.countries[me]?.exists) {
      run.stop = { kind: 'country_lost', day: s.clock.day, text: 'Государство игрока прекратило существование.' };
      run.done = true; break;
    }
    const fresh = urgentPending(s).find((d) => !run.pendingBefore.has(d.id));
    if (fresh) {
      run.stop = { kind: 'decision', day: s.clock.day, text: `Ход остановлен ${formatDate(s.clock.day, s.clock.calendar)}: ${fresh.title}. Ответ нужен до ${formatDate(fresh.deadline, s.clock.calendar)}.`, decision: fresh.id };
      run.done = true; break;
    }
    const newWar = warsOf(s, me).find((w) => !run.warsBefore.has(w.id));
    if (newWar) {
      run.stop = { kind: 'war', day: s.clock.day, text: `Ход остановлен ${formatDate(s.clock.day, s.clock.calendar)}: началась война «${newWar.name}». Шаг сокращается до недели.` };
      run.done = true; break;
    }
    if (r === 'important') {
      const n = [...s.news].reverse().find((x) => x.importance >= 3 && (x.scope === me || x.scope === null));
      run.stop = { kind: 'important', day: s.clock.day, text: `Ход остановлен ${formatDate(s.clock.day, s.clock.calendar)}: ${n?.title ?? 'важное событие'}.` };
      run.done = true; break;
    }
  }
  if (s.clock.day >= run.plan.target) run.done = true;
  return run.done;
}

/** Игрок прервал ход: изменения до текущего дня закреплены, остаток не считается. */
export function interruptTurn(s: GameState, run: TurnRun) {
  if (run.done) return;
  run.stop = { kind: 'manual', day: s.clock.day, text: `Ход прерван ${formatDate(s.clock.day, s.clock.calendar)} по вашему распоряжению.` };
  run.done = true;
}

const TURNS_KEPT = 24;

export function finishTurn(s: GameState, run: TurnRun): TurnRecord {
  const me = s.player.country;
  const orders: OrderChange[] = [];
  for (const o of s.orders) {
    if (o.country !== me) continue;
    const was = run.orderStatus[o.id] ?? null;
    const fresh = o.consequences.filter((x) => x.day > run.plan.from && x.day <= s.clock.day);
    if (was === o.status && !fresh.length && was !== null) continue;
    if (was === null && o.day <= run.plan.from) continue;
    orders.push({ id: o.id, title: o.title, was, now: o.status, note: fresh.length ? fresh[fresh.length - 1].text : null });
  }
  const last = s.turns[s.turns.length - 1];
  const rec: TurnRecord = {
    n: (last?.n ?? 0) + 1,
    from: run.plan.from,
    to: s.clock.day,
    planned: { target: run.plan.target, label: run.plan.label, reason: run.plan.reason },
    stop: run.stop,
    before: run.before,
    after: snapshot(s),
    orders,
  };
  s.turns.push(rec);
  if (s.turns.length > TURNS_KEPT) s.turns.splice(0, s.turns.length - TURNS_KEPT);
  if (s.clock.advance) s.clock.advance = null;
  return rec;
}

/** Целый ход за один вызов (тесты, расчёт без интерфейса). */
export function advanceTurn(s: GameState, opts: TurnOptions = {}): TurnRecord {
  const run = beginTurn(s, opts);
  runTurn(s, run);
  return finishTurn(s, run);
}

/** Сменить шаг хода: по обстановке или заданный игроком (настройка, время не расходует). */
export function setStep(s: GameState, step: { auto: true } | { auto: false; n: number; unit: StepUnit }) {
  s.clock.auto = step.auto;
  if (!step.auto) { s.clock.step = { n: Math.max(1, Math.round(step.n)), unit: step.unit }; s.clock.anchor = null; }
}
