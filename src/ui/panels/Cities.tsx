import { useState } from 'react';
import { store, useStore } from '../store';
import { CHOKEPOINTS, ROUTES, chokeStatus, routeStatus, routeDependency, transitIncome, citiesOf, type CTData } from '../../modules/cities_trade';
import { money, people, pct } from '../../core/format';
import { Tabs, Slider } from '../components/widgets';
import { provinceNames } from '../../core/map/world';

export function Cities() {
  const s = useStore().s!;
  const me = s.player.country;
  const c = s.countries[me];
  const [tab, setTab] = useState<'routes' | 'cities'>('routes');
  if (!s.modules.cities_trade) return <p className="muted">Дополнение «Города и торговые пути» не подключено к этой кампании.</p>;
  const d = s.modules.cities_trade.data as CTData;
  const cities = citiesOf(s, c);
  const names = provinceNames(2026);
  return (
    <div className="col">
      <Tabs tabs={[['routes', 'Торговые пути'], ['cities', `Города (${cities.length})`]]} value={tab} onChange={setTab} />
      {tab === 'routes' && (
        <>
          <h3>Морские пути</h3>
          {ROUTES.map((r) => {
            const stt = routeStatus(s, r);
            const dep = routeDependency(c, r);
            return (
              <div className="card" key={r.id}>
                <div className="row between"><b>{r.name}</b><span className={`chip ${stt.open ? 'green' : 'red'}`}>{stt.open ? 'открыт' : 'перебои'}</span></div>
                <div className="tiny muted">Доля мировой морской торговли ≈ {pct(r.share, 0)} · через: {r.via.map((v) => CHOKEPOINTS.find((x) => x.id === v)?.name).join(', ')}</div>
                {!stt.open && <div className="tiny warn">Причина: {stt.reason}</div>}
                <div className="tiny">Зависимость нашей экономики: {dep > 0 ? pct(dep, 1) : 'нет'}{dep > 0 && !stt.open ? ` → потери роста ≈ ${pct(dep * 0.25, 2)} в год` : ''}</div>
              </div>
            );
          })}
          <h3>Узкие места</h3>
          {CHOKEPOINTS.map((cp) => {
            const stt = chokeStatus(s, cp.id);
            const mine = stt.ctrl === me;
            const fee = d.fees[cp.id] ?? (cp.tollFree ? 0 : 1);
            return (
              <div className="card" key={cp.id}>
                <div className="row between"><b>{cp.name}</b><span className={`chip ${stt.open ? 'green' : 'red'}`}>{stt.open ? 'открыт' : 'перекрыт'}</span></div>
                <div className="tiny muted">Контроль: {stt.ctrl ? s.countries[stt.ctrl]?.name : '—'} · провинция {names[d.cp[cp.id]]} · {cp.tollFree ? 'режим свободного прохода' : 'платный проход'} · доход ≈ {money(transitIncome(s, cp.id))} в год</div>
                {mine && (
                  <div className="col" style={{ marginTop: 6 }}>
                    <Slider label={cp.tollFree ? 'Сбор за проход (нарушает свободу судоходства)' : 'Ставка сбора относительно обычной'} value={fee} min={0} max={3} step={0.1} format={(v) => `×${v.toFixed(1)}`} onCommit={(v) => store.act({ type: 'module', name: 'ct_fee', args: { id: cp.id, fee: v } })} />
                    <button className="btn sm danger" onClick={() => { if (stt.open ? confirm(`Перекрыть ${cp.name}? Это ударит по мировой торговле и вызовет ярость зависимых стран.`) : true) store.act({ type: 'module', name: 'ct_close', args: { id: cp.id, close: stt.open } }); }}>{stt.open ? 'Перекрыть проход' : 'Открыть проход'}</button>
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
      {tab === 'cities' && (
        <table className="list">
          <thead><tr><th>Город</th><th className="r">Население</th><th>Узел</th></tr></thead>
          <tbody>
            {cities.map((x, i) => (
              <tr key={i} className="click" onClick={() => { store.focus = { prov: x.prov, t: Date.now() }; store.selectProvince(x.prov); }}>
                <td>{x.name}{x.hist ? <div className="tiny dim">{x.hist.split('|').map((h) => h.split(':')[1]).filter((n) => n !== x.name).slice(-2).join(', ')}</div> : null}</td>
                <td className="r">{people(x.pop)}</td>
                <td className="small">{[x.capital ? 'столица' : '', x.port ? 'порт' : '', s.provinces[x.prov].b.port ? `терминалы ${s.provinces[x.prov].b.port}` : ''].filter(Boolean).join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
