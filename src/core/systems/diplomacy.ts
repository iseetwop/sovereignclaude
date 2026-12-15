/**
 * Дипломатия: мнение и доверие, послания (доставка, рассмотрение, ответ — не мгновенно),
 * объяснимые решения ИИ, договоры, санкции, посольства, помощь, организации.
 */
import type { Country, CountryId, DiploMessage, GameState, MessageKind, Treaty, TreatyType } from '../types';
import { RIVALS, FRIENDS, ORGS, eraGeneration } from '../content';
import { URGENT_MESSAGE_KINDS } from '../urgency';
import { CULTURE_GROUP } from '../content';
import {
  clamp, relGet, relMut, addOpinion, addTrust, atWar, warBetween, treatyBetween, sanctions, sameOrg, nextId, news, chronicle,
  isPlayer, warsOf, defensiveAllies, enemiesOf, sideOf, ownedProvs, sum, living, modeFactor,
} from '../state';
import { prov } from '../map/world';
import { militaryStrength } from './military';
import { spend, earn } from './economy';
import { money } from '../format';
import type { Factor } from './economy';
import { rand } from '../rng';

const pairMap = (rows: [string, string, number][]) => {
  const m = new Map<string, number>();
  for (const [a, b, v] of rows) { m.set(`${a}>${b}`, v); m.set(`${b}>${a}`, v); }
  return m;
};
/** Таблицы соперников и друзей активной эпохи; пересобираются при смене эпохи. */
let pairsGen = -1;
let RIVAL = new Map<string, number>(), FRIEND = new Map<string, number>();
function pairs() {
  if (pairsGen !== eraGeneration()) { RIVAL = pairMap(RIVALS); FRIEND = pairMap(FRIENDS); pairsGen = eraGeneration(); }
  return { RIVAL, FRIEND };
}

export const KIND_NAMES: Record<MessageKind, string> = {
  alliance: 'Оборонительный союз', nap: 'Пакт о ненападении', trade: 'Торговое соглашение', access: 'Право прохода войск',
  guarantee: 'Гарантия независимости', peace: 'Мирный договор', ultimatum: 'Ультиматум', embassy: 'Восстановление дипотношений',
  subsidy: 'Финансовая помощь', demand_peace: 'Требование мира', call_to_arms: 'Призыв к оружию', join_org: 'Вступление в организацию',
};
export const TREATY_NAMES: Record<TreatyType, string> = {
  alliance: 'Оборонительный союз', nap: 'Пакт о ненападении', trade: 'Торговое соглашение', access: 'Право прохода', guarantee: 'Гарантия',
  subsidy: 'Субсидия', ceasefire: 'Перемирие', peace: 'Мирный договор (перемирие)', sanction: 'Санкции',
};

export const OVERLORD_LABEL: Record<NonNullable<Country['overlord']>['kind'], string> = {
  dominion: 'Доминион: общий монарх и особые связи', nominal: 'Признаём центральное правительство', puppet: 'Зависимость от покровителя',
};
export const OVERLORD_KIND: Record<NonNullable<Country['overlord']>['kind'], string> = {
  dominion: 'доминион', nominal: 'номинальное подчинение', puppet: 'зависимое государство',
};

/**
 * Лояльность зависимого государства покровителю: к ней стремится текущее значение (медленно).
 * Каждое слагаемое объяснимо; эпоха задаёт исходное значение на старте.
 */
export function loyaltyFactors(s: GameState, c: Country): Factor[] {
  const o = c.overlord;
  const O = o ? s.countries[o.id] : undefined;
  if (!o || !O?.exists) return [];
  const f: Factor[] = [{ label: 'Устройство отношений', value: o.kind === 'dominion' ? 55 : o.kind === 'puppet' ? 45 : 30 }];
  f.push({ label: 'Мнение о покровителе', value: clamp(opinion(s, c.id, o.id) * 0.25, -20, 20) });
  const ratio = (militaryStrength(s, o.id) + 1) / (militaryStrength(s, c.id) + 1);
  f.push({ label: 'Соотношение сил', value: clamp(Math.log2(ratio) * 4, -15, 20) });
  if (O.stability < 45) f.push({ label: 'Слабость покровителя', value: -(45 - O.stability) * 0.4 });
  if (warBetween(s, c.id, o.id)) f.push({ label: 'Война с покровителем', value: -60 });
  const enemies = [...enemiesOf(s, o.id)];
  if (enemies.some((e) => atWar(s, c.id, e))) f.push({ label: 'Общий враг', value: 10 });
  return f;
}
export const loyaltyTarget = (s: GameState, c: Country) => clamp(sum(loyaltyFactors(s, c).map((x) => x.value)), 0, 100);

