/**
 * Единая точка входа для распоряжений игрока (§3 оригинала: приказ → статус → последствия).
 * Интерфейс, текстовый разбор и необязательный ИИ-помощник создают только типизированные действия;
 * ядро проверяет их и записывает в журнал решений.
 */
import type { BudgetLine, CountryId, GameState, MessageKind, Order, OrderStatus, ProvinceId } from './types';
import { POLICY, lawOption } from './content';
import { TECH } from './content';
import { PROJECT_TYPE } from './content';
import { clamp, nextId, news, atWar, warBetween, sideOf, treatyBetween, chronicle, sanctions, relGet, isPlayer } from './state';
import { borrowMarket, repayMarket, marketAccess, declareDefault, BUDGET_LINES, BUDGET_NAMES, projectCost } from './systems/economy';
import { voteOnLaw, enactLaw, GROUP_NAME } from './systems/politics';
import { startResearch, startProject, cancelProject, normalizeShares } from './systems/development';
import { recruit, disband, orderMove, mergeArmies, splitArmy, setMobilization } from './systems/military';
import { sendMessage, imposeSanctions, liftSanctions, improveRelations, severRelations, breakTreaty, leaveOrganization, resolvePlayerMessage, KIND_NAMES, TREATY_NAMES } from './systems/diplomacy';
import { declareWar, peaceSummary, countryWarGoal, type PeaceTerms } from './systems/war';
import { resolveEventDecision } from './systems/events';
import { resolveStoryDecision } from './systems/stories';
import { moduleAction, moduleActive, type ActionResult } from './modules';
import { money, pct, men as fmtMen } from './format';
import { provinceNames } from './map/world';

export type Action =
  | { type: 'set_tax'; kind: 'direct' | 'indirect' | 'tariff'; value: number }
  | { type: 'set_budget'; line: BudgetLine; value: number }
  | { type: 'set_printing'; value: number }
  | { type: 'borrow'; amount: number }
  | { type: 'repay'; amount: number }
  | { type: 'delegation'; key: 'autoBudget' | 'autoBorrow' | 'autoDecisions' | 'autoDiplomacy'; value: boolean }
  | { type: 'change_law'; policy: string; option: string }
  | { type: 'research'; tech: string }
  | { type: 'research_stop'; id: string }
  | { type: 'research_share'; id: string; share: number }
  | { type: 'project'; project: string; prov: ProvinceId | null }
  | { type: 'project_cancel'; id: string }
  | { type: 'recruit'; prov: ProvinceId; men: number }
  | { type: 'disband'; army: string }
  | { type: 'move'; army: string; to: ProvinceId }
  | { type: 'army_stop'; army: string }
  | { type: 'merge'; armies: string[] }
  | { type: 'split'; army: string }
  | { type: 'mobilization'; level: number }
  | { type: 'declare_war'; target: CountryId }
  | { type: 'propose'; kind: MessageKind; to: CountryId; terms?: Record<string, any> }
  | { type: 'peace'; war: string; terms: PeaceTerms }
  | { type: 'break_treaty'; id: string }
  | { type: 'sanction'; target: CountryId; on: boolean }
  | { type: 'improve'; target: CountryId }
  | { type: 'sever'; target: CountryId }
  | { type: 'aid'; to: CountryId; amount: number; oneOff: boolean; years?: number }
  | { type: 'ultimatum'; to: CountryId; provinces: ProvinceId[] }
  | { type: 'leave_org'; org: string }
  | { type: 'join_org'; org: string }
  | { type: 'decide'; decision: string; option: string }
  | { type: 'intent'; text: string }
  | { type: 'capital'; prov: ProvinceId }
  | { type: 'module'; name: string; args: Record<string, any> };

export type { ActionResult };

const ok = (message: string, orderId?: string): ActionResult => ({ ok: true, message, orderId });
const fail = (message: string): ActionResult => ({ ok: false, message });

export function addOrder(s: GameState, kind: string, title: string, detail: string, status: OrderStatus, text?: string): Order {
  const o: Order = { id: nextId(s, 'o'), day: s.clock.day, country: s.player.country, kind, title, detail, status, consequences: [], text };
  s.orders.push(o);
  if (s.orders.length > 800) s.orders.splice(0, s.orders.length - 800);
  return o;
}

