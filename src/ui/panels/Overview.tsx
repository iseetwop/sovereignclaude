import { store, useStore, type PanelId } from '../store';
import { Stat, LineChart, Factors, CertaintyTag } from '../components/widgets';
import { money, people, pct, men, signedPct } from '../../core/format';
import { gdpPerCapita, growthFactors } from '../../core/systems/economy';
import { warsOf, sideOf } from '../../core/state';
import { menUnderArms } from '../../core/systems/military';
import { formatDate, formatMonth } from '../../core/calendar';
import { GOV_NAMES, REGIME_NAMES } from '../names';
import { Icon } from '../components/Icon';
import { moduleActive } from '../../core/modules';

const SECTIONS: [PanelId, string, string, string?][] = [
  ['economy', 'Экономика', 'economy'], ['treasury', 'Казна', 'treasury', 'treasury_credit'], ['politics', 'Политика', 'politics'], ['population', 'Население', 'population'],
  ['laws', 'Законы', 'laws'], ['tech', 'Наука', 'tech'], ['projects', 'Проекты', 'projects'], ['cities', 'Торговля', 'cities', 'cities_trade'],
  ['justice', 'Правосудие', 'justice', 'laws_justice'], ['world', 'Мир', 'world'], ['journal', 'Журнал', 'journal'], ['saves', 'Меню', 'saves'],
];

export function Overview() {
  const st = useStore();
  const s = st.s!;
  const c = s.countries[s.player.country];
  const stats = s.stats[c.id] ?? [];
  const wars = warsOf(s, c.id);
  return (
    <div className="col">
      <div className="small muted">
        {c.ruler.title} · {GOV_NAMES[c.gov]} · {REGIME_NAMES[c.regime]} <CertaintyTag c={c.origin.certainty} />
      </div>
      <div className="stats">
        <Stat label="ВВП" value={money(c.eco.gdp)} sub={`${Math.round(gdpPerCapita(c)).toLocaleString('ru-RU')} $ на душу`} />
        <Stat label="Рост" value={signedPct(c.eco.growth, 1)} tone={c.eco.growth < 0 ? 'neg' : 'pos'} sub="реальный, в год" />
        <Stat label="Население" value={people(c.demo.total)} sub={`${signedPct(c.demo.growth, 2)} в год`} />
        <Stat label="Казна" value={money(c.eco.treasury)} tone={c.eco.arrears > 0 ? 'neg' : undefined} sub={c.eco.arrears > 0 ? `просрочка ${money(c.eco.arrears)}` : undefined} />
        <Stat label="Госдолг" value={pct(c.eco.debt / c.eco.gdp, 0)} sub={`ставка ${pct(c.eco.marketRate, 1)}`} />
        <Stat label="Армия" value={men(menUnderArms(s, c.id))} sub={`резерв ${men(c.mil.manpower)}`} />
        <Stat label="Стабильность" value={Math.round(c.stability)} tone={c.stability < 40 ? 'neg' : undefined} />
        <Stat label="Легитимность" value={Math.round(c.legitimacy)} tone={c.legitimacy < 35 ? 'neg' : undefined} />
        <Stat label="Аппарат" value={`${Math.round(c.adminLoad)} / ${Math.round(c.adminCap)}`} tone={c.adminLoad > c.adminCap ? 'warn' : undefined} sub={c.adminLoad > c.adminCap ? 'перегружен' : 'нагрузка / ёмкость'} />
      </div>
      <Factors title="Почему такой рост экономики?" factors={growthFactors(s, c)} format={(v) => signedPct(v, 2)} />
      {wars.length > 0 && (
        <div className="card">
          <h3>Войны</h3>
          {wars.map((w) => {
            const my = sideOf(w, c.id) === 'att' ? w.score : -w.score;
            return (
              <div key={w.id} className="row between" style={{ padding: '4px 0' }}>
                <span className="grow">{w.name}</span>
                <span className={`num ${my >= 0 ? 'pos' : 'neg'}`}>{my > 0 ? '+' : ''}{Math.round(my)}</span>
                <button className="btn sm" onClick={() => store.openPanel('military', true)}>Подробнее</button>
              </div>
            );
          })}
        </div>
      )}
      <div className="card">
        <h3>ВВП</h3>
        <LineChart points={stats.map((p) => ({ x: p.d, y: p.gdp }))} format={money} labels={(d) => formatMonth(d, 'gregorian')} />
      </div>
      <div className="card">
        <h3>Стабильность</h3>
        <LineChart points={stats.map((p) => ({ x: p.d, y: p.stab }))} format={(v) => v.toFixed(0)} color="#6f98c8" labels={(d) => formatMonth(d, 'gregorian')} />
      </div>
      <div className="card">
        <h3>Поручения аппарату</h3>
        <p className="small muted">Делегированные задачи исполняются по тем же правилам, что и ваши решения, и отражаются в журнале.</p>
        <Toggle label="Автоматически покрывать дефицит займами на рынке" v={s.player.delegation.autoBorrow} on={(v) => store.act({ type: 'delegation', key: 'autoBorrow', value: v })} />
        <Toggle label="Доверить аппарату налоги и бюджет" v={s.player.delegation.autoBudget} on={(v) => store.act({ type: 'delegation', key: 'autoBudget', value: v })} />
        <Toggle label="Решать текущие события без остановки времени" v={s.player.delegation.autoDecisions} on={(v) => store.act({ type: 'delegation', key: 'autoDecisions', value: v })} />
      </div>
      <div className="card">
        <h3>Разделы</h3>
        <div className="stats">
          {SECTIONS.filter(([, , , m]) => !m || moduleActive(s, m)).map(([id, label, icon]) => (
            <button key={id} className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => store.openPanel(id, true)}><Icon name={icon} size={16} />{label}</button>
          ))}
        </div>
      </div>
      <div className="small dim">Следующие выборы: {c.nextElection ? formatDate(c.nextElection, 'gregorian') : 'не проводятся'}</div>
    </div>
  );
}

function Toggle({ label, v, on }: { label: string; v: boolean; on: (v: boolean) => void }) {
  return (
    <label className="module-toggle">
      <input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} />
      <span className="small">{label}</span>
    </label>
  );
}