// ---------------------------------------------------------------------------
/** Мнение a о b с разложением на причины. */
export function opinionFactors(s: GameState, a: CountryId, b: CountryId): Factor[] {
  const A = s.countries[a], B = s.countries[b];
  const f: Factor[] = [];
  if (!A || !B) return f;
  const war = warBetween(s, a, b);
  if (war) f.push({ label: 'Состояние войны', value: -80 });
  const { RIVAL, FRIEND } = pairs();
  const rv = RIVAL.get(`${a}>${b}`);
  if (rv && !(A.flags[`reconciled:${b}`])) f.push({ label: 'Историческое соперничество', value: -rv });
  const fr = FRIEND.get(`${a}>${b}`);
  if (fr) f.push({ label: 'Традиционная близость', value: fr });
  if (sameOrg(s, a, b, true)) f.push({ label: 'Союзники по военному блоку', value: 25 });
  else if (treatyBetween(s, 'alliance', a, b)) f.push({ label: 'Оборонительный союз', value: 25 });
  const econOrgs = s.organizations.filter((o) => !o.defense && o.members.includes(a) && o.members.includes(b)).length;
  if (econOrgs) f.push({ label: 'Общие организации', value: Math.min(15, econOrgs * 6) });
  if (treatyBetween(s, 'nap', a, b)) f.push({ label: 'Пакт о ненападении', value: 8 });
  if (treatyBetween(s, 'trade', a, b)) f.push({ label: 'Торговое соглашение', value: 8 });
  if (treatyBetween(s, 'subsidy', b, a)) f.push({ label: 'Получаем от них помощь', value: 15 });
  if (sanctions(s, b, a)) f.push({ label: 'Они ввели против нас санкции', value: -25 });
  if (sanctions(s, a, b)) f.push({ label: 'Мы ввели против них санкции', value: -10 });
  if (A.overlord?.id === b) f.push({ label: OVERLORD_LABEL[A.overlord.kind], value: 5 + A.overlord.loyalty * 0.35 });
  if (B.overlord?.id === a) f.push({ label: 'Зависимое от нас государство', value: B.overlord.kind === 'dominion' ? 25 : 15 });
  const cga = CULTURE_GROUP[A.culture], cgb = CULTURE_GROUP[B.culture];
  if (A.culture === B.culture) f.push({ label: 'Общий народ', value: 12 });
  else if (cga && cga === cgb) f.push({ label: 'Родственная культура', value: 6 });
  if (A.religion === B.religion) f.push({ label: 'Общая религия', value: 4 });
  if (A.regime === B.regime) f.push({ label: 'Сходный политический строй', value: A.regime === 'dem' ? 10 : 6 });
  else if ((A.regime === 'dem' && B.regime === 'aut') || (A.regime === 'aut' && B.regime === 'dem')) f.push({ label: 'Противоположный политический строй', value: -12 });
  const claims = A.ai.claims.some((p) => s.provinces[p].o === b) || B.ai.claims.some((p) => s.provinces[p].o === a);
  if (claims) f.push({ label: 'Территориальный спор', value: -25 });
  // Война против нашего союзника
  const allies = defensiveAllies(s, a);
  if (allies.some((x) => atWar(s, x, b))) f.push({ label: 'Воюют с нашим союзником', value: -30 });
  if (B.reputation < 40) f.push({ label: 'Дурная репутация', value: -(40 - B.reputation) * 0.4 });
  const r = relGet(s, a, b);
  if (r.opinion) f.push({ label: 'Накопленная история отношений', value: r.opinion });
  let mods = 0;
  for (const m of r.mods) if (m.until > s.clock.day) mods += m.v;
  if (mods) f.push({ label: 'Недавние события', value: mods });
  if (!r.embassy) f.push({ label: 'Дипломатические отношения разорваны', value: -10 });
  return f;
}
export const opinion = (s: GameState, a: CountryId, b: CountryId) => clamp(sum(opinionFactors(s, a, b).map((x) => x.value)), -100, 100);
export const trust = (s: GameState, a: CountryId, b: CountryId) => clamp(relGet(s, a, b).trust * 0.6 + (s.countries[b]?.reputation ?? 50) * 0.4, 0, 100);

/** Соседство (общая сухопутная граница). */
export function neighbors(s: GameState, a: CountryId): Set<CountryId> {
  const out = new Set<CountryId>();
  for (const p of ownedProvs(s, a)) for (const n of prov(p).nb) { const o = s.provinces[n].o; if (o && o !== a) out.add(o); }
  return out;
}

