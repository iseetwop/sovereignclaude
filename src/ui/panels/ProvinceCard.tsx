import { store, useStore } from '../store';
import { Icon } from '../components/Icon';
import { prov, provinceNames, mainCity } from '../../core/map/world';
import { TERRAIN_NAME } from '../../content/terrain';
import { CULTURE_NAME } from '../../content/geo';
import { PROJECT_TYPE } from '../../content/projects';
import { money, people, pct, area, men } from '../../core/format';
import { provinceOutput } from '../../core/systems/economy';
import { ARMY_STATUS } from '../names';

export function ProvinceCard({ id }: { id: number }) {
  const s = useStore().s!;
  const p = s.provinces[id];
  const sp = prov(id);
  const name = provinceNames(2026)[id];
  const owner = p.o ? s.countries[p.o] : null;
  const ctrl = p.c && p.c !== p.o ? s.countries[p.c] : null;
  const me = s.player.country;
  const mine = p.o === me && p.c === me;
  const city = mainCity(id, 2026);
  const armies = Object.values(s.armies).filter((a) => a.prov === id);
  const buildings = Object.entries(p.b).filter(([, v]) => v > 0);
  return (
    <section className="prov-card" aria-label={`Провинция ${name}`}>
      <header>
        <div className="grow">
          <b>{name}</b>
          <div className="tiny muted">{owner ? owner.name : 'Ничья земля'}{ctrl ? ` · под контролем: ${ctrl.name}` : ''}{owner?.capital === id ? ' · столица' : ''}</div>
        </div>
        <button className="btn icon ghost" aria-label="Закрыть" onClick={() => store.selectProvince(null)}><Icon name="close" /></button>
      </header>
      <div className="body">
        <div className="kv small">
          <span>Население</span><span>{people(p.pop)}</span>
          <span>Выпуск</span><span>{money(provinceOutput(s, id))} в год</span>
          <span>На душу</span><span>{Math.round(p.pc).toLocaleString('ru-RU')} $</span>
          <span>Местность</span><span>{TERRAIN_NAME[sp.t]}{sp.coast ? ', побережье' : ''}</span>
          <span>Площадь</span><span>{area(sp.a)}</span>
          <span>Народ</span><span>{CULTURE_NAME[p.culture] ?? p.culture}</span>
          <span>Инфраструктура</span><span>{pct(p.infra, 0)}</span>
          <span>Укрепления</span><span>{p.fort}</span>
          <span>Беспорядки</span><span className={p.unrest > 0.5 ? 'neg' : ''}>{pct(p.unrest, 0)}</span>
          {p.dmg > 0.01 && <><span>Разрушения</span><span className="neg">{pct(p.dmg, 0)}</span></>}
          {city && <><span>Главный город</span><span>{city.name} ({people(city.pop * 1000)})</span></>}
        </div>
        {buildings.length > 0 && <div className="tiny muted" style={{ marginTop: 6 }}>Построено: {buildings.map(([k, v]) => `${PROJECT_TYPE[k]?.name ?? k} ${v}`).join(', ')}</div>}
        {armies.length > 0 && (
          <div style={{ marginTop: 8 }}>
            {armies.map((a) => (
              <button key={a.id} className="country-item" onClick={() => { store.selArmy = a.id; store.bump(); }}>
                <span className="swatch" style={{ background: s.countries[a.owner]?.color }} />
                <span className="grow small">{a.name} — {s.countries[a.owner]?.name}</span>
                <span className="tiny muted">{men(a.men)} · {ARMY_STATUS[a.status]}</span>
              </button>
            ))}
          </div>
        )}
        <div className="row wrap" style={{ marginTop: 8 }}>
          {owner && owner.id !== me && <button className="btn sm" onClick={() => store.selectCountry(owner.id)}>{owner.name}: дипломатия</button>}
          {owner && owner.id === me && <button className="btn sm" onClick={() => store.openPanel('overview', true)}>Обзор страны</button>}
          {mine && <button className="btn sm" onClick={() => store.openPanel('projects', true)}>Строить здесь</button>}
          {mine && <button className="btn sm" onClick={() => store.openPanel('military', true)}>Набрать войска</button>}
          {mine && owner?.capital !== id && <button className="btn sm" onClick={() => { if (confirm(`Перенести столицу в ${name}? Это дорого и временно снизит стабильность.`)) store.act({ type: 'capital', prov: id }); }}>Сделать столицей</button>}
        </div>
      </div>
    </section>
  );
}
