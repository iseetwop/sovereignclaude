/**
 * Сводные выборки для Кабинета и сводки хода. Только чтение состояния; формулировки — для игрока.
 */
import type { Day, Decision, GameState, NewsItem } from '../core/types';
import { isUrgent, type Snapshot } from '../core/turn';
import { warsOf, sideOf } from '../core/state';
import { formatDate } from '../core/calendar';
import { money, pct, people, men, signedPct } from '../core/format';
import { GROUP_NAME } from '../core/systems/politics';
import { POLICY, TECH } from '../core/content';
import { stageName } from '../core/systems/development';
import { KIND_NAMES } from '../core/systems/diplomacy';
import type { StateTab, View } from './store';

export type Tone = 'red' | 'amber' | 'gold' | 'none';
export interface Target { view: View; tab?: StateTab; decision?: string }
export interface DigestItem { key: string; tone: Tone; title: string; text: string; chip?: string; target?: Target }

const me = (s: GameState) => s.countries[s.player.country];
const date = (s: GameState, d: Day) => formatDate(d, s.clock.calendar);
const short = (s: GameState, d: Day) => date(s, d).replace(/ \d{4} г\.$/, '');

/** Развилки игрока: срочные первыми, затем по сроку ответа. */
export function inbox(s: GameState): Decision[] {
  return s.pending
    .filter((d) => d.country === s.player.country)
    .sort((a, b) => Number(isUrgent(s, b)) - Number(isUrgent(s, a)) || a.deadline - b.deadline);
}

/** «Сейчас важно» — не больше пяти карточек, самые острые сверху. */
export function importantNow(s: GameState): DigestItem[] {
  const c = me(s);
  const out: DigestItem[] = [];
  for (const d of inbox(s).filter((x) => isUrgent(s, x))) {
    out.push({ key: d.id, tone: 'red', title: d.title, text: 'Срочно: ход не начнётся, пока нет ответа.', chip: `до ${short(s, d.deadline)}`, target: { view: 'cabinet', decision: d.id } });
  }
  if (c.eco.arrears > 0) {
    out.push({ key: 'arrears', tone: 'red', title: 'Просрочены платежи казны', text: `Не оплачено обязательств на ${money(c.eco.arrears)}: зарплаты и пенсии задерживаются.`, target: { view: 'state', tab: 'economy' } });
  } else {
    const monthly = (c.eco.revenue - c.eco.expense) / 12;
    if (monthly < 0 && c.eco.treasury > 0) {
      const months = c.eco.treasury / -monthly;
      if (months < 6) out.push({ key: 'runway', tone: months < 3 ? 'red' : 'amber', title: 'Казна на исходе', text: `При нынешнем дефиците денег хватит примерно на ${Math.max(1, Math.floor(months))} мес. Нужны займы, налоги или сокращение расходов.`, chip: `−${money(-monthly)} в мес.`, target: { view: 'state', tab: 'economy' } });
    }
  }
  for (const w of warsOf(s, c.id)) {
    const my = sideOf(w, c.id) === 'att' ? w.score : -w.score;
    out.push({ key: w.id, tone: my < -10 ? 'red' : 'amber', title: `Война: ${w.name}`, text: `Счёт войны в нашу пользу: ${my > 0 ? '+' : ''}${Math.round(my)}. Усталость от войны — ${pct(c.mil.exhaustion, 0)}.`, target: { view: 'army' } });
  }
  const unhappy = [...c.groups].filter((g) => g.approval < 35 && g.influence > 0.05).sort((a, b) => a.approval - b.approval).slice(0, 2);
  for (const g of unhappy) out.push({ key: g.id, tone: g.approval < 25 ? 'red' : 'amber', title: `Недовольство: ${GROUP_NAME(g.id).toLowerCase()}`, text: `Одобрение ${Math.round(g.approval)} из 100; организованность ${pct(g.radical, 0)}. Возможны протесты.`, target: { view: 'state', tab: 'politics' } });
  if (c.stability < 40) out.push({ key: 'stab', tone: 'amber', title: 'Низкая стабильность', text: `Стабильность ${Math.round(c.stability)}: хуже собираются налоги, растёт риск беспорядков.`, target: { view: 'state', tab: 'politics' } });
  if (c.nextElection && c.nextElection - s.clock.day < 120 && c.nextElection > s.clock.day) out.push({ key: 'elect', tone: 'gold', title: 'Приближаются выборы', text: `Голосование ${date(s, c.nextElection)}. Исход зависит от одобрения групп.`, target: { view: 'state', tab: 'politics' } });
  for (const d of inbox(s).filter((x) => !isUrgent(s, x) && x.deadline - s.clock.day <= 10)) {
    out.push({ key: `dl${d.id}`, tone: 'amber', title: d.title, text: `Ответ нужен до ${date(s, d.deadline)}; иначе — вариант по умолчанию.`, chip: `до ${short(s, d.deadline)}`, target: { view: 'cabinet', decision: d.id } });
  }
  return out.slice(0, 5);
}

export interface Affair { key: string; title: string; detail: string; progress?: number; chip?: string }