// ---------------------------------------------------------------------------
/** Срок рассмотрения предложения: государства отвечают не сразу. */
function considerDays(s: GameState, kind: MessageKind, to: CountryId): number {
  const base: Partial<Record<MessageKind, number>> = { alliance: 21, nap: 14, trade: 14, access: 10, guarantee: 10, peace: 7, ultimatum: 5, embassy: 7, subsidy: 5, demand_peace: 7, call_to_arms: 3, join_org: 30 };
  return Math.round((base[kind] ?? 10) * (0.7 + rand(s) * 0.6) * modeFactor(s, 'diplomacy'));
}

export function sendMessage(s: GameState, m: { kind: MessageKind; from: CountryId; to: CountryId; terms: Record<string, any>; orderId?: string }): DiploMessage {
  const r = relGet(s, m.from, m.to);
  // Связь мгновенная (2026), но без посольства переговоры идут через посредников — дольше
  const arrive = s.clock.day + (r.embassy ? 0 : 3);
  const msg: DiploMessage = {
    id: nextId(s, 'm'), kind: m.kind, from: m.from, to: m.to, terms: m.terms, sent: s.clock.day, arrive,
    decide: arrive + considerDays(s, m.kind, m.to), replyArrive: null, status: 'in_transit', reasons: [], orderId: m.orderId,
  };
  s.messages.push(msg);
  if (isPlayer(s, m.to)) {
    // Игрок сам принимает решение: создаётся пункт для решения в момент прибытия
    msg.decide = null;
  }
  return msg;
}