/** Сливает однотипные правки за один день (ползунки), чтобы журнал не засорялся. */
function upsertOrder(s: GameState, kind: string, title: string, detail: string, text?: string): Order {
  const last = [...s.orders].reverse().find((o) => o.kind === kind && o.day === s.clock.day && o.title === title);
  if (last) { last.detail = detail; return last; }
  return addOrder(s, kind, title, detail, 'done', text);
}

export function dispatch(s: GameState, a: Action, text?: string): ActionResult {
  const me = s.player.country;
  const c = s.countries[me];
  if (!c?.exists) return fail('Государство игрока не существует.');
  switch (a.type) {
    case 'set_tax': {
      const max = a.kind === 'direct' ? 0.7 : a.kind === 'indirect' ? 0.4 : 0.6;
      const v = clamp(a.value, 0, max);
      const names = { direct: 'Прямые налоги', indirect: 'Косвенные налоги', tariff: 'Импортные пошлины' };
      c.eco.tax[a.kind] = v;
      const o = upsertOrder(s, 'tax', names[a.kind], `Ставка: ${pct(v, 1)} (привычная обществу — ${pct(c.expect.tax[a.kind], 1)})`, text);
      return ok(`${names[a.kind]}: ${pct(v, 1)}`, o.id);
    }
    case 'set_budget': {
      if (!BUDGET_LINES.includes(a.line)) return fail('Нет такой статьи бюджета.');
      const v = clamp(a.value, 0, a.line === 'military' ? 0.4 : 0.3);
      c.eco.budget[a.line] = v;
      const o = upsertOrder(s, 'budget', BUDGET_NAMES[a.line], `${pct(v, 2)} ВВП ≈ ${money(v * c.eco.gdp)} в год`, text);
      return ok(`${BUDGET_NAMES[a.line]}: ${pct(v, 2)} ВВП`, o.id);
    }
    case 'set_printing': {
      const v = Math.max(0, a.value);
      c.eco.printing = v;
      const o = upsertOrder(s, 'printing', 'Денежная эмиссия', v > 0 ? `${money(v)} в месяц` : 'Остановлена', text);
      if (v > 0 && c.laws.cbank === 'independent') o.consequences.push({ day: s.clock.day, text: 'Центробанк публично возражает: рынки повышают премию за риск.' });
      return ok(v > 0 ? `Эмиссия: ${money(v)} в месяц` : 'Эмиссия остановлена', o.id);
    }
    case 'borrow': {
      const acc = marketAccess(s, c);
      if (!acc.ok) return fail(`Занять не удалось: ${acc.reason}.`);
      if (!(a.amount > 0)) return fail('Сумма должна быть положительной.');
      borrowMarket(s, c, a.amount);
      const o = addOrder(s, 'borrow', 'Выпуск облигаций', `${money(a.amount)} под ${pct(c.eco.marketRate, 2)} годовых`, 'done', text);
      return ok(`Размещено облигаций на ${money(a.amount)}`, o.id);
    }
    case 'repay': {
      const x = repayMarket(c, a.amount);
      if (x <= 0) return fail('Нечем гасить: в казне нет свободных средств или долга нет.');
      const o = addOrder(s, 'repay', 'Досрочное погашение долга', money(x), 'done', text);
      return ok(`Погашено долга: ${money(x)}`, o.id);
    }
    case 'delegation': {
      s.player.delegation[a.key] = a.value;
      const names = { autoBudget: 'бюджет и налоги', autoBorrow: 'покрытие дефицита займами', autoDecisions: 'обычные решения по событиям', autoDiplomacy: 'ответы на обычные дипломатические предложения' };
      return ok(`Поручено аппарату: ${names[a.key]} — ${a.value ? 'да' : 'нет'}`);
    }
    case 'change_law': return changeLaw(s, a.policy, a.option, text);
    case 'research': {
      const r = startResearch(s, c, a.tech);
      if (typeof r === 'string') return fail(r);
      const o = addOrder(s, 'research', `Научная программа: ${TECH[a.tech].name}`, `Финансирование из научного бюджета (${pct(c.eco.budget.research, 2)} ВВП)`, 'executing', text);
      return ok(`Начата программа «${TECH[a.tech].name}»`, o.id);
    }
    case 'research_stop': {
      const p = c.tech.programs.find((x) => x.id === a.id);
      if (!p) return fail('Программа не найдена.');
      p.status = p.status === 'paused' ? 'active' : 'paused';
      normalizeShares(c);
      return ok(p.status === 'paused' ? 'Программа приостановлена' : 'Программа возобновлена');
    }
    case 'research_share': {
      const p = c.tech.programs.find((x) => x.id === a.id);
      if (!p) return fail('Программа не найдена.');
      p.share = clamp(a.share, 0.01, 10);
      normalizeShares(c);
      return ok('Распределение научного бюджета изменено');
    }
    case 'project': {
      const t = PROJECT_TYPE[a.project];
      if (!t) return fail('Нет такого проекта.');
      const o = addOrder(s, 'project', `${t.name}${a.prov !== null ? ` — ${provinceNames()[a.prov]}` : ''}`, `Смета ≈ ${money(projectCost(s, a.project, a.prov, c))}, срок ≈ ${t.months} мес. при полной загрузке аппарата`, 'received', text);
      const p = startProject(s, c, a.project, a.prov, o.id);
      if (typeof p === 'string') { o.status = 'failed'; o.consequences.push({ day: s.clock.day, text: p }); return fail(p); }
      o.status = 'executing';
      return ok(`Начат проект «${p.title}»`, o.id);
    }
    case 'project_cancel': {
      const p = s.projects.find((x) => x.id === a.id && x.country === me);
      if (!p) return fail('Проект не найден.');
      cancelProject(s, p);
      return ok('Проект отменён');
    }
    case 'recruit': {
      const r = recruit(s, c, a.prov, a.men);
      if (typeof r === 'string') return fail(r);
      const o = addOrder(s, 'recruit', `Набор: ${r.name}`, `${fmtMen(r.men)} чел. в провинции ${provinceNames()[a.prov]}; обучение ≈ 4–6 мес.`, 'executing', text);
      return ok(`Сформирована ${r.name}: ${fmtMen(r.men)} чел., идёт обучение`, o.id);
    }
    case 'disband': {
      const ar = s.armies[a.army];
      if (!ar || ar.owner !== me) return fail('Армия не найдена.');
      disband(s, ar);
      addOrder(s, 'disband', `Расформирование: ${ar.name}`, 'Личный состав возвращается в резерв', 'done', text);
      return ok('Армия расформирована');
    }
    case 'move': {
      const ar = s.armies[a.army];
      if (!ar || ar.owner !== me) return fail('Армия не найдена.');
      if (!orderMove(s, ar, a.to)) return fail('Нет пути: туда нельзя пройти (нет права прохода, нет флота для переправы или путь отрезан противником).');
      return ok(`${ar.name}: марш на ${provinceNames()[a.to]} (${ar.path.length} переход.)`);
    }
    case 'army_stop': {
      const ar = s.armies[a.army];
      if (!ar || ar.owner !== me) return fail('Армия не найдена.');
      ar.path = [];
      ar.move = 0;
      if (ar.status === 'moving') ar.status = 'idle';
      return ok(`${ar.name}: марш остановлен, войска на месте`);
    }
    case 'merge': {
      const r = mergeArmies(s, a.armies);
      return typeof r === 'string' ? fail(r) : ok(`Армии объединены: ${r.name}`);
    }
    case 'split': {
      const ar = s.armies[a.army];
      if (!ar || ar.owner !== me) return fail('Армия не найдена.');
      const r = splitArmy(s, ar);
      return typeof r === 'string' ? fail(r) : ok(`Выделена ${r.name}`);
    }
    case 'mobilization': {
      setMobilization(c, a.level);
      const o = upsertOrder(s, 'mobilization', 'Мобилизация', a.level <= 0 ? 'Отменена' : `Уровень ${pct(a.level, 0)}: резерв растёт, экономика и общество платят`, text);
      return ok(a.level > 0 ? `Мобилизация: ${pct(a.level, 0)}` : 'Мобилизация отменена', o.id);
    }
    case 'declare_war': {
      const t = s.countries[a.target];
      if (!t) return fail('Нет такой страны.');
      const goal = countryWarGoal(s, c, t);
      const w = declareWar(s, me, a.target, goal);
      if (typeof w === 'string') return fail(w);
      const o = addOrder(s, 'war', `Объявление войны: ${t.name}`, `Цель: ${goal}`, 'executing', text);
      return ok(`Объявлена война стране ${t.name}`, o.id);
    }
    case 'propose': {
      const t = s.countries[a.to];
      if (!t?.exists) return fail('Нет такой страны.');
      if (a.to === me) return fail('Нельзя вести переговоры с самим собой.');
      if (['alliance', 'nap', 'trade', 'access'].includes(a.kind) && treatyBetween(s, a.kind as any, me, a.to)) return fail('Такой договор уже действует.');
      if (a.kind !== 'peace' && atWar(s, me, a.to) && a.kind !== 'embassy') return fail('Сначала нужно заключить мир.');
      if (a.kind === 'embassy' && relGet(s, me, a.to).embassy) return fail('Дипломатические отношения уже есть.');
      if (s.messages.some((m) => m.from === me && m.to === a.to && m.kind === a.kind && ['in_transit', 'considering', 'reply_in_transit'].includes(m.status))) return fail('Предложение уже рассматривается.');
      const o = addOrder(s, 'diplomacy', `${KIND_NAMES[a.kind]}: ${t.name}`, 'Послание направлено; ответ — после рассмотрения (обычно 1–4 недели)', 'waiting', text);
      sendMessage(s, { kind: a.kind, from: me, to: a.to, terms: a.terms ?? {}, orderId: o.id });
      return ok(`Предложение направлено: ${KIND_NAMES[a.kind]} — ${t.name}`, o.id);
    }
    case 'peace': {
      const w = s.wars.find((x) => x.id === a.war && x.status === 'active');
      if (!w) return fail('Война не найдена.');
      const side = sideOf(w, me);
      if (!side) return fail('Мы не участвуем в этой войне.');
      const myLead = side === 'att' ? w.attackers.leader : w.defenders.leader;
      if (myLead !== me) return fail('Мир заключает лидер коалиции.');
      const enemy = side === 'att' ? w.defenders.leader : w.attackers.leader;
      const terms = { ...a.terms, war: w.id, summary: peaceSummary(s, a.terms) };
      const o = addOrder(s, 'peace', `Мирное предложение: ${s.countries[enemy].name}`, terms.summary, 'waiting', text);
      sendMessage(s, { kind: 'peace', from: me, to: enemy, terms, orderId: o.id });
      return ok('Мирное предложение направлено', o.id);
    }
    case 'break_treaty': {
      const t = s.treaties.find((x) => x.id === a.id && x.parties.includes(me) && x.status === 'in_force');
      if (!t) return fail('Договор не найден.');
      breakTreaty(s, t, me);
      addOrder(s, 'diplomacy', `Расторжение: ${TREATY_NAMES[t.type]}`, t.parties.filter((p) => p !== me).map((p) => s.countries[p]?.name).join(', '), 'done', text);
      return ok('Договор расторгнут');
    }
    case 'sanction': {
      const t = s.countries[a.target];
      if (!t) return fail('Нет такой страны.');
      const err = a.on ? imposeSanctions(s, me, a.target) : liftSanctions(s, me, a.target);
      if (err) return fail(err);
      const o = addOrder(s, 'sanction', `${a.on ? 'Санкции против' : 'Снятие санкций:'} ${t.name}`, a.on ? 'Ограничение торговли и финансов' : 'Торговля восстанавливается', 'done', text);
      return ok(a.on ? `Введены санкции против страны ${t.name}` : `Санкции против страны ${t.name} сняты`, o.id);
    }
    case 'improve': {
      const t = s.countries[a.target];
      if (!t) return fail('Нет такой страны.');
      const err = improveRelations(s, me, a.target);
      if (err) return fail(err);
      const o = addOrder(s, 'diplomacy', `Переговоры и визит: ${t.name}`, 'Отношения улучшаются', 'done', text);
      return ok(`Проведены переговоры со страной ${t.name}`, o.id);
    }
    case 'sever': {
      const t = s.countries[a.target];
      if (!t) return fail('Нет такой страны.');
      if (!relGet(s, me, a.target).embassy) return fail('Отношения уже разорваны.');
      severRelations(s, me, a.target);
      addOrder(s, 'diplomacy', `Разрыв дипотношений: ${t.name}`, 'Посольства закрыты', 'done', text);
      return ok('Дипломатические отношения разорваны');
    }
    case 'aid': {
      const t = s.countries[a.to];
      if (!t) return fail('Нет такой страны.');
      if (!(a.amount > 0)) return fail('Сумма должна быть положительной.');
      const o = addOrder(s, 'aid', `Помощь стране ${t.name}`, `${money(a.amount)}${a.oneOff ? ' единовременно' : ` в год, ${a.years ?? 5} лет`}`, 'waiting', text);
      sendMessage(s, { kind: 'subsidy', from: me, to: a.to, terms: { amount: a.amount, oneOff: a.oneOff, years: a.years ?? 5, direction: 'offer' }, orderId: o.id });
      return ok('Предложение помощи направлено', o.id);
    }
    case 'ultimatum': {
      const t = s.countries[a.to];
      if (!t) return fail('Нет такой страны.');
      const provs = a.provinces.filter((p) => s.provinces[p].o === a.to);
      if (!provs.length) return fail('Укажите провинции этой страны.');
      const o = addOrder(s, 'ultimatum', `Ультиматум: ${t.name}`, `Требование передать провинций: ${provs.length}. Отказ — война.`, 'waiting', text);
      sendMessage(s, { kind: 'ultimatum', from: me, to: a.to, terms: { provinces: provs }, orderId: o.id });
      return ok('Ультиматум предъявлен', o.id);
    }
    case 'leave_org': {
      if (!c.organizations.includes(a.org)) return fail('Мы не состоим в этой организации.');
      leaveOrganization(s, me, a.org);
      addOrder(s, 'org', `Выход из организации`, s.organizations.find((o) => o.id === a.org)?.name ?? a.org, 'done', text);
      return ok('Выход из организации оформлен');
    }
    case 'join_org': {
      const org = s.organizations.find((o) => o.id === a.org);
      if (!org) return fail('Организация не найдена.');
      if (org.members.includes(me)) return fail('Мы уже состоим в этой организации.');
      const o = addOrder(s, 'org', `Заявка на вступление: ${org.name}`, 'Решение принимают члены организации (около месяца)', 'waiting', text);
      sendMessage(s, { kind: 'join_org', from: me, to: org.members[0] ?? me, terms: { org: org.id }, orderId: o.id });
      return ok('Заявка подана', o.id);
    }
    case 'decide': return resolveDecision(s, a.decision, a.option, false);
    case 'capital': {
      const ps = s.provinces[a.prov];
      if (!ps || ps.o !== me || ps.c !== me) return fail('Столицу можно перенести только в свою подконтрольную провинцию.');
      const cost = Math.max(0.05, c.eco.gdp * 0.002);
      c.capital = a.prov;
      c.eco.treasury -= cost;
      c.eco.acc.exp.admin = (c.eco.acc.exp.admin ?? 0) + cost;
      c.flags.stabShock = (c.flags.stabShock ?? 0) - 4;
      const o = addOrder(s, 'capital', 'Перенос столицы', `${provinceNames()[a.prov]}; затраты ${money(cost)}`, 'done', text);
      return ok('Столица перенесена', o.id);
    }
    case 'intent': {
      const o = addOrder(s, 'intent', 'Намерение', a.text, 'intent', a.text);
      o.consequences.push({ day: s.clock.day, text: 'Распоряжение не распознано как действие игры. Оно записано в журнал как намерение и не меняет мир. Попробуйте сформулировать иначе или воспользуйтесь панелями.' });
      return { ok: false, message: 'Распоряжение записано как намерение: подходящего действия не найдено.', orderId: o.id };
    }
    case 'module': {
      const r = moduleAction(s, a.name, a.args);
      return r ?? fail('Действие недоступно: модуль не подключён.');
    }
  }
}

