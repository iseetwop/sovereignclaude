import { describe, it, expect } from 'vitest';
import { game } from './helpers';
import { advanceTurn, beginTurn, canStartTurn, finishTurn, planTurn, runTurn, setStep, isUrgent } from '../src/core/turn';
import { formatDate, toJDN } from '../src/core/calendar';
import { dispatch, resolveDecision } from '../src/core/actions';
import { sendMessage } from '../src/core/systems/diplomacy';
import { serialize, loadSave } from '../src/core/save';
import { nextId, SAVE_VERSION } from '../src/core/state';
import type { Decision, GameState } from '../src/core/types';

const day = (y: number, m: number, d: number) => toJDN(y, m, d, 'gregorian');

/** Обычная развилка игрока: торговое событие без срочности. */
function regularDecision(s: GameState, deadlineIn: number): Decision {
  const d: Decision = {
    id: nextId(s, 'd'), country: s.player.country, kind: 'event:boom', title: 'Проверочная развилка', text: '',
    options: [{ id: 'a', label: 'А', hint: '' }, { id: 'b', label: 'Б', hint: '' }],
    created: s.clock.day, deadline: s.clock.day + deadlineIn, fallback: 'b', data: {}, certainty: 'fact',
  };
  s.pending.push(d);
  return d;
}

/** Убрать срочные развилки, чтобы проверять ход без остановок. */
const clearUrgent = (s: GameState) => { for (const d of s.pending.filter((x) => x.country === s.player.country && isUrgent(s, x))) resolveDecision(s, d.id, d.fallback, true); };