/** Оценка предложения получателем: сумма причин > 0 — согласие. */
export function evaluate(s: GameState, msg: Pick<DiploMessage, 'kind' | 'from' | 'to' | 'terms'>): { score: number; reasons: Factor[] } {
  const { kind, from, to, terms } = msg;
  const A = s.countries[from], B = s.countries[to];
  const r: Factor[] = [];
  const op = opinion(s, to, from);
  const tr = trust(s, to, from);
  const add = (label: string, value: number) => { if (Math.abs(value) >= 0.5) r.push({ label, value: Math.round(value) }); };
  const myStr = militaryStrength(s, to), theirStr = militaryStrength(s, from);
  const threats = [...enemiesOf(s, to)];
  const rivalsOfMe = B.ai.rivals;
  switch (kind) {
    case 'alliance': {
      add('Мнение о вас', op * 0.6);
      add('Доверие', (tr - 50) * 0.4);
      const common = A.ai.rivals.filter((x) => rivalsOfMe.includes(x)).length;
      add('Общие соперники', common * 15);
      add('Ваша военная мощь', clamp(Math.log2((theirStr + 1) / (myStr + 1)) * 6, -10, 15));
      const theirWars = warsOf(s, from).length;
      add('Вы ведёте войну — нас втянут', -theirWars * 30);
      add('Осторожность правительства', -B.ai.caution * 20);
      add('Базовая неохота связывать себя обязательствами', -25);
      if (A.regime !== B.regime) add('Разный политический строй', -10);
      break;
    }
    case 'nap': {
      add('Мнение о вас', op * 0.4);
      add('Нам выгоден мир на этой границе', neighbors(s, to).has(from) ? 15 : 5);
      add('Мы планируем войну против вас', B.ai.target === from ? -60 : 0);
      add('Ваша военная мощь пугает', clamp(Math.log2((theirStr + 1) / (myStr + 1)) * 8, 0, 20));
      add('Базовая сдержанность', -5);
      break;
    }
    case 'trade': {
      add('Мнение о вас', op * 0.4);
      add('Взаимная торговля', ((B.trade[from] ?? 0) + (A.trade[to] ?? 0)) * 150);
      add('Курс на открытость', (B.ai.trade - 0.5) * 30);
      if (B.laws.trade === 'protectionist') add('Протекционизм', -20);
      if (sanctions(s, to, from)) add('Мы держим против вас санкции', -50);
      add('Базовое согласие', 5);
      break;
    }
    case 'access': {
      add('Мнение о вас', op * 0.5);
      add('Доверие', (tr - 50) * 0.5);
      add('Опасение пустить чужие войска', -25);
      const enemiesOfThem = [...enemiesOf(s, from)];
      if (enemiesOfThem.some((e) => opinion(s, to, e) > 20)) add('Вы воюете с нашими друзьями', -40);
      break;
    }
    case 'guarantee': {
      add('Нам нужна защита', clamp(threats.length * 20 + rivalsOfMe.length * 5, 0, 40));
      add('Мнение о вас', op * 0.3);
      add('Базовое согласие', 10);
      break;
    }
    case 'subsidy': {
      const amt = Number(terms.amount) || 0;
      if (terms.direction === 'request') {
        // Просьба о помощи: получатель (to) должен платить
        add('Мнение о вас', op * 0.6);
        add('Сумма относительно бюджета', -clamp((amt / Math.max(0.01, B.eco.revenue)) * 400, 0, 80));
        add('Состояние казны', B.eco.treasury > B.eco.expense / 6 ? 5 : -20);
        add('Базовая неохота платить', -20);
      } else {
        add('Деньги не пахнут', 40);
        if (op < -30) add('Не хотим быть обязанными', -30);
      }
      break;
    }
    case 'embassy': {
      add('Мнение о вас', op * 0.5);
      add('Базовая готовность к диалогу', 20);
      if (atWar(s, from, to)) add('Идёт война', -60);
      break;
    }
    case 'ultimatum': {
      // Требование уступить провинции под угрозой войны
      const provs: number[] = terms.provinces ?? [];
      const ratio = (theirStr + 1) / (myStr + 1);
      add('Соотношение сил', clamp(Math.log2(ratio) * 25, -40, 50));
      add('Готовность союзников защитить нас', -defensiveAllies(s, to).reduce((x, al) => x + militaryStrength(s, al), 0) / Math.max(1, theirStr) * 30);
      add('Цена уступки', -20 - provs.length * 6);
      add('Национальная гордость', -30);
      break;
    }
    case 'join_org': {
      const org = s.organizations.find((o) => o.id === terms.org);
      if (!org) { add('Организация не найдена', -100); break; }
      // Решает «организация»: среднее мнение членов о кандидате
      const ops = org.members.filter((m) => s.countries[m]?.exists).map((m) => opinion(s, m, from));
      const avg = ops.length ? sum(ops) / ops.length : 0;
      const min = ops.length ? Math.min(...ops) : 0;
      add('Среднее мнение членов', avg * 0.8);
      if (min < -20) add('Есть член, готовый наложить вето', -40);
      const def = ORGS.find((o) => o.id === org.id);
      if (org.id === 'eu' || org.id === 'nato') {
        if (A.regime !== 'dem') add('Требование демократического строя', -60);
        if (warsOf(s, from).length) add('Кандидат ведёт войну', -40);
        const eur = ['weur', 'neur', 'seur', 'ceur', 'eeur'].includes(prov(A.capital).mr) || (org.id === 'nato' && ['nam'].includes(prov(A.capital).mr));
        if (!eur) add('Не та географическая зона', -100);
      }
      void def;
      add('Процедура требует консенсуса', -10);
      break;
    }
    case 'call_to_arms': {
      const war = s.wars.find((w) => w.id === terms.war);
      if (!war || war.status !== 'active') { add('Война уже окончена', -100); break; }
      const enemy = terms.side === 'def' ? war.attackers.leader : war.defenders.leader;
      add('Союзнический долг', sameOrg(s, to, from, true) ? 55 : 45);
      if (B.overlord?.id === from) add('Зависимость от призывающего', (B.overlord.loyalty - 40) * 0.8);
      add('Мнение о союзнике', op * 0.3);
      add('Мнение о противнике', -opinion(s, to, enemy) * 0.3);
      const eStr = militaryStrength(s, enemy);
      add('Опасность противника', -clamp(Math.log2((eStr + 1) / (myStr + 1)) * 10, -10, 35));
      if (s.countries[enemy]?.nuclear && !B.nuclear) add('Ядерная держава-противник', -15);
      if (warsOf(s, to).length) add('Мы уже воюем', -20);
      add('Осторожность', -B.ai.caution * 15);
      if (terms.side === 'att') add('Это наступательная война', -35);
      break;
    }
    case 'peace':
    case 'demand_peace':
      break;
  }
  return { score: sum(r.map((x) => x.value)), reasons: r };
}

// ---------------------------------------------------------------------------
/** Ежедневная обработка посланий. */
export function dailyDiplomacy(s: GameState) {
  const day = s.clock.day;
  for (const m of s.messages) {
    if (m.status === 'in_transit' && day >= m.arrive) {
      m.status = 'considering';
      if (isPlayer(s, m.to)) createPlayerDecision(s, m);
    }
    if (m.status === 'considering' && m.decide !== null && day >= m.decide) {
      aiRespond(s, m);
    }
    if (m.status === 'reply_in_transit' && m.replyArrive !== null && day >= m.replyArrive) {
      m.status = m.terms._accepted ? 'accepted' : 'rejected';
      deliverReply(s, m);
    }
  }
  // Чистка старых посланий
  if (s.messages.length > 300) s.messages = s.messages.filter((m) => ['in_transit', 'considering', 'reply_in_transit'].includes(m.status) || m.sent > day - 365);
}

