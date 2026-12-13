/**
 * DLC «Законы и правосудие» (laws_justice).
 * Законопроект проходит стадии: внесение → первое чтение (голосование) → комитет → окончательное
 * чтение (голосование) → конституционный контроль (при независимых судах). Голоса считаются по
 * фракциям групп интересов; «за» нужно больше половины всех мест (две трети — для конституционных).
 * Правосудие: преступность, заключённые, независимость судов, доверие — с объяснимыми причинами.
 * Указ в обход парламента возможен там, где это допускает форма правления, и стоит легитимности.
 */
import type { Country, GameState } from '../../core/types';
import type { ModuleDef, ActionResult } from '../../core/modules';
import { POLICY, lawOption } from '../../content/laws';
import { voteOnLaw, enactLaw, bumpGroup, GROUP_NAME, type VoteResult } from '../../core/systems/politics';
import { lawSum, spend, type Factor } from '../../core/systems/economy';
import { addOrder } from '../../core/actions';
import { nextId, news, chronicle, isPlayer, clamp, sum } from '../../core/state';
import { rand } from '../../core/rng';
import { money, pct } from '../../core/format';
import type { GroupId } from '../../content/groups';

export const BILL_STAGES = ['Внесён', 'Первое чтение', 'Работа в комитете', 'Окончательное чтение', 'Конституционный контроль', 'Подписан'];
const STAGE_DAYS = [7, 1, 21, 1, 14];

export interface Bill {
  id: string; policy: string; option: string; stage: number; stageEnd: number; created: number;
  votes: { stage: number; yes: number; no: number; abstain: number; needed: number; passed: boolean }[];
  status: 'active' | 'passed' | 'failed' | 'withdrawn' | 'struck';
  orderId: string;
}
export interface Justice { crime: number; prisoners: number; political: number; independence: number; trust: number }
export interface LJData { bills: Bill[]; justice: Justice | null; lastAmnesty: number }
const data = (s: GameState): LJData => s.modules.laws_justice.data as LJData;

export function justiceFactors(s: GameState, c: Country): { crime: Factor[]; independence: Factor[] } {
  const crime: Factor[] = [
    { label: 'Базовый уровень', value: 0.25 },
    { label: `Безработица ${pct(c.eco.unemployment, 1)}`, value: c.eco.unemployment * 1.5 },
    { label: 'Нестабильность', value: (1 - c.stability / 100) * 0.25 },
    { label: 'Финансирование судов и полиции', value: -clamp((c.eco.budget.court - 0.005) * 15, -0.1, 0.12) },
    { label: 'Полномочия полиции', value: c.laws.police === 'repressive' ? -0.06 : c.laws.police === 'limited' ? 0.03 : 0 },
    { label: 'Коррупция', value: c.laws.corruption === 'lax' ? 0.08 : c.laws.corruption === 'strict' ? -0.05 : 0 },
    { label: 'Урбанизация', value: c.demo.urban * 0.08 },
  ];
  const independence: Factor[] = [
    { label: 'Судебная система', value: c.laws.courts === 'independent' ? 0.7 : 0.2 },
    { label: 'Свобода прессы', value: c.laws.press === 'free' ? 0.15 : c.laws.press === 'state' ? -0.1 : 0 },
    { label: 'Коррупция', value: c.laws.corruption === 'strict' ? 0.1 : c.laws.corruption === 'lax' ? -0.15 : 0 },
    { label: 'Форма правления', value: ['junta', 'absmon', 'theocracy'].includes(c.laws.constitution) ? -0.15 : 0 },
  ];
  return { crime, independence };
}

function updateJustice(s: GameState, c: Country) {
  const d = data(s);
  const f = justiceFactors(s, c);
  const crimeT = clamp(sum(f.crime.map((x) => x.value)), 0.02, 1);
  const indT = clamp(sum(f.independence.map((x) => x.value)), 0, 1);
  const j = d.justice ?? { crime: crimeT, prisoners: 0, political: 0, independence: indT, trust: 50 };
  j.crime += (crimeT - j.crime) * 0.08;
  j.independence += (indT - j.independence) * 0.1;
  const politicalRate = c.laws.amnesty_policy === 'mass' ? 0.0004 : c.laws.amnesty_policy === 'selective' ? 0.00004 : 0;
  j.political += (c.demo.total * politicalRate - j.political) * 0.1;
  j.prisoners += (c.demo.total * j.crime * 0.0035 + j.political - j.prisoners) * 0.08;
  j.trust = clamp(j.trust + ((j.independence * 70 + 25 - j.crime * 30) - j.trust) * 0.08, 0, 100);
  d.justice = j;
}