describe('ход', () => {
  it('в мирное время шаг — месяц, на войне — неделя с объяснением', () => {
    const de = game('DEU', 11);
    const p = planTurn(de);
    expect(p.label).toBe('1 месяц');
    expect(p.target).toBe(day(2026, 2, 1));
    expect(p.reason).toBeNull();

    const ua = game('UKR', 11);
    const w = planTurn(ua);
    expect(w.label).toBe('1 неделя');
    expect(w.target - ua.clock.day).toBe(7);
    expect(w.reason).toMatch(/война/);
  });

  it('шаг можно задать самому или идти до даты', () => {
    const s = game('DEU', 12);
    setStep(s, { auto: false, n: 3, unit: 'month' });
    expect(planTurn(s).target).toBe(day(2026, 4, 1));
    const to = planTurn(s, { to: day(2026, 7, 15) });
    expect(to.target).toBe(day(2026, 7, 15));
    expect(to.label).toContain('15 июля 2026');
  });

  it('месячный ход доходит до даты, если не возникло срочной развилки, и оставляет запись', () => {
    const s = game('DEU', 13);
    clearUrgent(s);
    const rec = advanceTurn(s);
    if (rec.stop) {
      expect(rec.stop.kind).toBe('decision');
      expect(rec.stop.text).toMatch(/Ход остановлен/);
      expect(canStartTurn(s).ok).toBe(false);
    } else {
      expect(s.clock.day).toBe(day(2026, 2, 1));
    }
    expect(s.turns.length).toBe(1);
    expect(rec.n).toBe(1);
    expect(rec.after.day).toBe(s.clock.day);
    expect(rec.before.day).toBe(day(2026, 1, 1));
    // Ежемесячный расчёт страны игрока прошёл 1 февраля: казна изменилась
    if (!rec.stop) expect(rec.after.treasury).not.toBe(rec.before.treasury);
  });

  it('обычная развилка не останавливает ход, по сроку действует вариант по умолчанию', () => {
    const s = game('DEU', 14);
    clearUrgent(s);
    s.settings.pauseOnDecisions = true;
    const d = regularDecision(s, 10);
    expect(canStartTurn(s).ok).toBe(true);
    const run = beginTurn(s, { to: s.clock.day + 15 });
    runTurn(s, run);
    const rec = finishTurn(s, run);
    expect(rec.stop?.decision).not.toBe(d.id);
    expect(s.pending.some((x) => x.id === d.id)).toBe(false);
    const o = s.orders.find((x) => x.title === 'Проверочная развилка');
    expect(o?.detail).toMatch(/Срок истёк/);
  });

  it('срочная развилка держит время', () => {
    const s = game('DEU', 15);
    s.pending.push({
      id: nextId(s, 'd'), country: s.player.country, kind: 'cash_gap', title: 'Кассовый разрыв', text: '',
      options: [{ id: 'print', label: 'Эмиссия', hint: '' }], created: s.clock.day, deadline: s.clock.day + 20, fallback: 'print', data: { gap: 1 }, certainty: 'fact',
    });
    const c = canStartTurn(s);
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.reason).toMatch(/Кассовый разрыв/);
  });

  it('новая война останавливает ход и сокращает шаг', () => {
    const s = game('POL', 16);
    clearUrgent(s);
    const run = beginTurn(s);
    runTurn(s, run, 2);
    expect(run.done).toBe(false);
    dispatch(s, { type: 'declare_war', target: 'LTU' });
    runTurn(s, run);
    expect(run.stop?.kind).toBe('war');
    finishTurn(s, run);
    expect(planTurn(s).label).toBe('1 неделя');
  });

  it('поручение: обычное предложение решает аппарат, срочное — только игрок', () => {
    const s = game('POL', 17);
    clearUrgent(s);
    dispatch(s, { type: 'delegation', key: 'autoDiplomacy', value: true });
    const m = sendMessage(s, { kind: 'trade', from: 'LTU', to: 'POL', terms: {} });
    const run = beginTurn(s, { to: s.clock.day + 40 });
    runTurn(s, run);
    finishTurn(s, run);
    const msg = s.messages.find((x) => x.id === m.id);
    expect(msg?.status === 'considering').toBe(false);
    expect(s.pending.some((d) => d.kind === 'diplomacy' && d.data.message === msg?.id)).toBe(false);
    expect(s.news.some((n) => n.title.startsWith('По поручению'))).toBe(true);
  });

  it('сохранение версии 2 загружается: эпоха, шаг по обстановке, пустые сводки, колонии 2026 г. в экономике владельца', () => {
    const s = game('DEU', 18);
    const raw = JSON.parse(serialize(s));
    raw.v = 2;
    raw.provinces[0].colony = true;
    delete raw.meta.era; delete raw.clock.auto; delete raw.turns; delete raw.player.delegation.autoDiplomacy;
    raw.settings.pauseOnImportant = true;
    const r = loadSave(JSON.stringify(raw));
    expect(r.errors).toEqual([]);
    expect(r.state?.v).toBe(SAVE_VERSION);
    expect(r.state?.meta.era.id).toBe('modern2026');
    expect(r.state?.provinces.some((p) => p.colony)).toBe(false);
    expect(r.state?.clock.auto).toBe(true);
    expect(r.state?.turns).toEqual([]);
    expect(r.state?.settings.pauseOnImportant).toBe(false);
    expect(r.warnings.some((w) => w.includes('версии 4'))).toBe(true);
  });

  it('распоряжения дают видимые последствия в сводках ходов', () => {
    const s = game('DEU', 21);
    clearUrgent(s);
    dispatch(s, { type: 'set_tax', kind: 'indirect', value: s.countries.DEU.eco.tax.indirect + 0.02 });
    dispatch(s, { type: 'propose', kind: 'trade', to: 'BRA' });
    dispatch(s, { type: 'research', tech: 'drones' });
    const recs = [];
    for (let i = 0; i < 2; i++) { clearUrgent(s); recs.push(advanceTurn(s)); }
    const consequences =
      recs.reduce((n, r) => n + r.orders.length, 0) +
      recs.filter((r) => r.after.revenue !== r.before.revenue).length +
      (s.countries.DEU.tech.programs.some((p) => p.tech === 'drones' && p.progress > 0) ? 1 : 0);
    expect(consequences).toBeGreaterThanOrEqual(3);
  });

  it('формат даты в плане хода', () => {
    const s = game('DEU', 19);
    expect(formatDate(planTurn(s).target, 'gregorian')).toBe('1 февраля 2026 г.');
  });
});
