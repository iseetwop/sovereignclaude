import { store, useStore, type StateTab } from '../store';
import { Tabs } from '../components/widgets';
import { moduleActive } from '../../core/modules';
import { Overview } from '../panels/Overview';
import { Economy } from '../panels/Economy';
import { Treasury } from '../panels/Treasury';
import { Population } from '../panels/Population';
import { Politics } from '../panels/Politics';
import { Laws } from '../panels/Laws';
import { Justice } from '../panels/Justice';
import { Projects } from '../panels/Projects';
import { Tech } from '../panels/Tech';
import { Cities } from '../panels/Cities';

const TABS: [StateTab, string, string?][] = [
  ['overview', 'Обзор'], ['economy', 'Экономика'], ['treasury', 'Казна', 'treasury_credit'], ['population', 'Население'], ['politics', 'Политика'],
  ['laws', 'Законы'], ['justice', 'Правосудие', 'laws_justice'], ['projects', 'Проекты'], ['tech', 'Наука'], ['cities', 'Торговля', 'cities_trade'],
];

export function StateView() {
  const st = useStore();
  const s = st.s!;
  const tabs = TABS.filter(([, , m]) => !m || moduleActive(s, m)).map(([id, l]) => [id, l] as [StateTab, string]);
  const tab = tabs.some(([id]) => id === st.stateTab) ? st.stateTab : 'overview';
  return (
    <div className="col view-body">
      <Tabs tabs={tabs} value={tab} onChange={(t) => store.goState(t)} />
      {tab === 'overview' && <Overview />}
      {tab === 'economy' && <Economy />}
      {tab === 'treasury' && <Treasury />}
      {tab === 'population' && <Population />}
      {tab === 'politics' && <Politics />}
      {tab === 'laws' && <Laws />}
      {tab === 'justice' && <Justice />}
      {tab === 'projects' && <Projects />}
      {tab === 'tech' && <Tech />}
      {tab === 'cities' && <Cities />}
    </div>
  );
}
