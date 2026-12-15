/**
 * Эпоха 1936 (ROADMAP, этап 2): мир на 1 января 1936 г. и десятилетняя кампания.
 */
import { describe, it, expect } from 'vitest';
import { tickDay } from '../src/core/engine';
import { resolveDecision } from '../src/core/actions';
import { getWorld, provinceOfCity, provinceNames } from '../src/core/map/world';
import { colonyProvs, homeProvs, living, warsOf } from '../src/core/state';
import { colonyGdp } from '../src/core/systems/economy';
import { POLICIES, activeEra, eraList, lawOption } from '../src/core/content';
import { money, toShown } from '../src/core/format';
import { serialize, loadSave } from '../src/core/save';
import { unmappedUnits, LEADERS } from '../src/content/eras/era1936/states';
import { game1936, world } from './helpers';

const owner = (s: ReturnType<typeof game1936>, city: string) => {
  const p = provinceOfCity(city);
  expect(p, city).not.toBeNull();
  return { o: s.provinces[p!].o, c: s.provinces[p!].c, colony: s.provinces[p!].colony };
};

describe('эпоха 1936: мир на 1 января 1936 г.', () => {
  const s = game1936('DEU', 11);

  it('эпоха 1936 — первая в списке и действует по умолчанию', () => {
    expect(eraList()[0].id).toBe('era1936');
    expect(activeEra().id).toBe('era1936');
    expect(s.meta.era.id).toBe('era1936');
    expect(provinceNames()[provinceOfCity('Ленинград')!]).toBe('Ленинград');
  });

  it('у каждой провинции есть владелец 1936 г.; государств 2026 г. нет', () => {
    world();
    const units = [...new Set(getWorld().provinces.map((p) => p.g))];
    expect(unmappedUnits(units)).toEqual([]);
    expect(s.provinces.every((p) => p.o !== null)).toBe(true);
    for (const id of ['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP', 'ETH', 'MAN', 'CSK', 'YUG', 'SHX', 'GXI', 'TIB', 'DNZ']) {
      expect(s.countries[id], id).toBeDefined();
    }
    for (const id of ['RUS', 'UKR', 'IND', 'PAK', 'ISR', 'KOR', 'VNM', 'IDN', 'CZE', 'SRB']) expect(s.countries[id], id).toBeUndefined();
  });

  it('границы на дату старта', () => {
    for (const [city, who] of [['Бреслау', 'DEU'], ['Кёнигсберг', 'DEU'], ['Штеттин', 'DEU'], ['Данциг', 'DNZ'], ['Львув', 'POL'], ['Брест', 'POL'],
      ['Гродно', 'POL'], ['Черновцы', 'ROU'], ['Кишинёв', 'ROU'], ['Ужгород', 'CSK'], ['Риека', 'ITA'], ['Клайпеда', 'LTU'], ['Минск', 'SOV'],
      ['Киев', 'SOV'], ['Синьцзин', 'MAN'], ['Бэйпин', 'HBC'], ['Лхаса', 'TIB'], ['Нанкин', 'CHN'], ['Кантон', 'GDG'], ['Дихуа', 'XJG']] as const) {
      expect(owner(s, city).o, city).toBe(who);
    }
    for (const [city, who] of [['Дели', 'GBR'], ['Кейдзё', 'JPN'], ['Тайбэй', 'JPN'], ['Батавия', 'NLD'], ['Алжир', 'FRA'], ['Леопольдвиль', 'BEL'],
      ['Триполи', 'ITA'], ['Иерусалим', 'GBR'], ['Дамаск', 'FRA'], ['Манила', 'USA'], ['Луанда', 'PRT']] as const) {
      const r = owner(s, city);
      expect(r.o, city).toBe(who);
      expect(r.colony, city).toBe(true);
    }
  });

  it('колонии не входят в население и выпуск метрополии; доход от них отдельной строкой', () => {
    const gbr = s.countries.GBR;
    expect(gbr.demo.total / 1e6).toBeGreaterThan(45);
    expect(gbr.demo.total / 1e6).toBeLessThan(49);
    expect(toShown(gbr.eco.gdp)).toBeGreaterThan(25);
    expect(toShown(gbr.eco.gdp)).toBeLessThan(33);
    expect(colonyProvs(s, 'GBR').length).toBeGreaterThan(100);
    expect(colonyGdp(s, gbr)).toBeGreaterThan(gbr.eco.gdp * 0.5);
    expect(homeProvs(s, 'DEU').length).toBeGreaterThan(20);
    expect(colonyProvs(s, 'DEU').length).toBe(0);
  });

  it('деньги показываются в долларах 1936 г.', () => {
    expect(money(s.countries.USA.eco.gdp)).toMatch(/^8\d(,\d)? млрд \$$/);
  });

  it('руководители — исторические имена; зависимости — доминионы, Нанкин, марионетки', () => {
    expect(s.countries.DEU.ruler.name).toBe(LEADERS.DEU.name);
    expect(s.countries.SOV.ruler.name).toBe('Иосиф Сталин');
    expect(s.countries.GBR.ruler.name).toBe('Стэнли Болдуин');
    expect(s.countries.CHN.ruler.born).toBe(1887);
    expect(s.countries.CAN.overlord?.kind).toBe('dominion');
    expect(s.countries.GXI.overlord).toMatchObject({ id: 'CHN', kind: 'nominal' });
    expect(s.countries.MAN.overlord).toMatchObject({ id: 'JPN', kind: 'puppet' });
    expect(s.countries.MAN.recognized).toBe(false);
  });

  it('идут только войны, начавшиеся до 1 января 1936 г.', () => {
    const active = s.wars.filter((w) => w.status === 'active');
    expect(active.map((w) => w.name).sort()).toEqual(['Гражданская война в Китае', 'Итало-эфиопская война']);
    expect(owner(s, 'Мэкэле').c).toBe('ITA');
    expect(warsOf(s, 'ESP')).toEqual([]);
    expect(warsOf(s, 'DEU')).toEqual([]);
    expect(s.treaties.some((t) => t.type === 'sanction' && t.parties[0] === 'GBR' && t.parties[1] === 'ITA')).toBe(true);
    expect(s.treaties.some((t) => t.type === 'ceasefire' && t.parties.includes('BOL') && t.parties.includes('PRY'))).toBe(true);
  });

  it('правило 14: преступная политика названа преступлением, её цена видна в законе', () => {
    expect(s.countries.DEU.laws.minorities).toBe('discrimination');
    expect(s.countries.SOV.laws.agrarian).toBe('collective');
    const persecution = ['constitution.onepart', 'constitution.junta', 'police.repressive', 'police.mass', 'courts.tribunals', 'unions.banned',
      'minorities.discrimination', 'religion.persecution', 'agrarian.collective', 'amnesty_policy.mass'];
    for (const p of POLICIES) for (const o of p.options) {
      if (persecution.includes(`${p.id}.${o.id}`)) {
        expect(o.desc, `${p.id}.${o.id}`).toMatch(/преступ|преследова|преследу|расправ|насиль/i);
        const cost = (o.effects.legitimacy ?? 0) < 0 || (o.effects.growth ?? 0) < 0 || (o.effects.research ?? 0) < 0;
        expect(cost, `${p.id}.${o.id}: цена`).toBe(true);
      }
    }
    expect(lawOption('police', 'mass')?.effects.admin).toBeLessThan(0);
  });

  it('у колониальных держав есть закон о колониях, у остальных — нет', () => {
    expect(s.countries.GBR.laws.colonial).toBe('indirect');
    expect(s.countries.DEU.laws.colonial).toBeUndefined();
  });

  it('сохранение 1936 г. загружается и активирует эпоху', () => {
    const r = loadSave(serialize(s));
    expect(r.errors).toEqual([]);
    expect(r.state?.meta.era.id).toBe('era1936');
  });
});

