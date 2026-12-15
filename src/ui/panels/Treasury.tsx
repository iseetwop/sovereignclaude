import { useState } from 'react';
import { store, useStore } from '../store';
import { Stat } from '../components/widgets';
import { paymentCalendar, forecast, freeCash, reservedTotal, usableReserves, type TCData } from '../../modules/treasury_credit';
import { money, pct, fromShown } from '../../core/format';
import { formatDate } from '../../core/calendar';

export function Treasury() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  if (!s.modules.treasury_credit) return <p className="muted">Дополнение «Казна и кредит» не подключено к этой кампании.</p>;
  const d = s.modules.treasury_credit.data as TCData;
  const cal = paymentCalendar(s, c);
  const fc = forecast(s, c);
  const [purpose, setPurpose] = useState('Платёж по обязательству');
  const [amt, setAmt] = useState('5');
  const [fx, setFx] = useState('10');
  return (
    <div className="col">
      <div className="stats">
        <Stat label="Остаток казны" value={money(c.eco.treasury)} />
        <Stat label="Зарезервировано" value={money(reservedTotal(s))} />
        <Stat label="Свободно" value={money(freeCash(s, c))} tone={freeCash(s, c) < 0 ? 'neg' : undefined} />
        <Stat label="Валютные резервы" value={money(usableReserves(c))} sub={c.flags.frozenReserves ? `ещё ${money(c.flags.frozenReserves)} заморожено` : 'центральный банк'} />
      </div>
      <div className="card">
        <h3>Прогноз свободного остатка</h3>
        {fc.map((f) => <div key={f.day} className="row between small"><span>{formatDate(f.day, 'gregorian')}</span><b className={f.free < 0 ? 'neg' : ''}>{money(f.free)}</b></div>)}
        <p className="tiny dim">Расчёт по текущим ставкам и статьям; поступления помечены как оценка, обязательные платежи — как обеспеченные.</p>
      </div>
      <details className="factors" open>
        <summary>Календарь платежей (3 месяца)</summary>
        <table className="list" style={{ marginTop: 4 }}>
          <tbody>{cal.map((it, i) => (
            <tr key={i}><td className="small">{formatDate(it.day, 'gregorian')}</td><td className="small">{it.label}{it.certainty === 'estimate' ? ' (оценка)' : ''}</td><td className={`r ${it.kind === 'in' ? 'pos' : 'neg'}`}>{it.kind === 'in' ? '+' : '−'}{money(it.amount)}</td></tr>
          ))}</tbody>
        </table>
      </details>
      <div className="card col">
        <h3>Резервы под обязательства</h3>
        {d.reserved.map((r) => <div key={r.id} className="row between small"><span>{r.purpose}</span><span className="row"><b>{money(r.amount)}</b><button className="btn sm" onClick={() => store.act({ type: 'module', name: 'tc_release', args: { id: r.id } })}>Освободить</button></span></div>)}
        <div className="row wrap">
          <input type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)} aria-label="Назначение резерва" className="grow" />
          <input type="number" value={amt} min={0} step={0.5} onChange={(e) => setAmt(e.target.value)} aria-label="Сумма, млрд $" style={{ width: 90 }} />
          <button className="btn sm" onClick={() => store.act({ type: 'module', name: 'tc_reserve', args: { purpose, amount: fromShown(Number(amt)) } })}>Зарезервировать</button>
        </div>
      </div>
      <div className="card col">
        <div className="row between"><h3>Кредиторы</h3><button className="btn sm primary" onClick={() => store.act({ type: 'module', name: 'tc_request_offers', args: {} })}>Запросить условия</button></div>
        {!d.offers.length && <p className="small muted">Запросите условия — кредиторы ответят с объяснением своих требований.</p>}
        {d.offers.map((o) => (
          <div key={o.id} style={{ borderTop: '1px solid var(--line-soft)', paddingTop: 8 }}>
            <div className="row between"><b>{o.lender}</b><span className="chip">до {formatDate(o.expires, 'gregorian')}</span></div>
            <div className="small">{money(o.amount)} под {pct(o.rate, 2)} на {o.years} лет{o.fee ? `, комиссия ${pct(o.fee, 1)} (получите ${money(o.amount * (1 - o.fee))})` : ''}</div>
            {o.collateral && <div className="tiny">Обеспечение: {o.collateral}</div>}
            {o.conditions && <div className="tiny warn">Условия: {o.conditions}</div>}
            <div className="tiny dim">{o.reasons.join('; ')}</div>
            <button className="btn sm" style={{ marginTop: 4 }} onClick={() => store.act({ type: 'module', name: 'tc_accept_offer', args: { id: o.id } })}>Принять</button>
          </div>
        ))}
      </div>
      {d.deals.length > 0 && (
        <div className="card">
          <h3>Сделки</h3>
          <table className="list"><thead><tr><th>Кредитор</th><th className="r">Номинал</th><th className="r">Получено</th><th className="r">Ставка</th><th>Статус</th></tr></thead>
            <tbody>{d.deals.map((x) => <tr key={x.id}><td>{x.lender}</td><td className="r">{money(x.nominal)}</td><td className="r">{money(x.net)}</td><td className="r">{pct(x.rate, 2)}</td><td className="small">{x.status === 'serviced' ? 'обслуживается' : x.status === 'repaid' ? 'погашена' : 'реструктурирована'}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <div className="card col">
        <h3>Валютные резервы</h3>
        <div className="row wrap">
          <input type="number" value={fx} min={0} step={1} onChange={(e) => setFx(e.target.value)} aria-label="Сумма операции" style={{ width: 100 }} />
          <button className="btn sm" onClick={() => store.act({ type: 'module', name: 'tc_sell_reserves', args: { amount: Number(fx) } })}>Продать резервы в казну</button>
          <button className="btn sm" onClick={() => store.act({ type: 'module', name: 'tc_buy_reserves', args: { amount: Number(fx) } })}>Купить резервы</button>
        </div>
        <p className="tiny dim">Резервы приносят около 2,5% в год и служат подушкой при кризисе. Замороженные за рубежом средства использовать нельзя.</p>
      </div>
    </div>
  );
}
