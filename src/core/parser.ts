/**
 * Разбор распоряжений на русском языке в типизированные действия (без внешних сервисов).
 * Нераспознанное записывается как «намерение» и честно помечается как не изменившее мир.
 * Необязательный ИИ-помощник (src/llm) может предлагать действия, но тоже только типизированные.
 */
import type { GameState, BudgetLine, MessageKind } from './types';
import type { Action } from './actions';
import { POLICIES } from './content';
import { TECHS } from './content';
import { PROJECT_TYPES } from './content';
import { provinceNames } from './map/world';
import { living, warsOf, sideOf } from './state';
import { fromShown } from './format';

export type Command = { kind: 'panel'; panel: string } | { kind: 'help' } | { kind: 'save' } | { kind: 'step' };
export interface ParseResult { actions: Action[]; command: Command | null; notes: string[] }

const norm = (t: string) => t.toLowerCase().replace(/ё/g, 'е').replace(/[«»"“”„]/g, '').replace(/\s+/g, ' ').trim();
const stem = (w: string) => (w.length <= 4 ? w : w.slice(0, Math.max(4, w.length - 2)));

/** Поиск страны по названию в любом падеже (по основам слов). */
export function findCountry(s: GameState, text: string): string | null {
  const t = norm(text);
  const words = t.split(/[^а-яa-z0-9-]+/).filter(Boolean);
  let best: string | null = null, bestScore = 0;
  for (const c of living(s)) {
    if (c.faction) continue;
    const nameWords = norm(c.name).split(/[^а-яa-z0-9-]+/).filter(Boolean);
    if (nameWords.length === 0) continue;
    // Аббревиатуры (США, КНДР, ОАЭ) — точное совпадение
    if (c.name === c.name.toUpperCase() && c.name.length <= 5) {
      if (words.includes(nameWords[0])) { const sc = 10; if (sc > bestScore) { best = c.id; bestScore = sc; } }
      continue;
    }
    let hit = 0;
    for (const nw of nameWords) if (words.some((w) => w.startsWith(stem(nw)) || nw.startsWith(stem(w)) && w.length >= 4)) hit++;
    if (hit === nameWords.length) {
      const sc = hit * 3 + nameWords.join('').length / 100;
      if (sc > bestScore) { best = c.id; bestScore = sc; }
    }
  }
  return best;
}

export function findProvince(s: GameState, text: string): number | null {
  const names = provinceNames();
  const t = norm(text);
  let best: number | null = null, bestLen = 0;
  names.forEach((n, i) => {
    const nn = norm(n);
    const st = stem(nn.split(' ')[0]);
    if (st.length >= 3 && t.includes(st) && nn.length > bestLen) {
      // точнее: всё название встречается в тексте (с учётом окончаний первого слова)
      best = i; bestLen = nn.length;
    }
  });
  return best;
}

const num = (t: string): number | null => {
  const m = t.match(/(-?\d+(?:[.,]\d+)?)\s*(трлн|млрд|млн|тыс|%)?/);
  if (!m) return null;
  let v = parseFloat(m[1].replace(',', '.'));
  const unit = m[2];
  if (unit === 'трлн') v *= 1000;
  if (unit === 'млн') v /= 1000;
  return v;
};
/** Сумма денег из текста: игрок пишет в единице эпохи, ядро считает в расчётной. */
const amount = (t: string): number | null => { const v = num(t); return v === null ? null : fromShown(v); };
const percent = (t: string): number | null => {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(%|процент)/);
  return m ? parseFloat(m[1].replace(',', '.')) / 100 : null;
};
const people = (t: string): number | null => {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(тыс|млн)?/);
  if (!m) return null;
  let v = parseFloat(m[1].replace(',', '.'));
  if (m[2] === 'тыс') v *= 1000;
  if (m[2] === 'млн') v *= 1e6;
  return v;
};

const BUDGET_WORDS: [RegExp, BudgetLine][] = [
  [/оборон|армию|армии|военн/, 'military'], [/образован|школ|университ/, 'education'], [/здравоохран|медицин|больниц/, 'health'],
  [/наук|исследован/, 'research'], [/инфраструктур|дорог/, 'infra'], [/социальн|пенси|пособи/, 'social'], [/управлен|аппарат|чиновник/, 'admin'],
  [/суд|правопоряд|полици/, 'court'],
];

const PANELS: [RegExp, string][] = [
  [/^\/?(status|статус|обзор)/, 'overview'], [/^\/?(economy|экономик)/, 'economy'], [/^\/?(military|арми)/, 'military'],
  [/^\/?(diplomacy|дипломат)/, 'diplomacy'], [/^\/?(population|населени)/, 'population'], [/^\/?(technology|наук|технолог)/, 'tech'],
  [/^\/?(news|новост)/, 'news'], [/^\/?(world|мир$)/, 'world'], [/^\/?(projects|проект)/, 'projects'], [/^\/?(laws|bills|закон)/, 'laws'],
  [/^\/?(treasury|credit|казн|кредит)/, 'treasury'], [/^\/?(cities|routes|город|пути)/, 'cities'], [/^\/?(justice|правосуд)/, 'justice'],
  [/^\/?(map|карта)/, 'map'], [/^\/?(time|время)/, 'overview'], [/^\/?(load|загруз)/, 'saves'],
];