function aiRespond(s: GameState, m: DiploMessage) {
  const kind = m.kind;
  if (kind === 'peace' || kind === 'demand_peace') {
    // Обработка в war-модуле через actions (условия мира)
    const res = peaceEval(s, m);
    finishResponse(s, m, res.score > 0, res.reasons);
    return;
  }
  const res = evaluate(s, m);
  finishResponse(s, m, res.score > 0, res.reasons);
}

/** Для мира — отдельная оценка (импорт war.ts создал бы цикл, поэтому вызов через реестр). */
let peaceEvaluator: ((s: GameState, m: DiploMessage) => { score: number; reasons: Factor[] }) | null = null;
let peaceApplier: ((s: GameState, m: DiploMessage) => void) | null = null;
let callToArmsApplier: ((s: GameState, m: DiploMessage) => void) | null = null;
let ultimatumRejected: ((s: GameState, m: DiploMessage) => void) | null = null;
export function registerWarHooks(h: { evalPeace: typeof peaceEvaluator; applyPeace: typeof peaceApplier; applyCall: typeof callToArmsApplier; onUltimatumRejected: typeof ultimatumRejected }) {
  peaceEvaluator = h.evalPeace; peaceApplier = h.applyPeace; callToArmsApplier = h.applyCall; ultimatumRejected = h.onUltimatumRejected;
}
function peaceEval(s: GameState, m: DiploMessage) {
  return peaceEvaluator ? peaceEvaluator(s, m) : { score: -1, reasons: [] };
}

export function finishResponse(s: GameState, m: DiploMessage, accepted: boolean, reasons: Factor[]) {
  m.reasons = reasons.map((r) => `${r.label}: ${r.value > 0 ? '+' : ''}${r.value}`);
  m.terms._accepted = accepted;
  m.status = 'reply_in_transit';
  const r = relGet(s, m.to, m.from);
  m.replyArrive = s.clock.day + (r.embassy ? 0 : 3);
  if (accepted) applyAccepted(s, m);
  else applyRejected(s, m);
  if (m.replyArrive <= s.clock.day) { m.status = accepted ? 'accepted' : 'rejected'; deliverReply(s, m); }
}

function deliverReply(s: GameState, m: DiploMessage) {
  if (!isPlayer(s, m.from)) return;
  const to = s.countries[m.to];
  const ok = m.status === 'accepted';
  const title = `${to.name}: ${ok ? 'согласие' : 'отказ'} — ${KIND_NAMES[m.kind]}`;
  const why = m.reasons.length ? ` Учтённые соображения: ${m.reasons.join('; ')}.` : '';
  news(s, 'national', title, `${ok ? 'Предложение принято.' : 'Предложение отклонено.'}${why}`, { scope: s.player.country, importance: 2, certainty: 'estimate' });
  if (m.orderId) {
    const o = s.orders.find((x) => x.id === m.orderId);
    if (o) {
      o.status = ok ? 'done' : 'failed';
      o.consequences.push({ day: s.clock.day, text: ok ? 'Сторона согласилась.' : `Отказ. ${m.reasons.slice(0, 3).join('; ')}` });
    }
  }
}

export function makeTreaty(s: GameState, type: TreatyType, parties: CountryId[], terms: Record<string, any> = {}, years: number | null = null): Treaty {
  const t: Treaty = {
    id: nextId(s, 't'), type, parties, signed: s.clock.day, inForce: s.clock.day, until: years ? s.clock.day + Math.round(years * 365) : null,
    status: 'in_force', terms,
  };
  s.treaties.push(t);
  return t;
}

