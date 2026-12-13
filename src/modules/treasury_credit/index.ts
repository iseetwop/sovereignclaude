/**
 * DLC «Казна и кредит» (treasury_credit). Детализирует §6 базовых правил:
 * — календарь платежей и прогноз казны по месяцам (разрыв посреди месяца виден заранее);
 * — резервирование средств под обязательства (резерв — часть остатка);
 * — кредиторы со своими условиями: банки, рынок облигаций, государства, суверенные фонды, МВФ;
 * — сделки: номинал, чистая сумма после комиссии, ставка, график, обеспечение, условия;
 * — валютные резервы ЦБ (с учётом замороженных).
 */
import type { Country, GameState, Loan } from '../../core/types';
import type { ModuleDef, ActionResult } from '../../core/modules';
import { annualFlows, marketRate, marketAccess, gdpPerCapita, spend, earn, BUDGET_LINES } from '../../core/systems/economy';
import { opinion } from '../../core/systems/diplomacy';
import { nextId, news, isPlayer, living, sanctions, sum } from '../../core/state';
import { addOrder } from '../../core/actions';
import { addStep, formatDate } from '../../core/calendar';
import { money, pct } from '../../core/format';
import { bumpGroup } from '../../core/systems/politics';

export interface Reservation { id: string; purpose: string; amount: number; created: number }
export interface Offer {
  id: string; lender: string; lenderCountry: string | null; kind: 'banks' | 'bonds' | 'state' | 'fund' | 'imf';
  amount: number; rate: number; years: number; fee: number; collateral: string | null; conditions: string | null;
  expires: number; reasons: string[];
}
export interface Deal {
  id: string; loanId: string; lender: string; nominal: number; net: number; fee: number; rate: number; years: number;
  collateral: string | null; conditions: string | null; signed: number; status: 'serviced' | 'repaid' | 'restructured';
}
export interface TCData { reserved: Reservation[]; offers: Offer[]; deals: Deal[]; lastWarn: number }

const data = (s: GameState): TCData => s.modules.treasury_credit.data as TCData;
export const reservedTotal = (s: GameState) => (s.modules.treasury_credit ? sum(data(s).reserved.map((r) => r.amount)) : 0);
export const freeCash = (s: GameState, c: Country) => c.eco.treasury - (isPlayer(s, c.id) ? reservedTotal(s) : 0);
export const usableReserves = (c: Country) => Math.max(0, c.eco.reserves - (c.flags.frozenReserves ?? 0));

// ---------------------------------------------------------------------------
export interface CalendarItem { day: number; label: string; amount: number; kind: 'in' | 'out'; certainty: 'secured' | 'estimate' }
/** Календарь платежей на 3 месяца вперёд (расчётный день страны игрока — 1-е число). */
export function paymentCalendar(s: GameState, c: Country): CalendarItem[] {
  const fl = annualFlows(s, c);
  const items: CalendarItem[] = [];
  let d = s.clock.day;
  for (let i = 0; i < 3; i++) {
    d = addStep(d, 1, 'month', s.clock.calendar, 1).day;
    const day = d;
    items.push({ day, label: 'Налоговые поступления', amount: (fl.rev.direct + fl.rev.indirect + fl.rev.tariff) / 12, kind: 'in', certainty: 'estimate' });
    if (fl.rev.other) items.push({ day, label: 'Ренты и прочие доходы', amount: fl.rev.other / 12, kind: 'in', certainty: 'estimate' });
    if (fl.rev.aid) items.push({ day, label: 'Субсидии других стран', amount: fl.rev.aid / 12, kind: 'in', certainty: 'secured' });
    items.push({ day, label: 'Текущие расходы бюджета', amount: sum(BUDGET_LINES.map((l) => fl.exp[l] ?? 0)) / 12, kind: 'out', certainty: 'secured' });
    items.push({ day, label: 'Проценты по долгу', amount: fl.exp.interest / 12, kind: 'out', certainty: 'secured' });
    if (fl.exp.aid) items.push({ day, label: 'Субсидии другим странам', amount: fl.exp.aid / 12, kind: 'out', certainty: 'secured' });
    if (fl.exp.projects) items.push({ day, label: 'Платежи по проектам', amount: fl.exp.projects / 12, kind: 'out', certainty: 'secured' });
    for (const l of c.eco.loans) {
      if (l.amortize > 0) items.push({ day, label: `Погашение: ${l.lender}`, amount: Math.min(l.amortize, l.principal), kind: 'out', certainty: 'secured' });
    }
  }
  for (const l of c.eco.loans) if (l.maturity > s.clock.day && l.maturity <= s.clock.day + 95) items.push({ day: l.maturity, label: `Срок погашения: ${l.lender}`, amount: l.principal, kind: 'out', certainty: 'secured' });
  return items.sort((a, b) => a.day - b.day);
}

