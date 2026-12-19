/**
 * Раздел «Сюжеты» (AGENTS.md, решение 15; макет docs/mockups/15-1936-stories.html):
 * идущие цепочки страны, документы эпохи, мировая печать и итоги сюжетов.
 */
import { useState } from 'react';
import { store, useStore, type StoriesTab } from '../store';
import { Tabs } from '../components/widgets';
import { StoryDocCard, DOC_LETTER, docKind } from '../components/StoryDoc';
import { formatDate } from '../../core/calendar';
import { storyDef, storyTitle, storyDocs } from '../../core/systems/stories';
import type { GameState, StoryDoc, StoryRun } from '../../core/types';

const TABS: [StoriesTab, string][] = [['active', 'Идут'], ['docs', 'Документы'], ['world', 'В мире'], ['done', 'Итоги']];
const PAGE = 20;

export function StoriesView() {
  const st = useStore();
  const s = st.s!;
  const me = s.player.country;
  const runs = s.stories.active.filter((r) => r.country === me);
  return (
    <div className="col view-body">
      <h2>Сюжеты</h2>
      <Tabs tabs={TABS} value={st.storiesTab} onChange={(t) => store.goStories(t)} />
      {st.storiesTab === 'active' && <Active s={s} runs={runs} />}
      {st.storiesTab === 'docs' && <Docs s={s} list={s.stories.docs.filter((d) => d.country === me)} empty="Документов пока нет: они появятся, когда в стране начнутся сюжеты." />}
      {st.storiesTab === 'world' && <Docs s={s} list={s.stories.docs.filter((d) => d.country !== me && d.public)} empty="Мировая печать пока молчит." />}
      {st.storiesTab === 'done' && <Done s={s} />}
    </div>
  );
}

function Active({ s, runs }: { s: GameState; runs: StoryRun[] }) {
  const me = s.player.country;
  const cal = s.clock.calendar;
  const last = [...s.stories.docs].reverse().find((d) => d.country === me);
  return (
    <>
      <div className="sec">Идут · {runs.length}</div>
      {runs.length === 0 && <p className="small muted">Сейчас в стране нет идущих сюжетов. Они начинаются сами, когда к ним ведёт состояние страны и мира, — без календарных дат.</p>}
      {runs.length > 0 && (
        <div className="card">
          {runs.map((r) => {
            const def = storyDef(r.story);
            const st = def?.stages[r.stage];
            const doc = [...s.stories.docs].reverse().find((d) => d.uid === r.uid);
            const decision = r.decision ? s.pending.find((d) => d.id === r.decision) : undefined;
            const status = decision
              ? `ждёт ответа до ${formatDate(decision.deadline, cal)}`
              : st?.when ? 'ждёт перемен в обстановке'
              : r.due > s.clock.day ? `следующий документ ≈ ${formatDate(r.due, cal)}` : 'документ готовится';
            return (
              <div key={r.uid} className="doc">
                <span className={`ico${decision?.data.urgent ? ' urgent' : ''}`} aria-hidden="true">{decision ? '!' : DOC_LETTER[(doc?.doc ?? st?.doc) ?? 'доклад']}</span>
                <span className="grow">
                  <span className="t">{def?.title ?? r.story}</span>
                  <span className="s">{doc ? `${docKind(doc.doc)}: «${doc.title}» · ` : ''}{status}</span>
                </span>
                {decision && <button className="btn sm" onClick={() => store.openDecision(decision.id)}>Ответить</button>}
              </div>
            );
          })}
        </div>
      )}
      {last && (
        <>
          <div className="sec">Последний документ</div>
          <StoryDocCard d={last} calendar={cal} />
        </>
      )}
    </>
  );
}

function Docs({ s, list, empty }: { s: GameState; list: StoryDoc[]; empty: string }) {
  const [n, setN] = useState(PAGE);
  const cal = s.clock.calendar;
  const rev = [...list].reverse();
  if (!rev.length) return <p className="small muted">{empty}</p>;
  return (
    <div className="col docs">
      {rev.slice(0, n).map((d, i) => (
        <div key={`${d.uid}-${d.day}-${i}`}>
          {d.country !== s.player.country && <div className="tiny dim doc-from">{s.countries[d.country]?.name ?? d.country} · {storyTitle(d.story)}</div>}
          <StoryDocCard d={d} calendar={cal} compact />
        </div>
      ))}
      {rev.length > n && <button className="btn" onClick={() => setN(n + PAGE)}>Показать ещё ({rev.length - n})</button>}
    </div>
  );
}

function Done({ s }: { s: GameState }) {
  const me = s.player.country;
  const cal = s.clock.calendar;
  const mine = s.stories.done.filter((x) => x.country === me && x.line).reverse();
  const world = s.stories.done.filter((x) => x.country !== me && x.line && storyDef(x.story)?.public).reverse().slice(0, 30);
  return (
    <>
      <div className="sec">Сюжеты страны</div>
      <div className="card small">
        {mine.length === 0 && <p className="muted">Ни один сюжет страны ещё не завершился.</p>}
        {mine.map((x) => (
          <div key={x.uid} className="res"><span className="mk">•</span><div><b>{storyTitle(x.story)}</b> — {x.line} <span className="dim">{formatDate(x.end, cal)}</span></div></div>
        ))}
      </div>
      <div className="sec">В мире</div>
      <div className="card small">
        {world.length === 0 && <p className="muted">В мире пока нет завершённых сюжетов.</p>}
        {world.map((x) => (
          <div key={x.uid} className="res"><span className="mk">•</span><div>{x.line} <span className="dim">{formatDate(x.end, cal)}</span></div></div>
        ))}
      </div>
    </>
  );
}

/** Документы сюжетов за ход: свои — все, мировая печать — главное. */
export function TurnStories({ s, from, to }: { s: GameState; from: number; to: number }) {
  const me = s.player.country;
  const docs = storyDocs(s, me, from, to);
  const mine = docs.filter((d) => d.country === me);
  // Мировая печать в сводке — о державах, соседях и тех, с кем у нас дела; остальное — в разделе «Сюжеты»
  const near = new Set([...(s.countries[me]?.ai.rivals ?? []), ...s.treaties.filter((t) => t.status === 'in_force' && t.parties.includes(me)).flatMap((t) => t.parties)]);
  const world = docs.filter((d) => d.country !== me && (near.has(d.country) || (s.countries[d.country]?.eco.gdp ?? 0) > 250)).slice(-4);
  if (!mine.length && !world.length) return null;
  const cal = s.clock.calendar;
  return (
    <>
      <div className="sec">Сюжеты хода</div>
      <div className="col docs">
        {mine.map((d, i) => <StoryDocCard key={`m${i}`} d={d} calendar={cal} compact />)}
        {world.length > 0 && <div className="tiny dim doc-from">Мировая печать</div>}
        {world.map((d, i) => (
          <div key={`w${i}`}>
            <div className="tiny dim doc-from">{s.countries[d.country]?.name ?? d.country}</div>
            <StoryDocCard d={d} calendar={cal} compact />
          </div>
        ))}
      </div>
      <button className="btn sm ghost" onClick={() => store.goStories('docs')}>Все документы сюжетов</button>
    </>
  );
}
