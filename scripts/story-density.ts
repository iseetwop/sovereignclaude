/**
 * Плотность сюжетов: сколько сюжетных документов и решений получает игрок за месяц.
 * npm run sim:stories -- [страны через запятую] [лет] [зерно]
 * Мерило сборки (AGENTS.md, решение 15): у ключевой державы в среднем 1–3 сюжетных события в месяц.
 */
import { readFileSync } from 'node:fs';
import { initWorld } from '../src/core/map/world';
import '../src/modules';
import '../src/content/eras';
import { newGame } from '../src/core/scenario';
import { tickDay } from '../src/core/engine';
import { formatDate } from '../src/core/calendar';
import { resolveDecision } from '../src/core/actions';
import { storyDef } from '../src/core/systems/stories';
import { rand } from '../src/core/rng';

const KEY = ['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP'];
const list = process.argv[2] ? process.argv[2].split(',') : KEY;
const years = Number(process.argv[3] ?? 1);
const seed = Number(process.argv[4] ?? 12345);
const verbose = process.argv.includes('-v');
initWorld(JSON.parse(readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8')));

for (const country of list) {
  const s = newGame({ country, mode: 'realistic', seed, modules: ['treasury_credit', 'cities_trade', 'laws_justice'], era: 'era1936' });
  const start = s.clock.day;
  const days = Math.round(years * 365);
  let decisions = 0;
  for (let i = 0; i < days; i++) {
    tickDay(s);
    for (const d of [...s.pending]) {
      // игрок выбирает случайно: так видно ветвление, а не только путь по умолчанию
      const opt = d.kind.startsWith('story:') ? d.options[Math.floor(rand(s) * d.options.length)].id : d.fallback;
      resolveDecision(s, d.id, opt, !d.kind.startsWith('story:'));
      if (d.kind.startsWith('story:')) decisions++;
    }
  }
  const own = s.stories.docs.filter((d) => d.country === country && d.day > start);
  const chains = new Set(own.filter((d) => storyDef(d.story)?.kind === 'chain').map((d) => d.story));
  const events = new Set(own.filter((d) => storyDef(d.story)?.kind === 'event').map((d) => d.uid));
  const runs = new Set(own.map((d) => d.uid));
  const broken = own.filter((d) => /⟨|undefined|NaN|\{[^}]*\}/.test(d.title + d.text));
  const months = years * 12;
  console.log(`${country.padEnd(4)} док ${String(own.length).padStart(3)} (${(own.length / months).toFixed(2)}/мес) · сюжетов ${String(runs.size).padStart(3)} (${(runs.size / months).toFixed(2)}/мес) · решений ${String(decisions).padStart(3)} · цепочек ${chains.size} [${[...chains].join(', ')}] · событий ${events.size}${broken.length ? ` · ОШИБОК ТЕКСТА ${broken.length}` : ''}`);
  for (const b of broken.slice(0, 5)) console.log(`   ! ${b.story}: ${b.title} — ${b.text.slice(0, 160)}`);
  if (verbose) for (const d of own) console.log(`   [${formatDate(d.day, 'gregorian')}] ${d.doc}/${d.source}: ${d.title}${d.choice ? ` → ${d.choice}` : ''}${d.result ? ` (${d.result})` : ''}`);
}
