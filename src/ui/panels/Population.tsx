import { useStore } from '../store';
import { Stat, Factors, LineChart, Bar } from '../components/widgets';
import { people, pct, signedPct, men } from '../../core/format';
import { birthFactors, deathRates, manpowerPool } from '../../core/systems/population';
import { ownedProvs } from '../../core/state';
import { CULTURE_NAME } from '../../core/content';
import { formatMonth } from '../../core/calendar';

export function Population() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  const d = c.demo;
  const cultures = new Map<string, number>();
  for (const p of ownedProvs(s, c.id)) cultures.set(s.provinces[p].culture, (cultures.get(s.provinces[p].culture) ?? 0) + s.provinces[p].pop);
  const dr = deathRates(c);
  const stats = s.stats[c.id] ?? [];
  return (
    <div className="col">
      <div className="stats">
        <Stat label="Население" value={people(d.total)} />
        <Stat label="Прирост" value={signedPct(d.growth, 2)} tone={d.growth < 0 ? 'neg' : 'pos'} sub="в год" />
        <Stat label="Рождаемость" value={`${(d.birth * 1000).toFixed(1)}‰`} />
        <Stat label="Смертность" value={`${(d.death * 1000).toFixed(1)}‰`} />
        <Stat label="Горожане" value={pct(d.urban, 0)} />
        <Stat label="Образованность" value={pct(d.literacy, 0)} />
        <Stat label="Здоровье" value={pct(d.health, 0)} sub="индекс" />
        <Stat label="Продовольствие" value={pct(d.food, 0)} tone={d.food < 0.9 ? 'neg' : undefined} />
        <Stat label="Призывной резерв" value={men(c.mil.manpower)} sub={`из ${men(manpowerPool(c))}`} />
      </div>
      <div className="card">
        <h3>Возрастная структура</h3>
        {([['0–14 лет', d.c0, dr.d0], ['15–64 года', d.c1, dr.d1], ['65 лет и старше', d.c2, dr.d2]] as [string, number, number][]).map(([l, v, m]) => (
          <div key={l} style={{ margin: '6px 0' }}>
            <div className="row between small"><span>{l}</span><span className="num">{pct(v, 1)} · {people(v * d.total)} · смертность {(m * 1000).toFixed(1)}‰</span></div>
            <Bar value={v} max={0.7} />
          </div>
        ))}
      </div>
      <Factors title="Что влияет на рождаемость" factors={birthFactors(s, c)} format={(v) => `${v > 0 ? '+' : ''}${(v * 1000).toFixed(2)}‰`} />
      <div className="card">
        <h3>Народы</h3>
        {[...cultures.entries()].sort((a, b) => b[1] - a[1]).map(([cu, n]) => (
          <div key={cu} className="row between small"><span>{CULTURE_NAME[cu] ?? cu}{cu === c.culture ? ' (титульный)' : ''}</span><span className="num">{people(n)}</span></div>
        ))}
      </div>
      <div className="card"><h3>Население</h3><LineChart points={stats.map((p) => ({ x: p.d, y: p.pop }))} format={people} color="#6faa6a" labels={(x) => formatMonth(x, 'gregorian')} /></div>
    </div>
  );
}