function applyAccepted(s: GameState, m: DiploMessage) {
  const A = s.countries[m.from], B = s.countries[m.to];
  const imp = isPlayer(s, m.from) || isPlayer(s, m.to) ? 2 : A.eco.gdp + B.eco.gdp > 2000 ? 1 : 0;
  switch (m.kind) {
    case 'alliance': case 'nap': case 'trade': case 'access':
      if (!treatyBetween(s, m.kind, m.from, m.to)) makeTreaty(s, m.kind, [m.from, m.to], {}, m.kind === 'nap' ? 10 : null);
      addOpinion(s, m.to, m.from, 5); addOpinion(s, m.from, m.to, 5);
      news(s, 'world', `${A.name} и ${B.name}: ${TREATY_NAMES[m.kind].toLowerCase()}`, 'Стороны подписали договор.', { scope: isPlayer(s, m.to) ? m.to : m.from, importance: imp });
      chronicle(s, `${TREATY_NAMES[m.kind]}: ${A.name} — ${B.name}`, 'treaty', m.from);
      break;
    case 'guarantee':
      makeTreaty(s, 'guarantee', [m.from, m.to]);
      news(s, 'world', `${A.name} гарантирует независимость страны ${B.name}`, 'Нападение на гаранта будет означать войну с гарантом.', { scope: m.from, importance: imp });
      break;
    case 'subsidy': {
      const amt = Number(m.terms.amount) || 0;
      const payer = m.terms.direction === 'request' ? m.to : m.from;
      const recv = payer === m.from ? m.to : m.from;
      if (m.terms.oneOff) {
        const P = s.countries[payer], Rr = s.countries[recv];
        spend(P, 'aid', amt); earn(Rr, 'aid', amt);
      } else makeTreaty(s, 'subsidy', [payer, recv], { amount: amt, purpose: m.terms.purpose ?? 'Финансовая помощь' }, Number(m.terms.years) || 5);
      addOpinion(s, recv, payer, Math.min(25, 5 + (amt / Math.max(0.01, s.countries[recv].eco.gdp)) * 300), 'aid', 1825);
      news(s, 'economic', `${s.countries[payer].name} предоставляет помощь стране ${s.countries[recv].name}`, `${money(amt)}${m.terms.oneOff ? ' единовременно' : ' в год'}.`, { scope: isPlayer(s, payer) ? payer : recv, importance: imp });
      break;
    }
    case 'embassy':
      relMut(s, m.from, m.to).embassy = true;
      relMut(s, m.to, m.from).embassy = true;
      addOpinion(s, m.to, m.from, 5);
      news(s, 'world', `${A.name} и ${B.name} восстановили дипломатические отношения`, 'Посольства вновь открываются.', { scope: m.from, importance: imp });
      break;
    case 'ultimatum': {
      for (const p of (m.terms.provinces ?? []) as number[]) if (s.provinces[p].o === m.to) {
        s.provinces[p].o = m.from; s.provinces[p].c = m.from; s.provinces[p].integ = 0.2; s.mapRev++;
      }
      addOpinion(s, m.to, m.from, -40);
      addTrust(s, m.to, m.from, -30);
      news(s, 'world', `${B.name} уступила требованиям страны ${A.name}`, `Под угрозой войны передано провинций: ${(m.terms.provinces ?? []).length}.`, { scope: isPlayer(s, m.to) ? m.to : m.from, importance: 2 });
      break;
    }
    case 'join_org': {
      const org = s.organizations.find((o) => o.id === m.terms.org);
      if (org && !org.members.includes(m.from)) {
        org.members.push(m.from);
        A.organizations.push(org.id);
        news(s, 'world', `${A.name} вступает в ${org.name}`, 'Решение принято членами организации.', { scope: m.from, importance: imp + 1 });
        chronicle(s, `${A.name} вступает в ${org.name}`, 'org', m.from);
      }
      break;
    }
    case 'call_to_arms':
      if (callToArmsApplier) callToArmsApplier(s, m);
      break;
    case 'peace': case 'demand_peace':
      if (peaceApplier) peaceApplier(s, m);
      break;
  }
}

function applyRejected(s: GameState, m: DiploMessage) {
  if (m.kind === 'call_to_arms') {
    addTrust(s, m.from, m.to, -25);
    addOpinion(s, m.from, m.to, -20, 'betrayal', 3650);
    const A = s.countries[m.from], B = s.countries[m.to];
    news(s, 'world', `${B.name} отказывается вступить в войну на стороне страны ${A.name}`, 'Союзнические обязательства не выполнены.', { scope: isPlayer(s, m.from) ? m.from : m.to, importance: isPlayer(s, m.from) || isPlayer(s, m.to) ? 2 : 1 });
  }
  if (m.kind === 'ultimatum' && ultimatumRejected) ultimatumRejected(s, m);
}

