import { useState } from 'react';
import { store, useStore } from '../store';
import { Stat, LineChart, Factors, CertaintyTag } from '../components/widgets';
import { money, people, pct, men, signedPct } from '../../core/format';
import { gdpPerCapita, growthFactors } from '../../core/systems/economy';
import { warsOf, sideOf, ownedProvs } from '../../core/state';
import { menUnderArms } from '../../core/systems/military';
import { formatDate, formatMonth } from '../../core/calendar';
import { GOV_NAMES, REGIME_NAMES } from '../names';
import { provinceNames } from '../../core/map/world';

export function Overview() {
  const st = useStore();
  const s = st.s!;
  const c = s.countries[s.player.country];
  const stats = s.stats[c.id] ?? [];
  const wars = warsOf(s, c.id);
  return (
    <div className="col">
      <div className="small muted">
        {c.ruler.title} · {GOV_NAMES[c.gov]} · {REGIME_NAMES[c.regime]} <CertaintyTag c={c.origin.certainty} />
      </div>
      <div className="stats">
        <Stat label="ВВП" value={money(c.eco.gdp)} sub={`${Math.round(gdpPerCapita(c)).toLocaleString('ru-RU')} $ на душу`} />
        <Stat label="Рост" value={signedPct(c.eco.growth, 1)} tone={c.eco.growth < 0 ? 'neg' : 'pos'} sub="реальный, в год" />
        <Stat label="Население" value={people(c.demo.total)} sub={`${signedPct(c.demo.growth, 2)} в год`} />
        <Stat label="Казна" value={money(c.eco.treasury)} tone={c.eco.arrears > 0 ? 'neg' : undefined} sub={c.eco.arrears > 0 ? `просрочка ${money(c.eco.arrears)}` : undefined} />
        <Stat label="Госдолг" value={pct(c.eco.debt / c.eco.gdp, 0)} sub={`ставка ${pct(c.eco.marketRate, 1)}`} />
        <Stat label="Армия" value={men(menUnderArms(s, c.id))} sub={`резерв ${men(c.mil.manpower)}`} />
        <Stat label="Стабильность" value={Math.round(c.stability)} tone={c.stability < 40 ? 'neg' : undefined} />
        <Stat label="Легитимность" value={Math.round(c.legitimacy)} tone={c.legitimacy < 35 ? 'neg' : undefined} />
        <Stat label="Аппарат" value={`${Math.round(c.adminLoad)} / ${Math.round(c.adminCap)}`} tone={c.adminLoad > c.adminCap ? 'warn' : undefined} sub={c.adminLoad > c.adminCap ? 'перегружен' : 'нагрузка / ёмкость'} />
      </div>
      <Factors title="Почему такой рост экономики?" factors={growthFactors(s, c)} format={(v) => signedPct(v, 2)} />
      {wars.length > 0 && (
        <div className="card">
          <h3>Войны</h3>
          {wars.map((w) => {
            const my = sideOf(w, c.id) === 'att' ? w.score : -w.score;
            return (
              <div key={w.id} className="row between" style={{ padding: '4px 0' }}>
                <span className="grow">{w.name}</span>
                <span className={`num ${my >= 0 ? 'pos' : 'neg'}`}>{my > 0 ? '+' : ''}{Math.round(my)}</span>
                <button className="btn sm" onClick={() => store.openPanel('military', true)}>Подробнее</button>
              </div>
            );
          })}
        </div>
      )}
      <div className="card">
        <h3>ВВП</h3>
        <LineChart points={stats.map((p) => ({ x: p.d, y: p.gdp }))} format={money} labels={(d) => formatMonth(d, 'gregorian')} />
      </div>
      <div className="card">
        <h3>Стабильность</h3>
        <LineChart points={stats.map((p) => ({ x: p.d, y: p.stab }))} format={(v) => v.toFixed(0)} color="#6f98c8" labels={(d) => formatMonth(d, 'gregorian')} />
      </div>
      <Capital />
      <div className="small dim">Следующие выборы: {c.nextElection ? formatDate(c.nextElection, 'gregorian') : 'не проводятся'}</div>
    </div>
  );
}

/** Перенос столицы (раньше — с карты): дорого и временно снижает стабильность. */
function Capital() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  const names = provinceNames(2026);
  const own = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id).sort((a, b) => s.provinces[b].pop - s.provinces[a].pop);
  const [p, setP] = useState<number>(c.capital);
  return (
    <div className="card col">
      <h3>Столица</h3>
      <div className="small">Сейчас: {names[c.capital]}</div>
      <label className="col small">Перенести в провинцию
        <select value={p} onChange={(e) => setP(Number(e.target.value))}>
          {own.map((x) => <option key={x} value={x}>{names[x]}</option>)}
        </select>
      </label>
      <button className="btn" disabled={p === c.capital} onClick={() => { if (confirm(`Перенести столицу в ${names[p]}? Это дорого и временно снизит стабильность.`)) store.act({ type: 'capital', prov: p }); }}>Перенести столицу</button>
    </div>
  );
}