function changeLaw(s: GameState, policy: string, option: string, text?: string): ActionResult {
  const c = s.countries[s.player.country];
  const pol = POLICY[policy];
  const opt = lawOption(policy, option);
  if (!pol || !opt) return fail('Нет такого закона.');
  if (pol.module && !moduleActive(s, pol.module)) return fail('Закон доступен с дополнением «Законы и правосудие».');
  if (c.laws[policy] === option) return fail('Этот вариант уже действует.');
  // С дополнением законопроекты проходят чтения
  if (moduleActive(s, 'laws_justice') && c.legislature) {
    const r = moduleAction(s, 'bill', { policy, option, text });
    if (r) return r;
  }
  const o = addOrder(s, 'law', `${pol.name}: ${opt.name}`, '', 'received', text);
  const vote = voteOnLaw(c, policy, option);
  if (vote) {
    const blocs = vote.blocs.map((b) => `${GROUP_NAME(b.group)}: ${b.yes} за / ${b.no} против / ${b.abstain} возд.`).join('; ');
    o.detail = `${c.legislature!.name}: за ${vote.yes}, против ${vote.no}, воздержались ${vote.abstain} из ${vote.total}; нужно ${vote.needed}${pol.constitutional ? ' (две трети — конституционный закон)' : ''}.`;
    o.consequences.push({ day: s.clock.day, text: `Голосование по фракциям: ${blocs}.` });
    if (!vote.passed) {
      o.status = 'failed';
      news(s, 'national', `Законопроект отклонён: ${opt.name}`, o.detail, { scope: c.id, importance: 1 });
      return { ok: false, message: `Законопроект не набрал голосов: ${vote.yes} из необходимых ${vote.needed}.`, orderId: o.id };
    }
  } else {
    o.detail = 'Указ главы государства (законодательного органа нет).';
  }
  enactLaw(s, c, policy, option);
  o.status = 'executing';
  o.consequences.push({ day: s.clock.day, text: `Закон принят. Внедрение займёт около ${pol.months} мес. при нормальной загрузке аппарата.` });
  news(s, 'national', `Принят закон: ${opt.name}`, `${pol.name}. ${opt.desc}`, { scope: c.id, importance: 1 });
  chronicle(s, `${c.name}: ${pol.name} — ${opt.name}`, 'law', c.id);
  return ok(`Закон принят: ${opt.name}`, o.id);
}

