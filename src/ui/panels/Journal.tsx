import { useState } from 'react';
import { useStore } from '../store';
import { Tabs } from '../components/widgets';
import { formatDate } from '../../core/calendar';
import { ORDER_STATUS } from '../names';

export function Journal() {
  const s = useStore().s!;
  const [tab, setTab] = useState<'orders' | 'chronicle'>('orders');
  const orders = s.orders.filter((o) => o.country === s.player.country).slice(-200).reverse();
  const chron = s.history.slice(-200).reverse();
  return (
    <div className="col">
      <Tabs tabs={[['orders', 'Решения и приказы'], ['chronicle', 'Хроника мира']]} value={tab} onChange={setTab} />
      {tab === 'orders' && (
        <>
          {!orders.length && <p className="small muted">Здесь появятся ваши решения, их статусы и последствия.</p>}
          {orders.map((o) => (
            <div key={o.id} className="order">
              <div className="row between"><b className="grow">{o.title}</b><span className={`st st-${o.status}`}>{ORDER_STATUS[o.status]}</span></div>
              <div className="tiny dim">{formatDate(o.day, 'gregorian')}{o.text ? ` · «${o.text}»` : ''}</div>
              {o.detail && <div className="small muted">{o.detail}</div>}
              {o.consequences.map((c, i) => <div key={i} className="tiny">— {formatDate(c.day, 'gregorian')}: {c.text}</div>)}
            </div>
          ))}
        </>
      )}
      {tab === 'chronicle' && chron.map((h, i) => (
        <div key={i} className="order"><div className="tiny dim">{formatDate(h.day, 'gregorian')}</div><div className="small">{h.text}</div></div>
      ))}
    </div>
  );
}
