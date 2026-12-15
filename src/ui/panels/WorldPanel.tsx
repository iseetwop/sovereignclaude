import { store, useStore } from '../store';
import { Stat, Swatch } from '../components/widgets';
import { living } from '../../core/state';
import { money, pct, signedPct, people, num } from '../../core/format';
import { WORLD } from '../../core/content';
import { formatDate } from '../../core/calendar';
import { seen } from '../intel';

export function WorldPanel() {
  const s = useStore().s!;
  const all = living(s).filter((c) => !c.faction);
  const worldGdp = all.reduce((a, c) => a + c.eco.gdp, 0);
  const worldPop = all.reduce((a, c) => a + c.demo.total, 0);
  const top = [...all].sort((a, b) => b.eco.gdp - a.eco.gdp).slice(0, 15);
  const wars = s.wars.filter((w) => w.status === 'active');
  const ended = s.wars.filter((w) => w.status === 'ended').slice(-8).reverse();
  return (
    <div className="col">
      <div className="stats">
        <Stat label="Мировой ВВП" value={money(worldGdp)} />
        <Stat label="Население мира" value={people(worldPop)} />
        <Stat label="Нефть" value={`${num(s.world.oil * WORLD.oilPrice, WORLD.oilPrice < 10 ? 2 : 0)} $/барр.`} sub="оценка" />
        <Stat label="Мировой цикл" value={s.world.cycle > 0.3 ? 'подъём' : s.world.cycle < -0.3 ? 'спад' : 'умеренный рост'} />
        <Stat label="Долларовая инфляция" value={pct(s.world.inflation, 1)} />
        <Stat label="Государств" value={all.length} />
      </div>
      <div className="card">
        <h3>Идущие войны ({wars.length})</h3>
        {!wars.length && <p className="small muted">Мир без войн.</p>}
        {wars.map((w) => (
          <div key={w.id} className="small" style={{ padding: '4px 0', borderBottom: '1px solid var(--line-soft)' }}>
            <b>{w.name}</b>
            <div className="muted">{w.attackers.members.map((m) => s.countries[m]?.name).join(', ')} против {w.defenders.members.map((m) => s.countries[m]?.name).join(', ')} · с {formatDate(w.start, 'gregorian')} · счёт {Math.round(w.score)}</div>
          </div>
        ))}
        {ended.length > 0 && <details className="factors" style={{ marginTop: 6 }}><summary>Завершённые</summary>{ended.map((w) => <div key={w.id} className="tiny muted">{w.name}: {w.result}</div>)}</details>}
      </div>
      <div className="card">
        <h3>Крупнейшие экономики</h3>
        <table className="list">
          <thead><tr><th>Страна</th><th className="r">ВВП</th><th className="r">Рост</th><th className="r">Стаб.</th></tr></thead>
          <tbody>{top.map((c) => {
            const g = seen(s, c.id, c.eco.gdp, 'gdp');
            return (
              <tr key={c.id} className="click" onClick={() => store.selectCountry(c.id)}>
                <td><span className="row"><Swatch color={c.color} />{c.name}</span></td>
                <td className="r">{g.c === 'fact' ? '' : '≈'}{money(g.v)}</td>
                <td className={`r ${c.eco.growth < 0 ? 'neg' : ''}`}>{signedPct(c.eco.growth, 1)}</td>
                <td className="r">{Math.round(seen(s, c.id, c.stability, 'stab').v)}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </div>
  );
}