function startBill(s: GameState, c: Country, policy: string, option: string, text?: string): ActionResult {
  const pol = POLICY[policy], opt = lawOption(policy, option)!;
  const d = data(s);
  if (d.bills.some((b) => b.status === 'active' && b.policy === policy)) return { ok: false, message: 'По этой политике уже рассматривается законопроект.' };
  const o = addOrder(s, 'law', `Законопроект: ${pol.name} — ${opt.name}`, `${c.legislature!.name}: внесён, первое чтение через ${STAGE_DAYS[0]} дн.`, 'waiting', text);
  d.bills.push({ id: nextId(s, 'b'), policy, option, stage: 0, stageEnd: s.clock.day + STAGE_DAYS[0], created: s.clock.day, votes: [], status: 'active', orderId: o.id });
  return { ok: true, message: `Законопроект внесён в ${c.legislature!.name}`, orderId: o.id };
}

function processBills(s: GameState) {
  const d = data(s);
  const c = s.countries[s.player.country];
  for (const b of d.bills) {
    if (b.status !== 'active' || s.clock.day < b.stageEnd) continue;
    const o = s.orders.find((x) => x.id === b.orderId);
    const pol = POLICY[b.policy], opt = lawOption(b.policy, b.option)!;
    if (b.stage === 1 || b.stage === 3) {
      const v: VoteResult | null = voteOnLaw(c, b.policy, b.option);
      if (!v) { b.stage = 4; }
      else {
        b.votes.push({ stage: b.stage, yes: v.yes, no: v.no, abstain: v.abstain, needed: v.needed, passed: v.passed });
        const blocs = v.blocs.map((x) => `${GROUP_NAME(x.group)} ${x.yes}/${x.no}/${x.abstain}`).join('; ');
        o?.consequences.push({ day: s.clock.day, text: `${BILL_STAGES[b.stage]}: за ${v.yes}, против ${v.no}, воздержались ${v.abstain}; нужно ${v.needed}. По фракциям (за/против/возд.): ${blocs}.` });
        if (!v.passed) {
          b.status = 'failed';
          if (o) o.status = 'failed';
          news(s, 'national', `Законопроект провален: ${opt.name}`, `${BILL_STAGES[b.stage]} — ${v.yes} голосов «за» при необходимых ${v.needed}.`, { scope: c.id, importance: 2 });
          continue;
        }
      }
    }
    b.stage++;
    if (b.stage === 4) {
      // Конституционный контроль — только при независимых судах и для чувствительных законов
      const sensitive = pol.constitutional || (opt.effects.repression ?? 0) > 0.1;
      if (c.laws.courts !== 'independent' || !sensitive) b.stage = 5;
      else {
        const j = data(s).justice;
        const strike = rand(s) < 0.25 + (j ? j.independence * 0.4 : 0.3) - (c.legitimacy - 50) / 200;
        if (strike) {
          b.status = 'struck';
          if (o) { o.status = 'failed'; o.consequences.push({ day: s.clock.day, text: 'Конституционный суд признал закон не соответствующим конституции.' }); }
          news(s, 'national', `Конституционный суд отменил закон: ${opt.name}`, 'Суд счёл, что закон нарушает основные права. Решение окончательное.', { scope: c.id, importance: 2 });
          continue;
        }
        b.stage = 5;
      }
    }
    if (b.stage >= 5) {
      b.status = 'passed';
      enactLaw(s, c, b.policy, b.option);
      if (o) { o.status = 'executing'; o.consequences.push({ day: s.clock.day, text: `Закон подписан. Внедрение ≈ ${pol.months} мес.` }); }
      news(s, 'national', `Закон подписан: ${opt.name}`, `${pol.name}. ${opt.desc}`, { scope: c.id, importance: 1 });
      chronicle(s, `${c.name}: ${pol.name} — ${opt.name}`, 'law', c.id);
      continue;
    }
    b.stageEnd = s.clock.day + STAGE_DAYS[b.stage];
    if (o) o.detail = `${c.legislature?.name ?? 'Парламент'}: стадия «${BILL_STAGES[b.stage]}»`;
  }
  if (d.bills.length > 60) d.bills = d.bills.filter((b) => b.status === 'active' || b.created > s.clock.day - 3 * 365);
}

const ok = (message: string, orderId?: string): ActionResult => ({ ok: true, message, orderId });
const fail = (message: string): ActionResult => ({ ok: false, message });
const DECREE_FORMS = ['pres', 'absmon', 'junta', 'theocracy', 'onepart'];

