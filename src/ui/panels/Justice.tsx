import { store, useStore } from '../store';
import { Stat, Factors } from '../components/widgets';
import { justiceFactors, type LJData } from '../../modules/laws_justice';
import { people, pct } from '../../core/format';
import { formatDate } from '../../core/calendar';

export function Justice() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  if (!s.modules.laws_justice) return <p className="muted">Дополнение «Законы и правосудие» не подключено к этой кампании.</p>;
  const d = s.modules.laws_justice.data as LJData;
  const j = d.justice;
  const f = justiceFactors(s, c);
  return (
    <div className="col">
      {!j && <p className="small muted">Первые сводки правоохранительных органов поступят после расчёта месяца.</p>}
      {j && (
        <div className="stats">
          <Stat label="Преступность" value={pct(j.crime, 0)} tone={j.crime > 0.5 ? 'neg' : undefined} sub="индекс" />
          <Stat label="Заключённые" value={people(j.prisoners)} />
          <Stat label="Политические" value={people(j.political)} tone={j.political > 100 ? 'warn' : undefined} />
          <Stat label="Независимость судов" value={pct(j.independence, 0)} />
          <Stat label="Доверие к судам" value={Math.round(j.trust)} />
        </div>
      )}
      <Factors title="Что влияет на преступность" factors={f.crime} format={(v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}`} />
      <Factors title="Что определяет независимость судов" factors={f.independence} format={(v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}`} />
      <div className="card col">
        <h3>Меры</h3>
        <button className="btn" onClick={() => store.act({ type: 'module', name: 'crime_campaign', args: {} })}>Кампания против преступности</button>
        <button className="btn" onClick={() => { if (confirm('Объявить амнистию?')) store.act({ type: 'module', name: 'amnesty', args: {} }); }}>Амнистия{d.lastAmnesty > 0 ? ` (последняя: ${formatDate(d.lastAmnesty, 'gregorian')})` : ''}</button>
        <p className="tiny dim">Смертная казнь и политические преследования настраиваются в разделе «Законы» (категория «Права и свободы»).</p>
      </div>
    </div>
  );
}