describe('эпоха 1936: десять лет кампании', () => {
  it('без ошибок, с балансом казны каждый месяц; мир не застывает и не разваливается', () => {
    const s = game1936('FRA', 5);
    const t0 = Date.now();
    const startCountries = living(s).filter((c) => !c.faction).length;
    let checked = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 3653; i++) {
      tickDay(s);
      for (const d of [...s.pending]) resolveDecision(s, d.id, d.fallback, true);
      if (i % 28 !== 27) continue;
      for (const c of Object.values(s.countries)) for (const m of c.eco.ledger) {
        const key = `${c.id}:${m.key}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const rev = Object.values(m.revenue).reduce((a, b) => a + b, 0);
        const exp = Object.values(m.expense).reduce((a, b) => a + b, 0);
        const lhs = m.start + rev - exp + m.financing - m.principalRepaid;
        expect(Math.abs(lhs - m.end), key).toBeLessThan(1e-4 + Math.abs(m.end) * 1e-9);
        checked++;
      }
    }
    const ms = Date.now() - t0;
    expect(checked).toBeGreaterThan(80 * 100);
    const alive = living(s).filter((c) => !c.faction);
    for (const c of alive) {
      for (const [k, v] of Object.entries({ gdp: c.eco.gdp, debt: c.eco.debt, treasury: c.eco.treasury, inflation: c.eco.inflation, stability: c.stability, pop: c.demo.total, literacy: c.demo.literacy })) {
        expect(Number.isFinite(v), `${c.id}.${k}=${v}`).toBe(true);
      }
      expect(c.demo.total, c.id).toBeGreaterThan(0);
      expect(c.eco.gdp, c.id).toBeGreaterThan(0);
    }
    for (const p of s.provinces) expect(p.pop).toBeGreaterThanOrEqual(0);
    // Не разваливается: почти все государства живы, общество в среднем устойчиво, экономики растут
    expect(alive.length).toBeGreaterThan(startCountries * 0.9);
    const stab = alive.map((c) => c.stability).sort((a, b) => a - b);
    expect(stab[Math.floor(stab.length / 2)]).toBeGreaterThan(40);
    expect(alive.filter((c) => c.stability < 20).length).toBeLessThan(alive.length * 0.1);
    for (const id of ['USA', 'GBR', 'DEU', 'SOV', 'JPN']) expect(toShown(s.countries[id].eco.gdp), id).toBeGreaterThan(0);
    // Не застывает: выборы, договоры, события и войны с исходом
    expect(s.history.length).toBeGreaterThan(80);
    expect(s.wars.some((w) => w.status === 'ended')).toBe(true);
    // Войны не тянутся годами без боёв
    for (const w of s.wars.filter((x) => x.status === 'active')) {
      const years = (s.clock.day - w.start) / 365;
      if (years > 4) expect(w.battles, w.name).toBeGreaterThan(0);
    }
    console.log(`1936, 10 лет: ${(ms / 1000).toFixed(1)} с (${(ms / 3653).toFixed(2)} мс/день); проверено месяцев казны ${checked}; государств ${alive.length}/${startCountries}; войн всего ${s.wars.length}, идёт ${s.wars.filter((w) => w.status === 'active').length}; записей хроники ${s.history.length}`);
  }, 300000);
});
