/**
 * Документ эпохи (docs/eras/1936/narrative/STYLE.md; макеты 11, 15, 16): газета — газетная полоса,
 * телеграмма и радио — лента, доклад, донесение, сводка, нота и прошение — бланк ведомства.
 */
import type { Calendar, Day, DocKind } from '../../core/types';
import { formatDate } from '../../core/calendar';

export interface DocView {
  doc: DocKind;
  source: string;
  title: string;
  text: string;
  day: Day;
  choice?: string;
  result?: string;
}

const KIND: Record<DocKind, string> = {
  газета: 'газета', хроника: 'хроника', бюллетень: 'деловой бюллетень', телеграмма: 'телеграмма', радио: 'радио',
  доклад: 'доклад', донесение: 'донесение', нота: 'нота', прошение: 'прошение', сводка: 'сводка',
};
/** Буква-значок вида документа для списков. */
export const DOC_LETTER: Record<DocKind, string> = {
  газета: 'Г', хроника: 'Х', бюллетень: 'Б', телеграмма: 'Т', радио: 'Р', доклад: 'Д', донесение: 'Д', нота: 'Н', прошение: 'П', сводка: 'С',
};
export const docKind = (k: DocKind) => KIND[k] ?? k;

const press = (k: DocKind) => k === 'газета' || k === 'хроника' || k === 'бюллетень';
const wire = (k: DocKind) => k === 'телеграмма' || k === 'радио';
/** Название издания без кавычек и пометок источника — для «шапки» газеты. */
const masthead = (source: string) => source.split(' · ')[0].replace(/^«|»$/g, '');

export function StoryDocCard({ d, calendar, compact = false }: { d: DocView; calendar: Calendar; compact?: boolean }) {
  const date = formatDate(d.day, calendar);
  const decision = d.choice ? (
    <>
      <div className="rub">Решение</div>
      <p className="choice">{d.choice}{d.result ? <> — <i>{d.result}</i></> : null}</p>
    </>
  ) : null;
  if (wire(d.doc)) {
    return (
      <article className={`tg${compact ? ' compact' : ''}`} aria-label={`${docKind(d.doc)}: ${d.title}`}>
        <div className="tg-src">{d.source || docKind(d.doc)} · {date}</div>
        <div className="tg-title">{d.title}</div>
        <div>{d.text}</div>
        {d.choice && <div className="tg-choice">Решение: {d.choice}{d.result ? ` — ${d.result}` : ''}</div>}
      </article>
    );
  }
  if (press(d.doc)) {
    return (
      <article className={`paper${compact ? ' compact' : ''}`} aria-label={`${docKind(d.doc)}: ${d.title}`}>
        <div className="mast">{masthead(d.source) || docKind(d.doc)}</div>
        <div className="sub"><span>{docKind(d.doc)}{d.source.includes(' · ') ? ` · ${d.source.split(' · ').slice(1).join(' · ')}` : ''}</span><span>{date}</span></div>
        <h3 className="head">{d.title}</h3>
        <p className="lead">{d.text}</p>
        {decision}
      </article>
    );
  }
  return (
    <article className={`paper form${compact ? ' compact' : ''}`} aria-label={`${docKind(d.doc)}: ${d.title}`}>
      <div className="form-head"><span className="kind">{docKind(d.doc)}</span><span>{date}</span></div>
      {d.source && <div className="form-src">{d.source}</div>}
      <h3 className="head">{d.title}</h3>
      <p className="lead">{d.text}</p>
      {decision}
    </article>
  );
}
