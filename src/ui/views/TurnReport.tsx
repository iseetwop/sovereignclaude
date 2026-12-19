import { store, useStore } from '../store';
import { diffRows, newsBetween, currentAffairs, warRows } from '../digest';
import { men } from '../../core/format';
import { formatDate } from '../../core/calendar';
import { ORDER_STATUS } from '../names';
import { CertaintyTag } from '../components/widgets';
import { goTarget } from './Cabinet';
import { TurnStories } from './StoriesView';

export function TurnReport() {
  const st = useStore();
  const s = st.s!;
  const rec = (st.reportN !== null ? s.turns.find((t) => t.n === st.reportN) : undefined) ?? s.turns[s.turns.length - 1];
  if (!rec) {
    return (
      <div className="col view-body">
        <h2>Сводка хода</h2>
        <p className="muted">Ходов ещё не было. Сделайте первый ход — здесь появится сводка: что изменилось и почему.</p>
        <button className="btn primary" onClick={() => store.go('cabinet')}>В кабинет</button>
      </div>
    );
  }
  const cal = s.clock.calendar;
  const rows = diffRows(rec.before, rec.after);
  const changed = rows.filter((r) => r.tone !== 'dim');
  const steady = rows.filter((r) => r.tone === 'dim');
  const { mine, world } = newsBetween(s, rec.from, rec.to);
  const affairs = currentAffairs(s);
  const isLast = rec.n === s.turns[s.turns.length - 1].n;
  return (
    <div className="col view-body">
      <div>
        <h2>Сводка хода №{rec.n}</h2>
        <div className="small muted">{formatDate(rec.from, cal)} → {formatDate(rec.to, cal)} · шаг: {rec.planned.label}{rec.planned.reason ? ` (${rec.planned.reason})` : ''}</div>
      </div>
      {rec.stop && <div className="card alert small">{rec.stop.text}{rec.stop.decision && s.pending.some((d) => d.id === rec.stop!.decision) && <> <button className="btn sm" onClick={() => store.openDecision(rec.stop!.decision!)}>Ответить</button></>}</div>}
      {!rec.stop && <div className="small muted">Ход прошёл полностью.</div>}

      <TurnStories s={s} from={rec.from} to={rec.to} />

      <div className="sec">События и результаты распоряжений</div>
      <div className="card">
        {rec.orders.length === 0 && mine.length === 0 && <p className="small muted">За ход распоряжения не меняли статуса и важных событий в стране не было.</p>}
        {rec.orders.map((o) => (
          <div key={o.id} className="res">
            <span className={`mk ${o.now === 'done' ? 'ok' : o.now === 'failed' || o.now === 'cancelled' ? 'no' : 'wait'}`}>{o.now === 'done' ? '✓' : o.now === 'failed' || o.now === 'cancelled' ? '✕' : '…'}</span>
            <div><b>{o.title}</b> — {ORDER_STATUS[o.now] ?? o.now}{o.was && o.was !== o.now ? ` (было: ${ORDER_STATUS[o.was] ?? o.was})` : ''}{o.note ? <div className="small muted">{o.note}</div> : null}</div>
          </div>
        ))}
        {mine.slice(-12).reverse().map((n) => (
          <div key={n.id} className="res">
            <span className="mk">•</span>
            <div><b>{n.title}</b><div className="small muted">{n.text}</div></div>
          </div>
        ))}
      </div>

      {warRows(s, rec.before, rec.after).length > 0 && (
        <>
          <div className="sec">Война</div>
          <div className="card">
            {warRows(s, rec.before, rec.after).map((w) => (
              <button key={w.id} className="kv3-row click" onClick={() => store.go('army')} aria-label={`${w.name}: подробнее`}>
                <span className="k">{w.name}{w.ended ? ' (окончена)' : ''}<span className="tiny dim" style={{ display: 'block' }}>наши потери за ход: {men(w.losses)}</span></span>
                <span className="v num">счёт {w.score > 0 ? '+' : ''}{Math.round(w.score)}</span>
                <span className={`d num ${Math.abs(w.delta) < 0.5 ? 'dim' : w.delta > 0 ? 'pos' : 'neg'}`}>{Math.abs(w.delta) < 0.5 ? '0' : `${w.delta > 0 ? '+' : '−'}${Math.abs(Math.round(w.delta))}`}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="sec">Изменения в государстве</div>
      <div className="card">
        <div className="kv3">
          {changed.map((r) => (
            <button key={r.key} className="kv3-row click" onClick={() => goTarget(r.why)} aria-label={`${r.label}: почему так?`}>
              <span className="k">{r.label}</span><span className="v num">{r.now}</span><span className={`d num ${r.tone}`}>{r.delta}</span>
            </button>
          ))}
        </div>
        {steady.length > 0 && (
          <details className="factors" style={{ marginTop: 6 }}>
            <summary>Без заметных изменений: {steady.length}</summary>
            <div className="tiny dim">{steady.map((r) => `${r.label} — ${r.now}`).join('; ')}.</div>
          </details>
        )}
        <div className="tiny dim" style={{ marginTop: 4 }}>Нажмите на строку, чтобы открыть раздел с объяснением «Почему так?».</div>
      </div>

      <div className="sec">Международная обстановка</div>
      <div className="card">
        {world.length === 0 ? <p className="small muted">В мире за ход не произошло событий, заметных для нас.</p> : world.slice(-10).reverse().map((n) => (
          <div key={n.id} className="res">
            <span className="mk">•</span>
            <div>{n.title} <CertaintyTag c={n.certainty} />{n.known > n.day && <span className="tiny dim"> · стало известно {formatDate(n.known, cal)}</span>}</div>
          </div>
        ))}
      </div>

      {isLast && (
        <>
          <div className="sec">Текущие процессы</div>
          <div className="card">
            {affairs.length === 0 ? <p className="small muted">Дел в работе нет.</p> : affairs.slice(0, 8).map((a) => (
              <div key={a.key} className="row between small" style={{ padding: '3px 0' }}><span>{a.title}</span><span className="muted">{a.chip ?? (a.progress !== undefined ? `${Math.round(a.progress * 100)} %` : a.detail)}</span></div>
            ))}
          </div>
        </>
      )}

      <div className="btns">
        <button className="btn" onClick={() => store.goMore('chronicle')}>Все сводки</button>
        <button className="btn primary" onClick={() => store.go('cabinet')}>В кабинет</button>
      </div>
    </div>
  );
}