/** Игрок — получатель: превращаем послание в решение. */
function createPlayerDecision(s: GameState, m: DiploMessage) {
  const A = s.countries[m.from];
  // Поручение (§3 оригинала): обычные предложения аппарат решает сам — той же оценкой, что и ИИ.
  if (s.player.delegation.autoDiplomacy && !URGENT_MESSAGE_KINDS.has(m.kind)) {
    const ev = evaluate(s, m);
    const accepted = ev.score > 0;
    finishResponse(s, m, accepted, ev.reasons);
    const why = ev.reasons.slice(0, 3).map((r) => `${r.label} ${r.value > 0 ? '+' : ''}${r.value}`).join('; ');
    news(s, 'national', `По поручению: ${accepted ? 'принято' : 'отклонено'} предложение страны ${A.name}`,
      `${KIND_NAMES[m.kind]}. Аппарат решил по вашему поручению${why ? `; соображения: ${why}` : ''}.`, { scope: m.to, importance: 2 });
    return;
  }
  const ev = m.kind === 'peace' || m.kind === 'demand_peace' ? peaceEval(s, { ...m, to: m.to }) : evaluate(s, m);
  const adv = ev.reasons.length ? `Советники оценивают предложение так: ${ev.reasons.map((r) => `${r.label} ${r.value > 0 ? '+' : ''}${r.value}`).join('; ')}.` : '';
  let text = '';
  switch (m.kind) {
    case 'call_to_arms': {
      const war = s.wars.find((w) => w.id === m.terms.war);
      text = `${A.name} просит выполнить союзнические обязательства и вступить в войну «${war?.name ?? ''}». Отказ подорвёт доверие союзников.`;
      break;
    }
    case 'subsidy':
      text = m.terms.direction === 'request'
        ? `${A.name} просит финансовую помощь: ${money(Number(m.terms.amount))}${m.terms.oneOff ? ' единовременно' : ' в год'}.`
        : `${A.name} предлагает нам финансовую помощь: ${money(Number(m.terms.amount))}.`;
      break;
    case 'ultimatum':
      text = `${A.name} требует передать провинций: ${(m.terms.provinces ?? []).length}. В случае отказа — война.`;
      break;
    case 'peace': case 'demand_peace':
      text = `${A.name} предлагает мир. Условия: ${m.terms.summary ?? ''}.`;
      break;
    default:
      text = `${A.name} предлагает: ${KIND_NAMES[m.kind].toLowerCase()}.`;
  }
  s.pending.push({
    id: nextId(s, 'd'), country: m.to, kind: 'diplomacy', title: `${A.name}: ${KIND_NAMES[m.kind]}`, text: `${text} ${adv}`.trim(),
    options: [
      { id: 'accept', label: 'Принять', hint: 'Ответ будет передан сразу' },
      { id: 'reject', label: 'Отклонить', hint: m.kind === 'ultimatum' ? 'Это означает войну' : 'Отношения могут ухудшиться' },
    ],
    created: s.clock.day, deadline: s.clock.day + (m.kind === 'ultimatum' ? 7 : 30), fallback: 'reject', data: { message: m.id }, certainty: 'fact',
  });
  news(s, 'national', `Послание от страны ${A.name}`, text, { scope: m.to, importance: 2 });
}

export function resolvePlayerMessage(s: GameState, msgId: string, accept: boolean) {
  const m = s.messages.find((x) => x.id === msgId);
  if (!m || m.status !== 'considering') return;
  finishResponse(s, m, accept, []);
}

// ---------------------------------------------------------------------------
export function imposeSanctions(s: GameState, a: CountryId, b: CountryId): string | null {
  if (sanctions(s, a, b)) return 'Санкции уже действуют.';
  makeTreaty(s, 'sanction', [a, b]);
  addOpinion(s, b, a, -20);
  // Торговое соглашение разрывается
  for (const t of s.treaties) if (t.type === 'trade' && t.status === 'in_force' && t.parties.includes(a) && t.parties.includes(b)) t.status = 'terminated';
  news(s, 'economic', `${s.countries[a].name} вводит санкции против страны ${s.countries[b].name}`, 'Торговля и финансовые операции ограничены.', { scope: isPlayer(s, b) ? b : a, importance: isPlayer(s, a) || isPlayer(s, b) ? 2 : 1 });
  return null;
}
export function liftSanctions(s: GameState, a: CountryId, b: CountryId): string | null {
  const t = treatyBetween(s, 'sanction', a, b);
  if (!t) return 'Санкций нет.';
  t.status = 'terminated';
  addOpinion(s, b, a, 10);
  news(s, 'economic', `${s.countries[a].name} снимает санкции со страны ${s.countries[b].name}`, 'Торговые ограничения отменены.', { scope: isPlayer(s, b) ? b : a, importance: isPlayer(s, a) || isPlayer(s, b) ? 2 : 1 });
  return null;
}

