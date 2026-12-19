/**
 * Сюжеты (AGENTS.md, решение 15; ROADMAP, этап 3): движок, тексты, причинность, ветвление и плотность.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { game1936, game } from './helpers';
import { tickDay } from '../src/core/engine';
import { resolveDecision } from '../src/core/actions';
import { isUrgent } from '../src/core/urgency';
import { serialize, loadSave } from '../src/core/save';
import { rand } from '../src/core/rng';
import { allStories, makeCtx, startStory, storyDef, storyText, storyDocs } from '../src/core/systems/stories';
import { declineName, countNoun, knownNoun } from '../src/core/text';
import type { Decision, GameState, StoryRun } from '../src/core/types';

const KEY = ['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP'];
const storyDecision = (s: GameState): Decision | undefined => s.pending.find((d) => d.kind.startsWith('story:'));
function days(s: GameState, n: number, pick?: (d: Decision) => string) {
  for (let i = 0; i < n; i++) {
    tickDay(s);
    for (const d of [...s.pending]) resolveDecision(s, d.id, pick && d.kind.startsWith('story:') ? pick(d) : d.fallback, !d.kind.startsWith('story:'));
  }
}
const probe = (s: GameState, country: string): StoryRun => ({ uid: '', story: '', country, stage: '', since: s.clock.day, due: s.clock.day, started: s.clock.day, roles: {}, vars: {}, picks: [] });

describe('сюжеты: движок', () => {
  it('развилка сюжета приходит игроку документом эпохи и меняет мир через механики ядра', () => {
    const s = game1936('ESP', 3);
    expect(startStory(s, 'ch.caretaker', 'ESP')).not.toBeNull();
    for (let i = 0; i < 3 && !storyDecision(s); i++) tickDay(s);
    const d = storyDecision(s)!;
    expect(d).toBeDefined();
    expect(d.data.doc).toBe('доклад');
    expect(d.options.map((o) => o.id)).toEqual(['dissolve', 'coalition', 'decrees']);
    expect(d.options.every((o) => o.hint.length > 0 && !o.hint.includes('⟨'))).toBe(true);
    const before = s.countries.ESP.nextElection!;
    resolveDecision(s, d.id, 'dissolve', false);
    expect(s.countries.ESP.nextElection! - s.clock.day).toBeLessThanOrEqual(46);
    expect(s.countries.ESP.nextElection).not.toBe(before);
    const doc = storyDocs(s, 'ESP', 0).find((x) => x.story === 'ch.caretaker')!;
    expect(doc.choice).toBe('Распустить палату: выборы через шесть недель');
    expect(s.stories.done.some((x) => x.story === 'ch.caretaker' && x.outcome === 'dissolved')).toBe(true);
  });

  it('срочная развилка останавливает ход; обычную при поручении решает аппарат', () => {
    const s = game1936('FRA', 4);
    s.player.delegation.autoDecisions = true;
    startStory(s, 'ch.treaty_response', 'FRA', { 'нарушитель': 'DEU', 'сосед': 'FRA', 'гарант': 'GBR' });
    for (let i = 0; i < 5 && !storyDecision(s); i++) tickDay(s);
    const d = storyDecision(s)!;
    expect(d.data.urgent).toBe(true);
    expect(isUrgent(s, d)).toBe(true);
    // обычная развилка при поручении не доходит до игрока
    const s2 = game1936('ESP', 4);
    s2.player.delegation.autoDecisions = true;
    startStory(s2, 'ch.caretaker', 'ESP');
    for (let i = 0; i < 5; i++) tickDay(s2);
    expect(storyDecision(s2)).toBeUndefined();
    expect(s2.news.some((n) => n.title.startsWith('По поручению'))).toBe(true);
  });

  it('ИИ проходит те же сюжеты: за год у других держав есть завершённые цепочки с исходами', () => {
    const s = game1936('SWE', 5);
    days(s, 365);
    const ai = s.stories.done.filter((x) => x.country !== 'SWE' && storyDef(x.story)?.kind === 'chain');
    expect(ai.length).toBeGreaterThan(10);
    expect(new Set(ai.map((x) => x.country)).size).toBeGreaterThan(5);
  });

  it('сюжеты сохраняются и загружаются; сохранение версии 4 получает пустые сюжеты', () => {
    const s = game1936('ESP', 6);
    startStory(s, 'ch.caretaker', 'ESP');
    days(s, 40);
    const r = loadSave(serialize(s));
    expect(r.errors).toEqual([]);
    expect(r.state!.stories).toEqual(s.stories);
    const raw = JSON.parse(serialize(game('DEU', 6)));
    raw.v = 4; delete raw.stories;
    const old = loadSave(JSON.stringify(raw));
    expect(old.errors).toEqual([]);
    expect(old.state!.stories.active).toEqual([]);
    expect(old.state!.stories.docs).toEqual([]);
  });
});

describe('сюжеты: текст', () => {
  it('названия склоняются, числа согласуются с существительными', () => {
    expect(declineName('Франция', 'р')).toBe('Франции');
    expect(declineName('Германия', 'в')).toBe('Германию');
    expect(declineName('Великобритания', 'т')).toBe('Великобританией');
    expect(declineName('США', 'р')).toBe('США');
    expect(countNoun(21, 'дивизия')).toBe('21 дивизия');
    expect(countNoun(3, 'дивизия')).toBe('3 дивизии');
    expect(countNoun(5, 'дивизия')).toBe('5 дивизий');
    expect(countNoun(12, 'батальон')).toBe('12 батальонов');
  });

  it('все существительные при числах есть в таблице согласования', () => {
    const dir = fileURLToPath(new URL('../src/content/eras/era1936/stories/', import.meta.url));
    for (const f of readdirSync(dir)) {
      for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/\{число:[^:{}]+:([^:{}]+)(?::[^{}]+)?\}/g)) expect(knownNoun(m[1]), `${f}: ${m[0]}`).toBe(true);
    }
  });

  it('глагол согласуется с родом и числом названия страны', () => {
    const s = game1936('DEU', 7);
    const run = (country: string): StoryRun => ({ ...probe(s, country), roles: {} });
    const t = (c: string) => storyText(s, run(c), '{страна} обратил{страна:оконч_ся} в Лигу; {страна} отказал{страна:оконч} в помощи.');
    expect(t('FRA')).toBe('Франция обратилась в Лигу; Франция отказала в помощи.');
    expect(t('SOV')).toBe('СССР обратился в Лигу; СССР отказал в помощи.');
    expect(t('USA')).toBe('США обратились в Лигу; США отказали в помощи.');
  });

  it('у каждого сюжета есть документ, заголовок и текст; варианты с подсказками; хроника без пустых вставок', () => {
    for (const def of allStories()) {
      expect(def.stages[def.first], def.id).toBeDefined();
      for (const [id, st] of Object.entries(def.stages)) {
        expect(st.doc, `${def.id}.${id}`).toBeTruthy();
        expect(st.title, `${def.id}.${id}`).toBeTruthy();
        expect(st.text, `${def.id}.${id}`).toBeTruthy();
        for (const o of st.options ?? []) {
          expect(o.hint, `${def.id}.${id}.${o.id}`).toBeTruthy();
          const n = typeof o.next === 'string' ? o.next : null;
          if (n) expect(def.stages[n], `${def.id}.${id}.${o.id} → ${n}`).toBeDefined();
        }
        if (typeof st.next === 'string') expect(def.stages[st.next], `${def.id}.${id} → ${st.next}`).toBeDefined();
      }
    }
  });

  it('за год кампании документы сюжетов игрока не содержат нераскрытых вставок', () => {
    const s = game1936('FRA', 8);
    days(s, 365, (d) => d.options[Math.floor(rand(s) * d.options.length)].id);
    const docs = s.stories.docs;
    expect(docs.length).toBeGreaterThan(10);
    for (const d of docs) expect(`${d.title} ${d.text} ${d.source}`, `${d.story}: ${d.title}`).not.toMatch(/⟨|undefined|NaN|\{[^}]*\}/);
  });
});

describe('сюжеты: причинность', () => {
  const DIR = fileURLToPath(new URL('../src/content/eras/era1936/stories/', import.meta.url));
  it('тексты сюжетов не читают календарь', () => {
    for (const f of readdirSync(DIR)) {
      const src = readFileSync(join(DIR, f), 'utf8');
      expect(src, f).not.toMatch(/toJDN|ymdArray|formatDate|new Date|Date\.now/);
    }
  });

  it('вероятность начала сюжета не зависит от даты: сдвиг на 4 года при том же состоянии ничего не меняет', () => {
    const s = game1936('SWE', 9);
    days(s, 60);
    const shift = 1461; // ровно четыре года: то же время года
    const before: Record<string, number> = {};
    for (const id of KEY) {
      const x = makeCtx(s, probe(s, id));
      for (const def of allStories()) before[`${def.id}|${id}`] = def.chance(x);
    }
    s.clock.day += shift;
    for (const c of Object.values(s.countries)) if (c.nextElection !== null) c.nextElection += shift;
    for (const id of KEY) {
      const x = makeCtx(s, probe(s, id));
      for (const def of allStories()) expect(def.chance(x), `${def.id} у ${id}`).toBe(before[`${def.id}|${id}`]);
    }
  });
});

describe('сюжеты: ветвление и плотность', () => {
  it('ключевая развилка даёт разные страны через год: роспуск кортесов или коалиция без выборов', () => {
    let differ = 0;
    for (const seed of [11, 12, 13]) {
      const branch = (opt: string) => {
        const s = game1936('ESP', seed);
        startStory(s, 'ch.caretaker', 'ESP');
        days(s, 365, (d) => (d.data.story === 'ch.caretaker' ? opt : d.fallback));
        const c = s.countries.ESP;
        return { elected: (c.flags.electionDay ?? 0) > 0, ruler: c.ruler.name, side: s.stories.mem['ESP|ruling.side'], civil: s.stories.mem['ESP|civilwar'] };
      };
      const a = branch('dissolve'), b = branch('coalition');
      expect(a.elected).toBe(true);
      expect(b.elected).toBe(false);
      if (a.ruler !== b.ruler || a.side !== b.side || a.civil !== b.civil) differ++;
    }
    expect(differ).toBeGreaterThanOrEqual(2);
  });

  it('у ключевых держав в среднем не меньше одного сюжетного события или решения в месяц и не меньше трёх цепочек за год', () => {
    const per: { id: string; docs: number; chains: number }[] = [];
    for (const id of KEY) {
      const s = game1936(id, 21);
      const start = s.clock.day;
      days(s, 365, (d) => d.options[Math.floor(rand(s) * d.options.length)].id);
      const own = s.stories.docs.filter((d) => d.country === id && d.day > start);
      per.push({ id, docs: own.length, chains: new Set(own.filter((d) => storyDef(d.story)?.kind === 'chain').map((d) => d.story)).size });
    }
    const avgDocs = per.reduce((a, p) => a + p.docs, 0) / per.length / 12;
    const avgChains = per.reduce((a, p) => a + p.chains, 0) / per.length;
    console.log(`плотность сюжетов: ${avgDocs.toFixed(2)} в месяц, цепочек за год в среднем ${avgChains.toFixed(1)}; ${per.map((p) => `${p.id} ${p.docs}/${p.chains}`).join(', ')}`);
    expect(avgDocs).toBeGreaterThanOrEqual(1);
    expect(avgChains).toBeGreaterThanOrEqual(3);
    for (const p of per) expect(p.chains, p.id).toBeGreaterThanOrEqual(2);
  }, 120_000);
});
