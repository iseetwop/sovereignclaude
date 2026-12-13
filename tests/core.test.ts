import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { toJDN, fromJDN, addStep, isLeap } from '../src/core/calendar';
import { seedRng, rand } from '../src/core/rng';
import { tallyVote, decide } from '../src/core/systems/politics';
import { tickDay } from '../src/core/engine';
import { serialize, loadSave } from '../src/core/save';
import { dispatch } from '../src/core/actions';
import { parseOrder } from '../src/core/parser';
import { checkModuleSet, checkSaveModules } from '../src/core/modules';
import { evaluate } from '../src/core/systems/diplomacy';
import { atWar } from '../src/core/state';
import { resolveDecision } from '../src/core/actions';
import { game } from './helpers';

const ORIGINALS: Record<string, string> = {
  'original/README.md': '5ef0469d7f2dc6352f661ada41d72b9eac8ef61caf0b4daccd45815b1fae8633',
  'original/SOVEREIGN_CITIES_AND_TRADE_ROUTES.md': '1527dba7b684bd20b2423ec080cc400a2823798e1ce228aa76ffcd60a18fbcc5',
  'original/SOVEREIGN_LAWS_AND_JUSTICE.md': 'ced2bed5e2372dbd687845622a38afbf9962185c3f3cbef6dc925c970cb89f36',
  'original/SOVEREIGN_MANUAL.md': 'faa461e4aaad88aa9852683c5df6ae120b282c12effba1c0ebfc7ac40948e612',
  'original/SOVEREIGN_MASTER_PROMPT.md': '908aac9847f93c3e56d070d7ce2efae78d86ec1c0e6d85ee00b5d157cbd62574',
  'original/SOVEREIGN_TREASURY_AND_CREDIT.md': '776d26ad315021ee699544e3fb9de578ec296b5efa5d30b5e60f6fb7590ae078',
};

describe('оригинальные файлы', () => {
  it('не изменены (SHA-256)', () => {
    for (const [f, h] of Object.entries(ORIGINALS)) {
      const got = createHash('sha256').update(readFileSync(new URL(`../${f}`, import.meta.url))).digest('hex');
      expect(got, f).toBe(h);
    }
  });
});

describe('календарь', () => {
  it('юлианский день туда и обратно', () => {
    for (const [y, m, d] of [[2026, 1, 1], [2024, 2, 29], [1999, 12, 31], [2100, 3, 1]]) {
      const j = toJDN(y, m, d, 'gregorian');
      expect(fromJDN(j, 'gregorian')).toEqual({ y, m, d });
    }
    expect(toJDN(2026, 1, 2, 'gregorian') - toJDN(2026, 1, 1, 'gregorian')).toBe(1);
  });
  it('високосные годы', () => {
    expect(isLeap(2024, 'gregorian')).toBe(true);
    expect(isLeap(2100, 'gregorian')).toBe(false);
    expect(isLeap(2000, 'gregorian')).toBe(true);
  });
  it('месячный шаг удерживает якорный день: 31 янв → 28 фев → 31 мар', () => {
    let st = addStep(toJDN(2026, 1, 31, 'gregorian'), 1, 'month', 'gregorian', 31);
    expect(fromJDN(st.day, 'gregorian')).toEqual({ y: 2026, m: 2, d: 28 });
    st = addStep(st.day, 1, 'month', 'gregorian', st.anchor);
    expect(fromJDN(st.day, 'gregorian')).toEqual({ y: 2026, m: 3, d: 31 });
  });
});

