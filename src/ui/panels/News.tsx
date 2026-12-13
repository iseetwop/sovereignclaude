import { useState } from 'react';
import { useStore } from '../store';
import { CertaintyTag, Tabs } from '../components/widgets';
import { formatDate } from '../../core/calendar';
import { RUBRIC } from '../names';

export function News() {
  const s = useStore().s!;
  const [r, setR] = useState<'all' | 'world' | 'national' | 'military' | 'economic'>('all');
  const me = s.player.country;
  const list = s.news.filter((n) => n.known <= s.clock.day && (r === 'all' || n.rubric === r) && (n.importance >= 1 || n.scope === me)).slice(-150).reverse();
  return (
    <div className="col">
      <Tabs tabs={[['all', 'Все'], ['national', 'Страна'], ['world', 'Мир'], ['military', 'Война'], ['economic', 'Экономика']]} value={r} onChange={setR} />
      {!list.length && <p className="muted small">Новостей пока нет.</p>}
      {list.map((n) => (
        <article key={n.id} className={`news-item imp${n.importance}`}>
          <div className="meta"><span>{formatDate(n.day, 'gregorian')}</span><span>·</span><span>{RUBRIC[n.rubric]}</span>{n.certainty !== 'fact' && <CertaintyTag c={n.certainty} />}</div>
          <div className="title">{n.title}</div>
          <div className="small muted">{n.text}</div>
        </article>
      ))}
    </div>
  );
}
