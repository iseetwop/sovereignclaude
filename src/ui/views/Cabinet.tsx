import { store, useStore } from '../store';
import { importantNow, inbox, currentAffairs, type DigestItem, type Target } from '../digest';
import { isUrgent } from '../../core/turn';
import { formatDate } from '../../core/calendar';
import { Bar } from '../components/widgets';

export function goTarget(t?: Target) {
  if (!t) return;
  if (t.decision) return store.openDecision(t.decision);
  if (t.view === 'state' && t.tab) return store.goState(t.tab);
  store.go(t.view);
}

const TONE_CLASS: Record<DigestItem['tone'], string> = { red: 'alert', amber: 'warnc', gold: 'hl', none: '' };

export function Cabinet() {
  const st = useStore();
  const s = st.s!;
  const items = importantNow(s);
  const box = inbox(s);
  const affairs = currentAffairs(s);
  const plan = st.plan();
  const last = s.turns[s.turns.length - 1];
  return (
    <div className="col view-body">
      {last && (
        <button className="card hl row between click" onClick={() => store.showReport(last.n)}>
          <span><b>Сводка хода №{last.n}</b><span className="small muted"> · {formatDate(last.from, s.clock.calendar)} — {formatDate(last.to, s.clock.calendar)}</span></span>
          <span className="why">Открыть</span>
        </button>
      )}

      <div className="sec">Сейчас важно</div>
      {items.length === 0 && <p className="small muted">Острых вопросов нет. Можно заняться реформами или сделать ход.</p>}
      {items.map((it) => (
        <button key={it.key} className={`card col click ${TONE_CLASS[it.tone]}`} onClick={() => goTarget(it.target)}>
          <div className="row between"><b>{it.title}</b>{it.chip && <span className={`chip ${it.tone === 'red' ? 'red' : it.tone === 'amber' ? 'amber' : ''}`}>{it.chip}</span>}</div>
          <span className="small muted">{it.text}</span>
        </button>
      ))}

      <div className="sec">Входящие{box.length ? ` · ${box.length}` : ''}</div>
      {box.length === 0 ? <p className="small muted">Нет вопросов, ждущих решения.</p> : (
        <div className="card">
          {box.map((d) => (
            <button key={d.id} className="doc click" onClick={() => store.openDecision(d.id)}>
              <span className={`ico ${isUrgent(s, d) ? 'urgent' : ''}`}>{isUrgent(s, d) ? '!' : '✉'}</span>
              <span className="grow">
                <span className="t">{d.title}</span>
                <span className="s">{isUrgent(s, d) ? 'Срочно · ' : ''}ответ до {formatDate(d.deadline, s.clock.calendar)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="sec">Текущие дела</div>
      {affairs.length === 0 ? <p className="small muted">Нет дел в работе. Законы, стройки, научные программы и переговоры появятся здесь.</p> : (
        <div className="card col">
          {affairs.map((a) => (
            <div key={a.key}>
              <div className="row between"><span>{a.title}</span>{a.chip ? <span className="chip">{a.chip}</span> : a.progress !== undefined ? <span className="small num">{Math.round(a.progress * 100)} %</span> : null}</div>
              <div className="small muted">{a.detail}</div>
              {a.progress !== undefined && <Bar value={a.progress} />}
            </div>
          ))}
        </div>
      )}

      {plan && (
        <button className="btn primary big" onClick={() => store.nextTurn()} disabled={!!st.turn}>
          Следующий ход → {formatDate(plan.target, s.clock.calendar)} ({plan.label}{plan.reason ? `: ${plan.reason}` : ''})
        </button>
      )}
    </div>
  );
}