export function parseOrder(s: GameState, input: string): ParseResult {
  const t = norm(input);
  const res: ParseResult = { actions: [], command: null, notes: [] };
  if (!t) return res;
  if (/^\/?(help|помощь|справка)$/.test(t)) { res.command = { kind: 'help' }; return res; }
  if (/^\/?(save|сохранить)/.test(t)) { res.command = { kind: 'save' }; return res; }
  if (/^\/?(step|ход|сделать ход)$/.test(t)) { res.command = { kind: 'step' }; return res; }
  if (t.startsWith('/')) {
    for (const [re, panel] of PANELS) if (re.test(t)) { res.command = { kind: 'panel', panel }; return res; }
  }
  const me = s.player.country;

  // Налоги
  if (/налог|ндс|пошлин|тариф|акциз/.test(t)) {
    const p = percent(t);
    if (p !== null) {
      const kind = /пошлин|тариф/.test(t) ? 'tariff' : /ндс|косвенн|акциз/.test(t) ? 'indirect' : 'direct';
      const c = s.countries[me];
      let v = p;
      if (/на\s+\d/.test(t) && /(повыс|увелич|подня)/.test(t)) v = c.eco.tax[kind] + p;
      else if (/на\s+\d/.test(t) && /(сниз|сократ|уменьш|пониз)/.test(t)) v = c.eco.tax[kind] - p;
      res.actions.push({ type: 'set_tax', kind, value: Math.max(0, v) });
      return res;
    }
  }
  // Бюджет
  if (/(расход|бюджет|финансирован)/.test(t) || /(повыс|увелич|сократ|урез|сниз)/.test(t)) {
    for (const [re, line] of BUDGET_WORDS) {
      if (!re.test(t)) continue;
      const c = s.countries[me];
      const p = percent(t);
      if (p === null) break;
      const cur = c.eco.budget[line];
      let v: number;
      if (/вв[пп]/.test(t) && /до/.test(t)) v = p; // «до 3% ВВП»
      else if (/(повыс|увелич|подня|нарас)/.test(t)) v = cur * (1 + p);
      else if (/(сократ|урез|сниз|уменьш)/.test(t)) v = cur * (1 - p);
      else v = p;
      res.actions.push({ type: 'set_budget', line, value: v });
      return res;
    }
  }
  // Долг
  if (/(занять|заём|займ|облигац|кредит на рынке)/.test(t) && !/погас/.test(t)) {
    const v = amount(t);
    if (v) { res.actions.push({ type: 'borrow', amount: v }); return res; }
  }
  if (/погас/.test(t)) { const v = amount(t); if (v) { res.actions.push({ type: 'repay', amount: v }); return res; } }
  if (/(эмисс|напечат|печатн)/.test(t)) {
    const v = /(прекрат|останов|отмен)/.test(t) ? 0 : amount(t);
    if (v !== null) { res.actions.push({ type: 'set_printing', value: v }); return res; }
  }
  // Война и мир
  if (/объяв[а-яёa-z]* войн/.test(t)) {
    const c = findCountry(s, t);
    if (c) { res.actions.push({ type: 'declare_war', target: c }); return res; }
    res.notes.push('Не удалось определить страну.');
  }
  if (/(мир|перемир)/.test(t) && /(заключ|предлож|подпис)/.test(t)) {
    const c = findCountry(s, t);
    const w = warsOf(s, me).find((x) => !c || x.attackers.members.includes(c) || x.defenders.members.includes(c));
    if (w) {
      const side = sideOf(w, me);
      const enemy = side === 'att' ? w.defenders.leader : w.attackers.leader;
      res.actions.push({ type: 'peace', war: w.id, terms: { kind: 'white', winner: me } });
      if (c && c !== enemy) res.notes.push('Мир заключается с лидером вражеской коалиции.');
      return res;
    }
  }
  // Дипломатия
  const proposals: [RegExp, MessageKind][] = [
    [/(оборонительн[а-яёa-z]* союз|союз|альянс)/, 'alliance'], [/ненападен/, 'nap'], [/торгов[а-яёa-z]* (соглашен|договор)|свободн[а-яёa-z]* торгов/, 'trade'],
    [/(прав[а-яёa-z]* прохода|проход войск|военн[а-яёa-z]* доступ)/, 'access'], [/гарант/, 'guarantee'], [/(восстанов[а-яёa-z]* (дип|отнош)|открыть посольств)/, 'embassy'],
  ];
  if (/(предлож|заключ|подпис|договор|восстанов|открыть посольств|гарантир)/.test(t)) {
    for (const [re, kind] of proposals) {
      if (!re.test(t)) continue;
      const c = findCountry(s, t);
      if (c) { res.actions.push({ type: 'propose', kind, to: c }); return res; }
    }
  }
  if (/санкци/.test(t)) {
    const c = findCountry(s, t);
    if (c) { res.actions.push({ type: 'sanction', target: c, on: !/(снять|отмен|убрать)/.test(t) }); return res; }
  }
  if (/(улучш[а-яёa-z]* отнош|визит|переговор)/.test(t)) {
    const c = findCountry(s, t);
    if (c) { res.actions.push({ type: 'improve', target: c }); return res; }
  }
  if (/разорв[а-яёa-z]* (дип|отнош)/.test(t)) {
    const c = findCountry(s, t);
    if (c) { res.actions.push({ type: 'sever', target: c }); return res; }
  }
  if (/(помощ|субсиди)/.test(t) && /(выдел|предостав|оказ|отправ)/.test(t)) {
    const c = findCountry(s, t);
    const v = amount(t);
    if (c && v) { res.actions.push({ type: 'aid', to: c, amount: v, oneOff: !/(ежегод|в год)/.test(t), years: 5 }); return res; }
  }
  // Армия
  if (/мобилизац/.test(t)) {
    const level = /(отмен|прекрат|демобил)/.test(t) ? 0 : /(всеобщ|полн)/.test(t) ? 0.8 : /частичн/.test(t) ? 0.3 : (percent(t) ?? 0.3);
    res.actions.push({ type: 'mobilization', level });
    return res;
  }
  if (/(набрать|призвать|сформир|рекрут)/.test(t)) {
    const n = people(t);
    const p = findProvince(s, t) ?? s.countries[me].capital;
    if (n) { res.actions.push({ type: 'recruit', prov: p, men: n }); return res; }
  }
  if (/(двинуть|отправить|переброс|наступ|перемест)/.test(t)) {
    const armies = Object.values(s.armies).filter((a) => a.owner === me);
    const num1 = t.match(/(\d+)-?(?:я|ю|й)?\s*арми/);
    const army = num1 ? armies.find((a) => a.name.startsWith(`${num1[1]}-я`)) : armies[0];
    const p = findProvince(s, t.replace(/\d+-?(я|ю|й)?\s*арми[а-яёa-z]*/, ''));
    if (army && p !== null) { res.actions.push({ type: 'move', army: army.id, to: p }); return res; }
  }
  // Проекты
  if (/(построить|строить|строительств|возвести|открыть)/.test(t)) {
    const map: [RegExp, string][] = [[/дорог|инфраструктур|желез/, 'infra'], [/завод|промышлен|индустр/, 'industry'], [/электростанц|аэс|гэс/, 'power'], [/университет/, 'university'], [/больниц|медицин/, 'hospital'], [/жиль|дом/, 'housing'], [/укреплен|оборонит/, 'fort'], [/баз/, 'base'], [/порт/, 'port'], [/корабл|флот|верф/, 'shipyard']];
    for (const [re, type] of map) {
      if (!re.test(t)) continue;
      const pt = PROJECT_TYPES.find((x) => x.id === type)!;
      const p = pt.scope === 'country' ? null : (findProvince(s, t) ?? s.countries[me].capital);
      res.actions.push({ type: 'project', project: type, prov: p });
      return res;
    }
  }
  // Наука
  if (/(исследов|разработ|научн|программ)/.test(t)) {
    for (const tech of TECHS) {
      const words = norm(tech.name).split(' ').filter((w) => w.length > 4).map(stem);
      if (words.length && words.every((w) => t.includes(w))) { res.actions.push({ type: 'research', tech: tech.id }); return res; }
    }
  }
  // Законы: по названию варианта
  if (/(закон|ввести|принять|установить|отменить|реформ)/.test(t)) {
    for (const pol of POLICIES) for (const o of pol.options) {
      const words = norm(o.name).split(' ').filter((w) => w.length > 3).map(stem);
      if (words.length && words.every((w) => t.includes(w)) && s.countries[me].laws[pol.id] !== o.id) {
        res.actions.push({ type: 'change_law', policy: pol.id, option: o.id });
        return res;
      }
    }
  }
  res.actions.push({ type: 'intent', text: input.trim() });
  return res;
}

export const HELP_TEXT = `Распоряжения можно отдавать обычным языком, например:
• «повысить НДС до 22%», «снизить подоходный налог на 2%», «пошлины 10%»
• «увеличить расходы на образование на 10%», «оборона до 3% ВВП»
• «занять 50 млрд», «погасить 20 млрд долга», «эмиссия 5 млрд», «прекратить эмиссию»
• «предложить торговое соглашение Японии», «заключить союз с Польшей», «пакт о ненападении с Китаем»
• «ввести санкции против Ирана», «снять санкции с Венесуэлы», «улучшить отношения с Индией»
• «объявить войну …», «заключить мир»
• «частичная мобилизация», «набрать 50 тыс. в Казани», «двинуть 2-ю армию в Харьков»
• «построить университет в Новосибирске», «построить электростанцию в Ташкенте»
• «начать программу малые модульные реакторы», «принять закон всеобщее бесплатное здравоохранение»
Команды: /status /economy /military /diplomacy /population /technology /news /world /projects /laws /treasury /cities /justice /save /help`;
