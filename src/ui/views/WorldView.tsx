import { store, useStore, type WorldTab } from '../store';
import { Tabs } from '../components/widgets';
import { Diplomacy, CountryPanel } from '../panels/Diplomacy';
import { WorldPanel } from '../panels/WorldPanel';

export function WorldView() {
  const st = useStore();
  const s = st.s!;
  const c = st.selCountry ? s.countries[st.selCountry] : null;
  if (c) {
    return (
      <div className="col view-body">
        <div className="row">
          <button className="btn sm" onClick={() => store.selectCountry(null)}>← К списку</button>
          <h2 className="grow">{c.name}</h2>
        </div>
        <CountryPanel id={c.id} />
      </div>
    );
  }
  return (
    <div className="col view-body">
      <Tabs tabs={[['countries', 'Государства и договоры'], ['orgs', 'Обстановка в мире']] as [WorldTab, string][]} value={st.worldTab} onChange={(t) => { store.worldTab = t; store.bump(); }} />
      {st.worldTab === 'countries' ? <Diplomacy /> : <WorldPanel />}
    </div>
  );
}
