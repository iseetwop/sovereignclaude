import { store, useStore, type PanelId } from '../store';
import { Icon } from '../components/Icon';
import { Overview } from './Overview';
import { Economy } from './Economy';
import { Treasury } from './Treasury';
import { Politics } from './Politics';
import { Population } from './Population';
import { Laws } from './Laws';
import { Military } from './Military';
import { Diplomacy, CountryPanel } from './Diplomacy';
import { Tech } from './Tech';
import { Projects } from './Projects';
import { Cities } from './Cities';
import { Justice } from './Justice';
import { News } from './News';
import { Journal } from './Journal';
import { Console } from './Console';
import { SavesPanel } from './SavesPanel';
import { WorldPanel } from './WorldPanel';

const TITLES: Partial<Record<PanelId, string>> = {
  overview: 'Обзор государства', economy: 'Экономика и бюджет', treasury: 'Казна и кредит', politics: 'Внутренняя политика', population: 'Население',
  laws: 'Законы', military: 'Вооружённые силы', diplomacy: 'Дипломатия', tech: 'Наука и технологии', projects: 'Государственные проекты',
  cities: 'Города и торговые пути', justice: 'Правосудие', news: 'Новости', journal: 'Журнал решений', console: 'Канцелярия', saves: 'Меню игры', world: 'Мир',
};

export function Panel({ id }: { id: PanelId }) {
  const st = useStore();
  const s = st.s!;
  const title = id === 'country' ? s.countries[st.selCountry ?? '']?.name ?? 'Государство' : TITLES[id] ?? '';
  return (
    <section className="panel" aria-label={title}>
      <header>
        {id === 'country' && <button className="btn icon ghost" aria-label="К списку стран" onClick={() => store.openPanel('diplomacy', true)}><Icon name="back" /></button>}
        <h2>{title}</h2>
        <button className="btn icon ghost" aria-label="Закрыть панель" onClick={() => store.openPanel(null)}><Icon name="close" /></button>
      </header>
      <div className="body">
        {id === 'overview' && <Overview />}
        {id === 'economy' && <Economy />}
        {id === 'treasury' && <Treasury />}
        {id === 'politics' && <Politics />}
        {id === 'population' && <Population />}
        {id === 'laws' && <Laws />}
        {id === 'military' && <Military />}
        {id === 'diplomacy' && <Diplomacy />}
        {id === 'country' && st.selCountry && <CountryPanel id={st.selCountry} />}
        {id === 'tech' && <Tech />}
        {id === 'projects' && <Projects />}
        {id === 'cities' && <Cities />}
        {id === 'justice' && <Justice />}
        {id === 'news' && <News />}
        {id === 'journal' && <Journal />}
        {id === 'console' && <Console />}
        {id === 'saves' && <SavesPanel />}
        {id === 'world' && <WorldPanel />}
      </div>
    </section>
  );
}
