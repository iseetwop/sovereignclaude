import { store, useStore } from '../store';
import { provinceNames } from '../../core/map/world';
import { men, pct } from '../../core/format';
import { ARMY_STATUS } from '../names';
import { Icon } from '../components/Icon';

export function ArmyBar({ id }: { id: string }) {
  const st = useStore();
  const s = st.s!;
  const a = s.armies[id];
  if (!a) return null;
  const names = provinceNames(2026);
  const mine = a.owner === s.player.country;
  const here = Object.values(s.armies).filter((x) => x.prov === a.prov && x.owner === a.owner && x.id !== a.id);
  return (
    <div className="army-bar" role="region" aria-label={`Армия ${a.name}`}>
      <span className="swatch" style={{ background: s.countries[a.owner]?.color }} />
      <div className="small">
        <b>{a.name}</b> · {s.countries[a.owner]?.name}
        <div className="tiny muted">{names[a.prov]} · {men(a.men)} · {ARMY_STATUS[a.status]}{a.path.length ? ` → ${names[a.path[a.path.length - 1]]}` : ''} · дух {pct(a.morale, 0)} · снабжение {pct(a.supply, 0)}</div>
      </div>
      {mine && (
        <>
          {st.targeting
            ? <span className="chip gold">Выберите провинцию на карте</span>
            : <button className="btn sm primary" onClick={() => { store.targeting = true; store.bump(); }}><Icon name="target" size={14} />Указать цель</button>}
          {a.path.length > 0 && <button className="btn sm" onClick={() => { a.path = []; if (a.status === 'moving') a.status = 'idle'; store.bump(); }}>Стоп</button>}
          <button className="btn sm" onClick={() => store.act({ type: 'split', army: a.id })}>Разделить</button>
          {here.length > 0 && <button className="btn sm" onClick={() => store.act({ type: 'merge', armies: [a.id, ...here.map((x) => x.id)] })}>Объединить ({here.length + 1})</button>}
          <button className="btn sm danger" onClick={() => { if (confirm(`Расформировать ${a.name}?`)) { store.act({ type: 'disband', army: a.id }); store.selArmy = null; } }}>Распустить</button>
        </>
      )}
      <button className="btn sm ghost" aria-label="Снять выбор" onClick={() => { store.selArmy = null; store.targeting = false; store.bump(); }}><Icon name="close" size={14} /></button>
    </div>
  );
}