describe('генератор случайных чисел', () => {
  it('детерминирован по зерну', () => {
    const a = { rng: seedRng(42) } as any, b = { rng: seedRng(42) } as any;
    const sa = Array.from({ length: 50 }, () => rand(a)), sb = Array.from({ length: 50 }, () => rand(b));
    expect(sa).toEqual(sb);
    expect(sa.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe('голосование (пример DLC «Законы и правосудие»)', () => {
  it('120 мест: 60 за / 40 против / 20 воздержались — закон не принят, 61 за — принят', () => {
    expect(decide(60, 120).passed).toBe(false);
    expect(decide(61, 120).passed).toBe(true);
    expect(decide(61, 120).needed).toBe(61);
    expect(decide(79, 120, true).passed).toBe(false);
    expect(decide(80, 120, true).passed).toBe(true);
  });
  it('подсчёт по фракциям', () => {
    const r = tallyVote({ a: 60, b: 40, c: 20 }, 120, { a: 2, b: -2, c: 0 });
    expect(r.yes + r.no + r.abstain).toBe(120);
    expect(r.blocs.find((x) => x.group === 'a')!.yes).toBe(60);
    expect(r.blocs.find((x) => x.group === 'b')!.no).toBe(40);
  });
});

describe('мир 2026', () => {
  const s = game('DEU', 11);
  it('создан корректно', () => {
    expect(Object.keys(s.countries).length).toBeGreaterThan(185);
    expect(s.provinces.length).toBe(2546);
    expect(atWar(s, 'RUS', 'UKR')).toBe(true);
    expect(s.provinces.filter((p) => p.o === 'UKR' && p.c === 'RUS').length).toBeGreaterThanOrEqual(3);
    const usa = s.countries.USA;
    expect(usa.eco.gdp).toBeGreaterThan(25000);
    expect(usa.eco.gdp).toBeLessThan(36000);
    const world = Object.values(s.countries).reduce((a, c) => a + c.demo.total, 0);
    expect(world).toBeGreaterThan(7.8e9);
    expect(world).toBeLessThan(8.6e9);
  });
  it('решения ИИ объясняются причинами', () => {
    const ev = evaluate(s, { kind: 'alliance', from: 'DEU', to: 'FRA', terms: {} });
    expect(ev.reasons.length).toBeGreaterThan(2);
  });
});

describe('экономика: уравнение баланса казны', () => {
  it('выполняется для каждого месяца каждой страны в течение года', () => {
    const s = game('FRA', 3);
    for (let i = 0; i < 400; i++) {
      tickDay(s);
      for (const d of [...s.pending]) resolveDecision(s, d.id, d.fallback, true);
    }
    let checked = 0;
    for (const c of Object.values(s.countries)) {
      for (const m of c.eco.ledger) {
        const rev = Object.values(m.revenue).reduce((a, b) => a + b, 0);
        const exp = Object.values(m.expense).reduce((a, b) => a + b, 0);
        const lhs = m.start + rev - exp + m.financing - m.principalRepaid;
        expect(Math.abs(lhs - m.end), `${c.id} ${m.key}`).toBeLessThan(1e-4 + Math.abs(m.end) * 1e-9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });
});

describe('сохранения', () => {
  it('сохранение и загрузка дают то же состояние и то же будущее', () => {
    const a = game('JPN', 5);
    for (let i = 0; i < 40; i++) tickDay(a);
    const text = serialize(a);
    const r = loadSave(text);
    expect(r.errors).toEqual([]);
    const b = r.state!;
    expect(serialize(b)).toBe(text);
    for (let i = 0; i < 60; i++) { tickDay(a); tickDay(b); }
    expect(serialize(b)).toBe(serialize(a));
  });
  it('отклоняет чужой формат и объясняет сохранение текстовой версии 1.x', () => {
    expect(loadSave('{"x":1}').errors.length).toBeGreaterThan(0);
    expect(loadSave('не json').errors[0]).toMatch(/JSON/);
    const v1 = loadSave(JSON.stringify({ format: 'SOVEREIGN', v: 1, clock: { date: '1700-01-01' } }));
    expect(v1.state).toBeNull();
    expect(v1.errors.join(' ')).toMatch(/1\.x/);
  });
  it('проверяет совместимость модулей', () => {
    const s = game('POL', 2);
    const raw = JSON.parse(serialize(s));
    raw.modules.unknown_dlc = { version: '1.0.0', data: {} };
    expect(loadSave(JSON.stringify(raw)).errors.join(' ')).toMatch(/unknown_dlc/);
    const raw2 = JSON.parse(serialize(s));
    raw2.modules.treasury_credit.version = '9.0.0';
    expect(loadSave(JSON.stringify(raw2)).errors.join(' ')).toMatch(/несовместимо/);
    expect(checkModuleSet(['nonexistent'])).not.toEqual([]);
    expect(checkModuleSet(['treasury_credit', 'cities_trade', 'laws_justice'])).toEqual([]);
    expect(checkSaveModules(s).errors).toEqual([]);
  });
});

describe('распоряжения', () => {
  const s = game('DEU', 9);
  it('разбор русского текста в действия', () => {
    expect(parseOrder(s, 'повысить НДС до 22%').actions[0]).toEqual({ type: 'set_tax', kind: 'indirect', value: 0.22 });
    expect(parseOrder(s, 'предложить торговое соглашение Японии').actions[0]).toMatchObject({ type: 'propose', kind: 'trade', to: 'JPN' });
    expect(parseOrder(s, 'ввести санкции против Ирана').actions[0]).toMatchObject({ type: 'sanction', target: 'IRN', on: true });
    expect(parseOrder(s, 'объявить войну Франции').actions[0]).toMatchObject({ type: 'declare_war', target: 'FRA' });
    expect(parseOrder(s, 'занять 50 млрд').actions[0]).toMatchObject({ type: 'borrow', amount: 50 });
    expect(parseOrder(s, 'построить университет в Мюнхене').actions[0]).toMatchObject({ type: 'project', project: 'university' });
    expect(parseOrder(s, 'спеть гимн на площади').actions[0].type).toBe('intent');
  });
  it('нераспознанное — намерение без изменения мира', () => {
    const before = serialize(s);
    const r = dispatch(s, { type: 'intent', text: 'что-то' });
    expect(r.ok).toBe(false);
    const o = s.orders[s.orders.length - 1];
    expect(o.status).toBe('intent');
    expect(JSON.parse(serialize(s)).countries.DEU.eco).toEqual(JSON.parse(before).countries.DEU.eco);
  });
  it('закон проходит через голосование и записывается в журнал', () => {
    const t = game('USA', 4, []);
    const r = dispatch(t, { type: 'change_law', policy: 'environment', option: 'strict' });
    const o = t.orders[t.orders.length - 1];
    expect(o.kind).toBe('law');
    expect(o.detail).toMatch(/за \d+/);
    expect(['executing', 'failed']).toContain(o.status);
    expect(typeof r.ok).toBe('boolean');
  });
  it('объявление войны вызывает союзников обороняющегося', () => {
    const t = game('RUS', 6, []);
    const r = dispatch(t, { type: 'declare_war', target: 'EST' });
    expect(r.ok).toBe(true);
    expect(t.messages.some((m) => m.kind === 'call_to_arms' && m.from === 'EST')).toBe(true);
  });
});
