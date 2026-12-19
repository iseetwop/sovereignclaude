import { useEffect, useRef } from 'react';
import { store } from '../store';
import type { Decision } from '../../core/types';
import { CertaintyTag } from '../components/widgets';
import { formatDate } from '../../core/calendar';
import { isUrgent } from '../../core/turn';
import { StoryDocCard, docKind } from '../components/StoryDoc';

export function DecisionModal({ d, onHide }: { d: Decision; onHide: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLButtonElement>('.option')?.focus(); }, [d.id]);
  const s = store.s!;
  const urgent = isUrgent(s, d);
  const story = d.kind.startsWith('story:');
  return (
    <div className="modal-back" role="presentation" onKeyDown={(e) => { if (e.key === 'Escape') onHide(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={`dt-${d.id}`} ref={ref}>
        <header>
          <div className="kicker">{urgent ? 'Срочное решение' : 'Решение'} · до {formatDate(d.deadline, s.clock.calendar)}{story ? ` · ${docKind(d.data.doc)}` : ''}</div>
          <h2 id={`dt-${d.id}`} className={story ? 'sr-only' : undefined}>{d.title}</h2>
        </header>
        <div className="body">
          {story
            ? <StoryDocCard d={{ doc: d.data.doc, source: d.data.source ?? '', title: d.title, text: d.text, day: d.created }} calendar={s.clock.calendar} />
            : <p>{d.text}</p>}
          <div className="row" style={{ marginTop: 4 }}><CertaintyTag c={d.certainty} /><span className="tiny dim">Если не решить до срока, будет принят вариант по умолчанию.</span></div>
          {d.options.map((o) => (
            <button key={o.id} className="option" onClick={() => store.act({ type: 'decide', decision: d.id, option: o.id })}>
              <b>{o.label}{o.id === d.fallback ? ' (по умолчанию)' : ''}</b>
              <span>{o.hint}</span>
            </button>
          ))}
          <div className="row between" style={{ marginTop: 12 }}>
            <button className="btn sm ghost" onClick={onHide}>{urgent ? 'Свернуть и осмотреться' : 'Ответить позже'}</button>
            <span className="tiny dim">{urgent ? 'Ход не начнётся, пока нет ответа' : 'Можно сделать ход: до срока вопрос подождёт во «Входящих»'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