export const lawsJustice: ModuleDef = {
  id: 'laws_justice', name: 'Законы и правосудие', version: '1.0.0', engine: '2.0.0',
  desc: 'Законопроекты с чтениями и голосованием по фракциям, конституционный контроль, указы, преступность, суды, заключённые, амнистии.',
  init: () => ({ bills: [], justice: null, lastAmnesty: -1e9 } as LJData),
  validate: (d) => (d && Array.isArray(d.bills) ? null : 'повреждены данные законопроектов'),
  daily: (s) => processBills(s),
  monthly: (s, c) => { if (isPlayer(s, c.id)) updateJustice(s, c); },
  growthFactors: (s, c) => {
    if (!isPlayer(s, c.id)) return null;
    const j = data(s).justice;
    if (!j || j.crime < 0.35) return null;
    return [{ label: 'Преступность', value: -(j.crime - 0.35) * 0.02 }];
  },
  actions: {
    bill: (s, a) => startBill(s, s.countries[s.player.country], a.policy, a.option, a.text),
    bill_withdraw: (s, a) => {
      const b = data(s).bills.find((x) => x.id === a.id && x.status === 'active');
      if (!b) return fail('Законопроект не найден.');
      b.status = 'withdrawn';
      const o = s.orders.find((x) => x.id === b.orderId);
      if (o) { o.status = 'cancelled'; o.consequences.push({ day: s.clock.day, text: 'Законопроект отозван.' }); }
      return ok('Законопроект отозван');
    },
    bill_lobby: (s, a) => {
      const c = s.countries[s.player.country];
      const g = c.groups.find((x) => x.id === a.group);
      if (!g) return fail('Нет такой группы.');
      const cost = Math.max(0.01, c.eco.gdp * 0.0002);
      spend(c, 'social', cost);
      bumpGroup(c, g.id as GroupId, 6);
      const o = addOrder(s, 'law', `Переговоры с фракцией: ${GROUP_NAME(g.id)}`, `Программы для избирателей фракции: ${money(cost)}`, 'done');
      return ok(`Одобрение группы «${GROUP_NAME(g.id)}» повышено; это поможет при голосовании`, o.id);
    },
    decree: (s, a) => {
      const c = s.countries[s.player.country];
      if (!DECREE_FORMS.includes(c.laws.constitution)) return fail('Форма правления не позволяет издавать указы с силой закона.');
      const pol = POLICY[a.policy], opt = lawOption(a.policy, a.option);
      if (!pol || !opt) return fail('Нет такого закона.');
      if (pol.constitutional && c.laws.constitution === 'pres') return fail('Конституционные изменения указом президентской республики невозможны.');
      enactLaw(s, c, a.policy, a.option);
      const pen = c.regime === 'dem' ? 8 : c.regime === 'hyb' ? 4 : 1;
      c.legitimacy = clamp(c.legitimacy - pen, 0, 100);
      bumpGroup(c, 'specialists', -4);
      const o = addOrder(s, 'law', `Указ: ${pol.name} — ${opt.name}`, `В обход парламента. Легитимность −${pen}.`, 'executing');
      news(s, 'national', `Указ: ${opt.name}`, 'Решение принято без парламента.', { scope: c.id, importance: 1 });
      return ok('Указ подписан', o.id);
    },
    amnesty: (s) => {
      const c = s.countries[s.player.country];
      const d = data(s);
      if (s.clock.day - d.lastAmnesty < 2 * 365) return fail('Амнистия проводилась менее двух лет назад.');
      d.lastAmnesty = s.clock.day;
      const j = d.justice;
      if (j) { j.prisoners *= 0.7; j.crime = Math.min(1, j.crime + 0.04); j.political *= 0.2; }
      bumpGroup(c, 'specialists', 4); bumpGroup(c, 'youth', 4); bumpGroup(c, 'security', -5); bumpGroup(c, 'pensioners', -2);
      const o = addOrder(s, 'justice', 'Амнистия', 'Освобождена треть заключённых, включая политических', 'done');
      news(s, 'national', 'Объявлена амнистия', 'Из мест заключения освобождены тысячи людей.', { scope: c.id, importance: 1 });
      return ok('Амнистия проведена', o.id);
    },
    crime_campaign: (s) => {
      const c = s.countries[s.player.country];
      const cost = Math.max(0.01, c.eco.gdp * 0.0005);
      spend(c, 'court', cost);
      const j = data(s).justice;
      if (j) j.crime = Math.max(0.02, j.crime - 0.05);
      bumpGroup(c, 'security', 3); bumpGroup(c, 'pensioners', 2); bumpGroup(c, 'youth', -1);
      const o = addOrder(s, 'justice', 'Кампания против преступности', `Затраты ${money(cost)}`, 'done');
      return ok('Кампания начата', o.id);
    },
  },
};
export { lawSum };
