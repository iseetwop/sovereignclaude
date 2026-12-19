/**
 * Как разворачиваются сюжеты мира без вмешательства игрока (все решения — по умолчанию).
 * npm run sim:world -- [лет] [зерно] [страна игрока]
 */
import { readFileSync } from 'node:fs';
import { initWorld } from '../src/core/map/world';
import '../src/modules';
import '../src/content/eras';
import { newGame } from '../src/core/scenario';
import { tickDay } from '../src/core/engine';
import { formatDate } from '../src/core/calendar';
import { resolveDecision } from '../src/core/actions';
import { storyTitle } from '../src/core/systems/stories';

const years = Number(process.argv[2] ?? 3);
const seed = Number(process.argv[3] ?? 12345);
const player = process.argv[4] ?? 'SWE';
initWorld(JSON.parse(readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8')));
const s = newGame({ country: player, mode: 'realistic', seed, modules: ['treasury_credit', 'cities_trade', 'laws_justice'], era: 'era1936' });
for (let i = 0; i < years * 365; i++) { tickDay(s); for (const d of [...s.pending]) resolveDecision(s, d.id, d.fallback, true); }
const KEY = new Set(['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP', 'AUT', 'NEA', 'GDG', 'GXI', 'DNZ', 'LTU', 'CSK']);
for (const d of s.stories.done) {
  if (!KEY.has(d.country) || d.story.startsWith('ev.')) continue;
  console.log(`${formatDate(d.end, 'gregorian').padEnd(20)} ${d.country.padEnd(4)} ${storyTitle(d.story).padEnd(32)} ${d.outcome.padEnd(14)} ${d.line}`);
}
console.log('\nВойны:');
for (const w of s.wars) console.log(` ${w.status === 'active' ? '•' : '◦'} ${w.name} (${formatDate(w.start, 'gregorian')}${w.ended ? ' — ' + formatDate(w.ended, 'gregorian') : ''})${w.result ? ': ' + w.result : ''}`);
