import { useStore } from '../store';
import { Stat, Factors, Bar } from '../components/widgets';
import { approvalFactors, stabilityFactors, legitimacyFactors, adminLoad, GROUP_NAME } from '../../core/systems/politics';
import { GROUPS, type GroupId } from '../../content/groups';
import { pct, signed } from '../../core/format';
import { formatDate } from '../../core/calendar';
import { GOV_NAMES, REGIME_NAMES } from '../names';

export function Politics() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  const groups = [...c.groups].sort((a, b) => b.influence - a.influence);
  const load = adminLoad(s, c);
  return (
    <div className="col">
      <div className="stats">
        <Stat label="Стабильность" value={Math.round(c.stability)} tone={c.stability < 40 ? 'neg' : undefined} />
        <Stat label="Легитимность" value={Math.round(c.legitimacy)} tone={c.legitimacy < 35 ? 'neg' : undefined} />
        <Stat label="Аппарат" value={`${Math.round(c.adminLoad)} / ${Math.round(c.adminCap)}`} tone={c.adminLoad > c.adminCap ? 'warn' : undefined} sub="нагрузка / ёмкость" />
      </div>
      <Factors title="Из чего складывается стабильность" factors={stabilityFactors(s, c)} format={(v) => signed(v, 1)} />
      <Factors title="Из чего складывается легитимность" factors={legitimacyFactors(s, c)} format={(v) => signed(v, 1)} />
      <details className="factors">
        <summary>Нагрузка на государственный аппарат</summary>
        <div style={{ marginTop: 4 }}>
          {load.parts.map((p) => <div key={p.label} className="factor"><span className="muted">{p.label}</span><span className="num">{p.value.toFixed(0)}</span></div>)}
          <p className="tiny dim">Ёмкость зависит от бюджета управления, стабильности и законов. При перегрузке все реформы и стройки идут медленнее, но не запрещаются.</p>
        </div>
      </details>
      <div className="card">
        <h3>Устройство власти</h3>
        <div className="kv small">
          <span>Форма правления</span><span>{GOV_NAMES[c.gov]}</span>
          <span>Режим</span><span>{REGIME_NAMES[c.regime]}</span>
          <span>Глава</span><span>{c.ruler.title}</span>
          <span>Выборы</span><span>{c.nextElection ? formatDate(c.nextElection, 'gregorian') : 'не проводятся'}</span>
        </div>
        {c.legislature && (
          <>
            <div className="divider" />
            <div className="small"><b>{c.legislature.name}</b> — {c.legislature.total} мест. Закон проходит, если «за» больше половины всех мест (конституционный — две трети).</div>
            <div style={{ display: 'flex', height: 12, borderRadius: 4, overflow: 'hidden', margin: '6px 0' }}>
              {Object.entries(c.legislature.seats).filter(([, n]) => n > 0).map(([g, n], i) => (
                <div key={g} title={`${GROUP_NAME(g)}: ${n}`} style={{ width: `${(n / c.legislature!.total) * 100}%`, background: `hsl(${(i * 47) % 360} 35% 50%)` }} />
              ))}
            </div>
            <div className="tiny muted">{Object.entries(c.legislature.seats).filter(([, n]) => n > 0).map(([g, n]) => `${GROUP_NAME(g)} ${n}`).join(' · ')}</div>
          </>
        )}
        {!c.legislature && <p className="small muted">Законодательного органа нет: законы вводятся указом.</p>}
      </div>
      <h3>Группы интересов</h3>
      {groups.map((g) => (
        <div className="card" key={g.id}>
          <div className="row between">
            <b>{GROUPS[g.id as GroupId].name}</b>
            <span className={`num ${g.approval < 35 ? 'neg' : g.approval > 60 ? 'pos' : ''}`}>{Math.round(g.approval)}</span>
          </div>
          <Bar value={g.approval} max={100} color={g.approval < 35 ? 'var(--red)' : g.approval > 60 ? 'var(--green)' : undefined} />
          <div className="tiny muted" style={{ marginTop: 4 }}>Доля населения {pct(g.share, 0)} · влияние {pct(g.influence, 0)} · радикальность {pct(g.radical, 0)}</div>
          <Factors title="Почему такое отношение" factors={approvalFactors(s, c, g.id as GroupId)} format={(v) => signed(v, 1)} />
        </div>
      ))}
    </div>
  );
}