/** Применить выбор по решению (игроком или по истечении срока). */
export function resolveDecision(s: GameState, id: string, option: string, auto: boolean): ActionResult {
  const idx = s.pending.findIndex((d) => d.id === id);
  if (idx < 0) return fail('Решение не найдено.');
  const d = s.pending[idx];
  s.pending.splice(idx, 1);
  const c = s.countries[d.country];
  const optLabel = d.options.find((o) => o.id === option)?.label ?? option;
  let result = '';
  if (d.kind === 'cash_gap' && c) {
    const gap = c.eco.arrears;
    if (option === 'borrow') { if (!borrowMarket(s, c, gap * 1.5)) { c.eco.printing += gap / 3; result = 'Рынок отказал; пришлось включить эмиссию.'; } else result = `Размещено облигаций на ${money(gap * 1.5)}.`; }
    else if (option === 'print') { c.eco.printing += gap / 3; result = `Эмиссия ${money(gap / 3)} в месяц на ближайшие месяцы.`; }
    else if (option === 'cut') { for (const l of BUDGET_LINES) if (l !== 'military') c.eco.budget[l] *= 0.9; result = 'Гражданские расходы сокращены на 10%.'; }
    else if (option === 'default') { declareDefault(s, c, 0.4); result = 'Объявлен дефолт.'; }
  } else if (d.kind === 'diplomacy') {
    resolvePlayerMessage(s, d.data.message, option === 'accept');
    result = option === 'accept' ? 'Предложение принято.' : 'Предложение отклонено.';
  } else if (d.kind.startsWith('event:')) {
    result = resolveEventDecision(s, d, option);
  } else if (d.kind.startsWith('module:')) {
    const r = moduleAction(s, 'decide', { decision: d, option });
    result = r?.message ?? '';
  } else if (d.kind.startsWith('story:')) {
    result = resolveStoryDecision(s, d, option, auto);
  }
  if (isPlayer(s, d.country)) {
    const o = addOrder(s, 'decision', d.title, `${auto ? 'Срок истёк — принят вариант по умолчанию' : 'Выбрано'}: ${optLabel}`, 'done');
    if (result) o.consequences.push({ day: s.clock.day, text: result });
  }
  return ok(result || `Решение принято: ${optLabel}`);
}

export const _forTests = { warBetween, sanctions };
