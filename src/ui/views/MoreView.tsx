import { store, useStore, type MoreTab } from '../store';
import { Tabs } from '../components/widgets';
import { Console } from '../panels/Console';
import { News } from '../panels/News';
import { Journal } from '../panels/Journal';
import { SavesPanel } from '../panels/SavesPanel';
import { Settings } from './Settings';
import { formatDate } from '../../core/calendar';

const TABS: [MoreTab, string][] = [['chancellery', 'Канцелярия'], ['chronicle', 'Сводки'], ['news', 'Новости'], ['journal', 'Журнал'], ['settings', 'Настройки'], ['saves', 'Сохранения']];

export function MoreView() {
  const st = useStore();
  return (
    <div className="col view-body">
      <Tabs tabs={TABS} value={st.moreTab} onChange={(t) => store.goMore(t)} />
      {st.moreTab === 'chancellery' && <Console />}
      {st.moreTab === 'chronicle' && <Chronicle />}
      {st.moreTab === 'news' && <News />}
      {st.moreTab === 'journal' && <Journal />}
      {st.moreTab === 'settings' && <Settings />}
      {st.moreTab === 'saves' && <SavesPanel />}
    </div>
  );
}

/** Сводки прошлых ходов (хранятся последние 24). */
function Chronicle() {
  const s = useStore().s!;
  const turns = [...s.turns].reverse();
  if (!turns.length) return <p className="small muted">Ходов ещё не было.</p>;
  return (
    <div className="card">
      {turns.map((t) => (
        <button key={t.n} className="doc click" onClick={() => store.showReport(t.n)}>
          <span className="ico">{t.n}</span>
          <span className="grow">
            <span className="t">{formatDate(t.from, s.clock.calendar)} → {formatDate(t.to, s.clock.calendar)}</span>
            <span className="s">{t.stop ? t.stop.text : `Шаг: ${t.planned.label}`}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
