import { useState } from 'react';
import { store, useStore } from '../store';
import { Bar } from '../components/widgets';
import { PROJECT_TYPES, PROJECT_TYPE } from '../../content/projects';
import { projectStage, canStartProject } from '../../core/systems/development';
import { projectCost } from '../../core/systems/economy';
import { ownedProvs } from '../../core/state';
import { provinceNames } from '../../core/map/world';
import { moduleActive } from '../../core/modules';
import { money, pct, people } from '../../core/format';
import { formatDate } from '../../core/calendar';

export function Projects() {
  const st = useStore();
  const s = st.s!;
  const c = s.countries[s.player.country];
  const names = provinceNames(2026);
  const types = PROJECT_TYPES.filter((t) => !t.module || moduleActive(s, t.module));
  const [type, setType] = useState(types[0].id);
  const own = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id).sort((a, b) => s.provinces[b].pop - s.provinces[a].pop);
  const [prov, setProv] = useState<number>(st.selProv !== null && s.provinces[st.selProv].o === c.id ? st.selProv : c.capital);
  const t = PROJECT_TYPE[type];
  const target = t.scope === 'country' ? null : prov;
  const err = canStartProject(s, c, type, target);
  const mine = s.projects.filter((p) => p.country === c.id && p.status !== 'cancelled').sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || b.started - a.started);
  return (
    <div className="col">
      <div className="card col">
        <h3>Новый проект</h3>
        <label className="col small">Тип
          <select value={type} onChange={(e) => setType(e.target.value)}>{types.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>
        <div className="tiny muted">{t.desc} Эффект: {t.effect}.</div>
        {t.scope === 'province' && (
          <label className="col small">Провинция
            <select value={prov} onChange={(e) => setProv(Number(e.target.value))}>
              {own.slice(0, 300).map((p) => <option key={p} value={p}>{names[p]} · {people(s.provinces[p].pop)} · уровень {s.provinces[p].b[type] ?? 0}</option>)}
            </select>
          </label>
        )}
        <div className="small">Смета ≈ <b>{money(projectCost(s, type, target, c))}</b> · срок ≈ {t.months} мес. при полной мощности аппарата</div>
        {err && <div className="tiny warn">{err}</div>}
        <button className="btn primary" disabled={!!err} onClick={() => store.act({ type: 'project', project: type, prov: target })}>Утвердить проект</button>
        <p className="tiny dim">Оплата идёт ежемесячно из бюджета. При перегрузке аппарата или кассовом разрыве стройка замедляется, а смета растёт.</p>
      </div>
      <h3>Проекты государства</h3>
      {!mine.length && <p className="small muted">Проектов пока нет.</p>}
      {mine.map((p) => (
        <div className="card" key={p.id}>
          <div className="row between"><b>{p.title}</b><span className="chip">{projectStage(p)}</span></div>
          <Bar value={p.progress} />
          <div className="tiny muted" style={{ marginTop: 4 }}>
            Готовность {pct(p.progress, 0)} · затраты {money(p.spent)} из {money(p.cost)} · начат {formatDate(p.started, 'gregorian')}
            {p.status === 'suspended' ? ' · приостановлен (провинция вне контроля)' : ''}{p.commissioned ? ` · введён ${formatDate(p.commissioned, 'gregorian')}` : ''}
          </div>
          {(p.status === 'executing' || p.status === 'suspended') && <button className="btn sm danger" style={{ marginTop: 6 }} onClick={() => { if (confirm('Отменить проект? Потраченные средства не вернуть.')) store.act({ type: 'project_cancel', id: p.id }); }}>Отменить</button>}
        </div>
      ))}
    </div>
  );
}