export function breakTreaty(s: GameState, t: Treaty, by: CountryId) {
  t.status = 'terminated';
  for (const p of t.parties) if (p !== by) {
    addOpinion(s, p, by, t.type === 'alliance' ? -30 : -12);
    addTrust(s, p, by, t.type === 'alliance' ? -20 : -8);
  }
  if (t.type === 'alliance' || t.type === 'nap') s.countries[by].reputation = clamp(s.countries[by].reputation - 3, 0, 100);
}

/** Визит/переговоры для улучшения отношений: требует денег и времени, эффект накапливается. */
export function improveRelations(s: GameState, a: CountryId, b: CountryId): string | null {
  const A = s.countries[a];
  const cost = Math.max(0.005, A.eco.gdp * 0.00002);
  const key = `visit:${b}`;
  if ((A.flags[key] ?? -1e9) > s.clock.day - 90) return 'Переговоры с этой страной уже шли в последние 3 месяца.';
  spend(A, 'diplomacy', cost);
  A.flags[key] = s.clock.day;
  const r = relMut(s, b, a);
  const gain = clamp(8 + (60 - Math.abs(r.opinion)) * 0.05, 3, 12);
  addOpinion(s, b, a, gain);
  addTrust(s, b, a, 3);
  return null;
}

export function severRelations(s: GameState, a: CountryId, b: CountryId) {
  relMut(s, a, b).embassy = false;
  relMut(s, b, a).embassy = false;
  addOpinion(s, b, a, -25);
  news(s, 'world', `${s.countries[a].name} разрывает дипломатические отношения со страной ${s.countries[b].name}`, 'Послы отозваны, посольства закрыты.', { scope: a, importance: isPlayer(s, a) || isPlayer(s, b) ? 2 : 1 });
}

export function leaveOrganization(s: GameState, a: CountryId, orgId: string) {
  const org = s.organizations.find((o) => o.id === orgId);
  if (!org) return;
  org.members = org.members.filter((m) => m !== a);
  s.countries[a].organizations = s.countries[a].organizations.filter((o) => o !== orgId);
  for (const m of org.members) addOpinion(s, m, a, -15);
  news(s, 'world', `${s.countries[a].name} выходит из ${org.name}`, 'Решение вызвало резкую реакцию прежних партнёров.', { scope: a, importance: 2 });
  chronicle(s, `${s.countries[a].name} выходит из ${org.name}`, 'org', a);
}

/** Ежемесячно: истечение договоров, затухание временных модификаторов, выплаты субсидий без денег. */
export function monthlyDiplomacy(s: GameState) {
  const day = s.clock.day;
  for (const t of s.treaties) {
    if (t.status === 'in_force' && t.until !== null && day >= t.until) {
      t.status = 'expired';
      if (t.parties.includes(s.player.country)) news(s, 'national', `Истёк срок договора: ${TREATY_NAMES[t.type]}`, `Стороны: ${t.parties.map((p) => s.countries[p]?.name).join(', ')}.`, { scope: s.player.country, importance: 1 });
    }
    // Субсидия прекращается, если плательщик не существует
    if (t.status === 'in_force' && t.parties.some((p) => !s.countries[p]?.exists)) t.status = 'terminated';
  }
  // Лояльность зависимых государств медленно следует за обстоятельствами
  for (const c of Object.values(s.countries)) {
    if (!c.overlord) continue;
    if (!c.exists || !s.countries[c.overlord.id]?.exists) { delete c.overlord; continue; }
    c.overlord.loyalty = clamp(c.overlord.loyalty + (loyaltyTarget(s, c) - c.overlord.loyalty) * 0.05, 0, 100);
  }
  if (s.treaties.length > 1500) s.treaties = s.treaties.filter((t) => t.status === 'in_force' || t.status === 'ratification' || t.signed > day - 3650);
  for (const k of Object.keys(s.relations)) {
    const r = s.relations[k];
    r.mods = r.mods.filter((m) => m.until > day);
    // Накопленное мнение медленно возвращается к норме, доверие — к 50
    r.opinion *= 0.99;
    r.trust += (50 - r.trust) * 0.01;
    if (!r.mods.length && Math.abs(r.opinion) < 0.5 && Math.abs(r.trust - 50) < 0.5 && r.embassy) delete s.relations[k];
  }
}

export function countriesSorted(s: GameState): Country[] {
  return living(s).filter((c) => !c.faction).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}
export { sideOf };