/** Прогноз свободного остатка на конец каждого из трёх месяцев. */
export function forecast(s: GameState, c: Country): { day: number; free: number }[] {
  const cal = paymentCalendar(s, c);
  let free = freeCash(s, c);
  const out: { day: number; free: number }[] = [];
  const days = [...new Set(cal.map((x) => x.day))].sort((a, b) => a - b);
  for (const d of days) {
    for (const it of cal.filter((x) => x.day === d)) free += it.kind === 'in' ? it.amount : -it.amount;
    out.push({ day: d, free });
  }
  return out;
}

// ---------------------------------------------------------------------------
/** Запрос предложений у кредиторов: каждое — с объяснением, почему такие условия. */
export function requestOffers(s: GameState, c: Country): Offer[] {
  const out: Offer[] = [];
  const base = marketRate(s, c);
  const gdp = c.eco.gdp;
  const acc = marketAccess(s, c);
  const dr = c.eco.debt / Math.max(1e-6, gdp);
  const exp = s.clock.day + 30;
  const common: string[] = [`Рыночная ставка для вас: ${pct(base, 2)}`, `Долг ${pct(dr, 0)} ВВП`];
  if (c.eco.defaults) common.push(`Дефолтов в истории: ${c.eco.defaults}`);
  if (acc.ok) {
    out.push({ id: nextId(s, 'of'), lender: 'Внутренние банки', lenderCountry: null, kind: 'banks', amount: gdp * 0.015, rate: base + 0.005, years: 3, fee: 0.002, collateral: null, conditions: null, expires: exp,
      reasons: [...common, 'Банки готовы дать немного и ненадолго; часть кредита вытеснит частные инвестиции'] });
    const sanc = living(s).filter((x) => sanctions(s, x.id, c.id)).length;
    if (sanc < 10) out.push({ id: nextId(s, 'of'), lender: 'Международный рынок облигаций', lenderCountry: null, kind: 'bonds', amount: gdp * 0.04, rate: base + 0.0075, years: 10, fee: 0.01, collateral: null, conditions: null, expires: exp,
      reasons: [...common, 'Длинные деньги, но в иностранной валюте: девальвация удорожит обслуживание', 'Комиссия организаторов выпуска 1%'] });
  }
  // Государства-кредиторы: богатые и дружественные
  const states = living(s).filter((x) => x.id !== c.id && !x.faction && x.eco.gdp > 400 && x.eco.treasury > 0).map((x) => ({ x, op: opinion(s, x.id, c.id) })).filter((o) => o.op > 25).sort((a, b) => b.op - a.op).slice(0, 2);
  for (const { x, op } of states) {
    out.push({ id: nextId(s, 'of'), lender: `Правительство: ${x.name}`, lenderCountry: x.id, kind: 'state', amount: Math.min(x.eco.gdp * 0.002, gdp * 0.03), rate: Math.max(0.01, base - 0.01 - op / 3000), years: 7, fee: 0, collateral: null,
      conditions: op < 50 ? 'Политическая лояльность: отказ от санкций против кредитора' : null, expires: exp,
      reasons: [`Мнение кредитора о вас: ${Math.round(op)}`, 'Государства дают дешевле рынка, но ждут политической отдачи'] });
  }
  // Суверенные фонды
  for (const fid of ['NOR', 'SAU', 'ARE', 'QAT', 'CHN']) {
    const f = s.countries[fid];
    if (!f?.exists || fid === c.id) continue;
    const op = opinion(s, fid, c.id);
    if (op < 0) continue;
    out.push({ id: nextId(s, 'of'), lender: `Суверенный фонд: ${f.name}`, lenderCountry: fid, kind: 'fund', amount: gdp * 0.01, rate: base + 0.002, years: 5, fee: 0.003,
      collateral: c.eco.reserves > 0 ? 'Доходы от экспорта (часть выручки направляется кредитору при просрочке)' : 'Доли в государственных компаниях', conditions: null, expires: exp,
      reasons: [`Мнение фонда о вас: ${Math.round(op)}`, 'Фонды требуют обеспечение'] });
    break;
  }
  // МВФ
  const pc = gdpPerCapita(c);
  const lastImf = c.flags.lastImf ?? -1e9;
  if ((pc < 30000 || !acc.ok || c.eco.arrears > 0) && s.clock.day - lastImf > 3 * 365 && !c.faction) {
    out.push({ id: nextId(s, 'of'), lender: 'МВФ', lenderCountry: null, kind: 'imf', amount: gdp * 0.04, rate: 0.03, years: 5, fee: 0.005, collateral: null,
      conditions: 'Программа экономии: социальные расходы −10%, управление −5%; повышение косвенных налогов на 1 п.п.', expires: exp,
      reasons: ['Дёшево и надёжно, но условия вызовут недовольство', !acc.ok ? `Рынок закрыт: ${acc.reason}` : 'Доступно странам с доходом ниже среднего или в кризисе'] });
  }
  return out;
}

