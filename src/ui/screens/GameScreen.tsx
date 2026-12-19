import { memo, useEffect, useState } from 'react';
import { store, useLive, type View } from '../store';
import { formatDate, toJDN } from '../../core/calendar';
import { setStep, type TurnPlan } from '../../core/turn';
import type { StepUnit } from '../../core/types';
import { DecisionModal } from '../panels/DecisionModal';
import { Cabinet } from '../views/Cabinet';
import { TurnReport } from '../views/TurnReport';
import { StateView } from '../views/StateView';
import { WorldView } from '../views/WorldView';
import { ArmyView } from '../views/ArmyView';
import { MoreView } from '../views/MoreView';
import { StoriesView } from '../views/StoriesView';
import { inbox } from '../digest';
import { warsOf } from '../../core/state';

const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'cabinet', label: 'Кабинет', icon: 'M4 13l2-8h12l2 8v6H4z M4 13h5l1 2h4l1-2h5' },
  { id: 'stories', label: 'Сюжеты', icon: 'M6 3h9l3 3v15H6z M9 9h6 M9 13h6 M9 17h4' },
  { id: 'state', label: 'Государство', icon: 'M3 9l9-5 9 5 M5 10v8 M9.5 10v8 M14.5 10v8 M19 10v8 M3 20h18' },
  { id: 'world', label: 'Мир', icon: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16 M4 12h16 M12 4c3 3 3 13 0 16 M12 4c-3 3-3 13 0 16' },
  { id: 'army', label: 'Армия', icon: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z' },
  { id: 'more', label: 'Ещё', icon: 'M6 12h.01 M12 12h.01 M18 12h.01' },
];

const shortDate = (j: number) => formatDate(j, 'gregorian').replace(/ \d{4} г\.$/, '');

export function GameScreen() {
  const st = useLive();
  const s = st.s!;
  const me = s.countries[s.player.country];
  const pending = inbox(s);
  const decision = st.decisionOpen ? s.pending.find((d) => d.id === st.decisionOpen) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return;
      if (e.key === 'Enter' && !store.turn && !store.decisionOpen) { e.preventDefault(); store.nextTurn(); }
      else if (e.key === 'Escape') store.handleBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!me) return null;
  const atWar = warsOf(s, me.id).length > 0;
  const storyPending = pending.filter((d) => d.kind.startsWith('story:')).length;
  const nav = (
    <>
      {NAV.map((n) => (
        <button key={n.id} aria-current={st.view === n.id || (n.id === 'cabinet' && st.view === 'report') ? 'page' : undefined} onClick={() => store.go(n.id)}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n.icon} /></svg>
          {n.label}
          {n.id === 'cabinet' && pending.length > 0 && <span className="badge">{pending.length}</span>}
          {n.id === 'stories' && storyPending > 0 && <span className="badge">{storyPending}</span>}
        </button>
      ))}
    </>
  );

  return (
    <div className="game" style={{ ['--zoom' as string]: st.fontScale } as React.CSSProperties}>
      <header className="topbar">
        <div className="who">
          <b>{me.name}</b>
          <span>{formatDate(s.clock.day, s.clock.calendar)}{atWar ? ' · война' : ''}</span>
        </div>
        <TurnControl />
      </header>
      <nav className="sidenav" aria-label="Разделы">{nav}</nav>
      <main className="view" key={st.view} aria-busy={!!st.turn}>
        <ViewBody view={st.view} frozen={!!st.turn} />
      </main>
      <nav className="bottomnav" aria-label="Разделы">{nav}</nav>
      {decision && <DecisionModal d={decision} onHide={() => store.openDecision(null)} />}
      <div className="toasts" aria-live="polite">
        {st.toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </div>
  );
}

const STEPS: [string, string][] = [['auto', 'По обстановке'], ['1:day', 'День'], ['1:week', 'Неделя'], ['1:month', 'Месяц'], ['3:month', 'Квартал'], ['6:month', 'Полгода'], ['1:year', 'Год']];

/** Кнопка хода: показывает, до какой даты пойдёт ход; во время хода — прогресс и «Прервать». */
function TurnControl() {
  const st = useLive();
  const s = st.s!;
  const [menu, setMenu] = useState(false);
  const [to, setTo] = useState('');
  if (st.turn) {
    const t = st.turn;
    const share = Math.min(1, (s.clock.day - t.from) / Math.max(1, t.target - t.from));
    return (
      <div className="turnbox">
        <div className="turn-progress" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}>
          <span>Идёт ход · {shortDate(s.clock.day)}</span>
          <i style={{ width: `${share * 100}%` }} />
        </div>
        <button className="btn" onClick={() => store.stopTurn()}>Прервать</button>
      </div>
    );
  }
  const plan = st.plan() as TurnPlan;
  const stepKey = s.clock.auto ? 'auto' : `${s.clock.step.n}:${s.clock.step.unit}`;
  const goTo = () => {
    const [y, m, d] = to.split('-').map(Number);
    if (!y || !m || !d) return;
    setMenu(false);
    store.nextTurn({ to: toJDN(y, m, d, s.clock.calendar) });
  };
  return (
    <div className="turnbox">
      <button className="btn ghost icon" aria-label="Шаг хода и переход к дате" aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>
      <button className="turn" onClick={() => store.nextTurn()} title={`Ход: ${plan.label}${plan.reason ? ` (${plan.reason})` : ''}`}>
        Ход →<small>{shortDate(plan.target)}</small>
      </button>
      {menu && (
        <div className="turn-menu" role="dialog" aria-label="Шаг хода">
          <div className="small muted">Шаг: {plan.label}{plan.reason ? ` — ${plan.reason}` : ''}</div>
          <label className="col small">Шаг хода
            <select value={stepKey} onChange={(e) => {
              const v = e.target.value;
              if (v === 'auto') setStep(s, { auto: true });
              else { const [n, unit] = v.split(':'); setStep(s, { auto: false, n: Number(n), unit: unit as StepUnit }); }
              store.bump();
            }}>
              {STEPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="col small">Продвинуть до даты
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button className="btn primary" disabled={!to} onClick={goTo}>Идти до даты</button>
        </div>
      )}
    </div>
  );
}

/** Содержимое раздела. Во время хода не перерисовывается (frozen): мир меняется каждый день, а читать его
 * имеет смысл после хода — так ход считается быстрее. */
const ViewBody = memo(function ViewBody({ view }: { view: View; frozen: boolean }) {
  return (
    <>
      {view === 'cabinet' && <Cabinet />}
      {view === 'report' && <TurnReport />}
      {view === 'stories' && <StoriesView />}
      {view === 'state' && <StateView />}
      {view === 'world' && <WorldView />}
      {view === 'army' && <ArmyView />}
      {view === 'more' && <MoreView />}
    </>
  );
}, (a, b) => a.view === b.view && b.frozen);