/** Текущие дела: законы во внедрении, стройки, наука, ожидаемые ответы других стран. */
export function currentAffairs(s: GameState): Affair[] {
  const c = me(s);
  const out: Affair[] = [];
  for (const [pid, impl] of Object.entries(c.lawImpl)) {
    if (impl >= 0.999) continue;
    const p = POLICY[pid];
    out.push({ key: `law${pid}`, title: `Закон: ${p?.name ?? pid}`, detail: 'Вводится в действие', progress: impl });
  }
  for (const p of s.projects) {
    if (p.country !== c.id || !['approved', 'waiting', 'executing'].includes(p.status)) continue;
    out.push({ key: p.id, title: p.title, detail: p.status === 'executing' ? 'Стройка идёт' : 'Ожидает условий', progress: p.progress });
  }
  for (const r of c.tech.programs) {
    if (r.status !== 'active') continue;
    out.push({ key: r.id, title: `Наука: ${TECH[r.tech]?.name ?? r.tech}`, detail: `Этап: ${stageName(r.progress)}`, progress: r.progress });
  }
  for (const m of s.messages) {
    if (m.from !== c.id || !['in_transit', 'considering', 'reply_in_transit'].includes(m.status)) continue;
    const when = m.replyArrive ?? m.decide;
    out.push({ key: m.id, title: `${KIND_NAMES[m.kind]}: ${s.countries[m.to]?.name ?? m.to}`, detail: when ? `Ответ ожидается около ${date(s, when)}` : 'Послание в пути', chip: 'ждём ответа' });
  }
  return out;
}

/** Новости за период, известные игроку: своя страна и мир. */
export function newsBetween(s: GameState, from: Day, to: Day): { mine: NewsItem[]; world: NewsItem[] } {
  const id = s.player.country;
  const inRange = s.news.filter((n) => n.known > from && n.known <= to);
  return {
    mine: inRange.filter((n) => n.scope === id && n.importance >= 1),
    world: inRange.filter((n) => n.scope !== id && n.importance >= 2),
  };
}

export interface DiffRow { key: string; label: string; now: string; delta: string; tone: 'pos' | 'neg' | 'dim'; why?: Target }

/** Изменения показателей за ход: что стало лучше и что хуже. */
export function diffRows(a: Snapshot, b: Snapshot): DiffRow[] {
  const rows: DiffRow[] = [];
  const push = (key: string, label: string, before: number, after: number, fmt: (v: number) => string, dfmt: (v: number) => string, goodUp: boolean, eps: number, why?: Target) => {
    const d = after - before;
    const tone = Math.abs(d) < eps ? 'dim' : (d > 0) === goodUp ? 'pos' : 'neg';
    rows.push({ key, label, now: fmt(after), delta: Math.abs(d) < eps ? '0' : dfmt(d), tone, why });
  };
  const sm = (v: number) => `${v > 0 ? '+' : '−'}${money(Math.abs(v))}`;
  const sp = (v: number) => signedPct(v, 1);
  const sn = (v: number) => `${v > 0 ? '+' : '−'}${Math.abs(Math.round(v))}`;
  push('treasury', 'Казна', a.treasury, b.treasury, money, sm, true, 0.0005, { view: 'state', tab: 'economy' });
  push('revenue', 'Доходы, в год', a.revenue, b.revenue, money, sm, true, 0.0005, { view: 'state', tab: 'economy' });
  push('expense', 'Расходы, в год', a.expense, b.expense, money, sm, false, 0.0005, { view: 'state', tab: 'economy' });
  push('growth', 'Рост экономики', a.growth, b.growth, (v) => signedPct(v, 1), sp, true, 0.0005, { view: 'state', tab: 'overview' });
  push('inflation', 'Инфляция', a.inflation, b.inflation, (v) => pct(v, 1), sp, false, 0.0005, { view: 'state', tab: 'economy' });
  push('unemployment', 'Безработица', a.unemployment, b.unemployment, (v) => pct(v, 1), sp, false, 0.0005, { view: 'state', tab: 'economy' });
  push('debt', 'Госдолг', a.debt, b.debt, money, sm, false, 0.0005, { view: 'state', tab: 'economy' });
  push('stability', 'Стабильность', a.stability, b.stability, (v) => String(Math.round(v)), sn, true, 0.5, { view: 'state', tab: 'politics' });
  push('legitimacy', 'Легитимность', a.legitimacy, b.legitimacy, (v) => String(Math.round(v)), sn, true, 0.5, { view: 'state', tab: 'politics' });
  push('pop', 'Население', a.pop, b.pop, people, (v) => `${v > 0 ? '+' : '−'}${people(Math.abs(v))}`, true, 1, { view: 'state', tab: 'population' });
  push('army', 'Под ружьём', a.army, b.army, men, (v) => `${v > 0 ? '+' : '−'}${men(Math.abs(v))}`, true, 1, { view: 'army' });
  for (const [g, v] of Object.entries(b.approvals)) {
    push(`g${g}`, `Одобрение: ${GROUP_NAME(g).toLowerCase()}`, a.approvals[g] ?? v, v, (x) => String(Math.round(x)), sn, true, 0.5, { view: 'state', tab: 'politics' });
  }
  return rows;
}

export interface WarRow { id: string; name: string; score: number; delta: number; losses: number; ended: boolean }

/** Войны за ход: счёт сейчас и изменение, наши потери за ход. */
export function warRows(s: GameState, a: Snapshot, b: Snapshot): WarRow[] {
  const ids = new Set([...Object.keys(a.wars), ...Object.keys(b.wars)]);
  return [...ids].map((id) => {
    const w = s.wars.find((x) => x.id === id);
    const before = a.wars[id] ?? 0, after = b.wars[id] ?? before;
    return { id, name: w?.name ?? 'Война', score: after, delta: after - before, losses: Math.max(0, (b.losses?.[id] ?? 0) - (a.losses?.[id] ?? 0)), ended: !(id in b.wars) };
  });
}