export function acceptOffer(s: GameState, c: Country, offer: Offer): string {
  const net = offer.amount * (1 - offer.fee);
  const loan: Loan = {
    id: nextId(s, 'l'), lender: offer.lender, principal: offer.amount, rate: offer.rate, start: s.clock.day,
    maturity: s.clock.day + Math.round(offer.years * 365), amortize: offer.kind === 'bonds' ? 0 : offer.amount / (offer.years * 12),
  };
  c.eco.loans.push(loan);
  c.eco.debt += offer.amount;
  c.eco.treasury += net;
  c.eco.acc.fin += offer.amount;
  // Комиссия удержана при выдаче: поступление чистой суммой, комиссия — в расходах месяца
  if (offer.fee > 0) c.eco.acc.exp.fees = (c.eco.acc.exp.fees ?? 0) + offer.amount * offer.fee;
  if (offer.lenderCountry) {
    const L = s.countries[offer.lenderCountry];
    if (L) { spend(L, 'aid', offer.amount); }
  }
  if (offer.kind === 'imf') {
    c.flags.lastImf = s.clock.day;
    c.eco.budget.social *= 0.9; c.eco.budget.admin *= 0.95; c.eco.tax.indirect = Math.min(0.4, c.eco.tax.indirect + 0.01);
    bumpGroup(c, 'pensioners', -8); bumpGroup(c, 'workers', -6); bumpGroup(c, 'officials', -4);
  }
  if (offer.kind === 'banks') c.flags.growthShock = (c.flags.growthShock ?? 0) - (offer.amount / Math.max(1e-6, c.eco.gdp)) * 0.05;
  const d = data(s);
  d.deals.push({ id: nextId(s, 'dl'), loanId: loan.id, lender: offer.lender, nominal: offer.amount, net, fee: offer.amount * offer.fee, rate: offer.rate, years: offer.years, collateral: offer.collateral, conditions: offer.conditions, signed: s.clock.day, status: 'serviced' });
  d.offers = d.offers.filter((o) => o.id !== offer.id);
  return `Получено ${money(net)} (номинал ${money(offer.amount)}, комиссия ${money(offer.amount * offer.fee)}), ставка ${pct(offer.rate, 2)}, срок ${offer.years} лет.`;
}

// ---------------------------------------------------------------------------
const ok = (message: string, orderId?: string): ActionResult => ({ ok: true, message, orderId });
const fail = (message: string): ActionResult => ({ ok: false, message });

export const treasuryCredit: ModuleDef = {
  id: 'treasury_credit', name: 'Казна и кредит', version: '1.0.0', engine: '2.0.0',
  desc: 'Календарь платежей и прогноз казны, резервирование средств, кредиторы со своими условиями, сделки и валютные резервы.',
  init: () => ({ reserved: [], offers: [], deals: [], lastWarn: -1e9 } as TCData),
  validate: (d) => (d && Array.isArray(d.reserved) && Array.isArray(d.offers) && Array.isArray(d.deals) ? null : 'повреждены данные казначейства'),
  annualFlows: (s, c) => {
    const r = usableReserves(c);
    return r > 0 ? { rev: { reserves_income: r * 0.025 } } : null;
  },
  monthly: (s, c) => {
    if (!isPlayer(s, c.id)) return;
    const d = data(s);
    d.offers = d.offers.filter((o) => o.expires > s.clock.day);
    for (const deal of d.deals) if (deal.status === 'serviced' && !c.eco.loans.some((l) => l.id === deal.loanId)) deal.status = 'repaid';
    // Резервы не могут превышать остаток
    let res = reservedTotal(s);
    while (res > Math.max(0, c.eco.treasury) && d.reserved.length) { const r = d.reserved.pop()!; res -= r.amount; news(s, 'economic', 'Резерв снят', `Средства под «${r.purpose}» пришлось вернуть в оборот: остаток казны меньше резервов.`, { scope: c.id, importance: 1 }); }
    // Предупреждение о будущем разрыве
    const f = forecast(s, c);
    const gap = f.find((x) => x.free < 0);
    if (gap && s.clock.day - d.lastWarn > 60) {
      d.lastWarn = s.clock.day;
      s.pending.push({
        id: nextId(s, 'd'), country: c.id, kind: 'module:tc_gap', title: 'Прогноз кассового разрыва',
        text: `Казначейство предупреждает: к ${formatDate(gap.day, s.clock.calendar)} свободный остаток станет отрицательным (${money(gap.free)}). Сейчас свободно ${money(freeCash(s, c))}, зарезервировано ${money(reservedTotal(s))}, валютные резервы ЦБ — ${money(usableReserves(c))}.`,
        options: [
          { id: 'offers', label: 'Запросить предложения кредиторов', hint: 'Появятся в разделе «Казна»; срок действия — 30 дней' },
          { id: 'reserves', label: 'Продать часть валютных резервов', hint: `Покрыть разрыв из резервов ЦБ (до ${money(Math.min(usableReserves(c), -gap.free * 1.2))})` },
          { id: 'cut', label: 'Отложить часть расходов', hint: 'Гражданские статьи −5% до стабилизации' },
          { id: 'ignore', label: 'Не вмешиваться', hint: 'При автоматических займах рынок покроет разрыв, иначе — просрочка' },
        ],
        created: s.clock.day, deadline: s.clock.day + 14, fallback: 'ignore', data: { gap: gap.free }, certainty: 'estimate',
      });
    }
  },
  actions: {
    tc_request_offers: (s) => {
      const c = s.countries[s.player.country];
      const list = requestOffers(s, c);
      data(s).offers = list;
      addOrder(s, 'treasury', 'Запрос условий у кредиторов', `Получено предложений: ${list.length}`, 'done');
      return ok(`Получено предложений: ${list.length}`);
    },
    tc_accept_offer: (s, a) => {
      const c = s.countries[s.player.country];
      const o = data(s).offers.find((x) => x.id === a.id);
      if (!o) return fail('Предложение не найдено или истекло.');
      if (o.expires <= s.clock.day) return fail('Срок предложения истёк.');
      const msg = acceptOffer(s, c, o);
      const ord = addOrder(s, 'treasury', `Сделка: ${o.lender}`, msg, 'done');
      if (o.conditions) ord.consequences.push({ day: s.clock.day, text: `Условия: ${o.conditions}` });
      return ok(msg, ord.id);
    },
    tc_reserve: (s, a) => {
      const c = s.countries[s.player.country];
      const amount = Number(a.amount);
      if (!(amount > 0)) return fail('Сумма должна быть положительной.');
      if (amount > freeCash(s, c)) return fail(`Свободный остаток меньше: ${money(freeCash(s, c))}.`);
      data(s).reserved.push({ id: nextId(s, 'rs'), purpose: String(a.purpose || 'Обязательство'), amount, created: s.clock.day });
      return ok(`Зарезервировано ${money(amount)}: ${a.purpose || 'обязательство'}`);
    },
    tc_release: (s, a) => {
      const d = data(s);
      const r = d.reserved.find((x) => x.id === a.id);
      if (!r) return fail('Резерв не найден.');
      d.reserved = d.reserved.filter((x) => x.id !== a.id);
      return ok(`Резерв «${r.purpose}» освобождён`);
    },
    tc_sell_reserves: (s, a) => {
      const c = s.countries[s.player.country];
      const amount = Math.min(Number(a.amount) || 0, usableReserves(c));
      if (amount <= 0) return fail('Нет доступных валютных резервов.');
      c.eco.reserves -= amount;
      earn(c, 'reserves', amount);
      addOrder(s, 'treasury', 'Продажа валютных резервов', money(amount), 'done');
      return ok(`Продано резервов на ${money(amount)}`);
    },
    tc_buy_reserves: (s, a) => {
      const c = s.countries[s.player.country];
      const amount = Math.min(Number(a.amount) || 0, freeCash(s, c));
      if (amount <= 0) return fail('Нет свободных средств.');
      spend(c, 'reserves', amount);
      c.eco.reserves += amount;
      addOrder(s, 'treasury', 'Покупка валютных резервов', money(amount), 'done');
      return ok(`Куплено резервов на ${money(amount)}`);
    },
    decide: (s, a) => {
      const dec = a.decision;
      if (dec.kind !== 'module:tc_gap') return fail('');
      const c = s.countries[dec.country];
      switch (a.option) {
        case 'offers': { data(s).offers = requestOffers(s, c); return ok(`Получено предложений: ${data(s).offers.length}. Откройте раздел «Казна».`); }
        case 'reserves': {
          const amt = Math.min(usableReserves(c), -dec.data.gap * 1.2);
          if (amt <= 0) return ok('Валютных резервов нет.');
          c.eco.reserves -= amt; earn(c, 'reserves', amt);
          return ok(`Продано резервов на ${money(amt)}.`);
        }
        case 'cut': { for (const l of BUDGET_LINES) if (l !== 'military') c.eco.budget[l] *= 0.95; return ok('Гражданские расходы сокращены на 5%.'); }
        default: return ok('Казначейство продолжает работу в обычном режиме.');
      }
    },
  },
};
