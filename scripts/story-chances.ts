/**
 * Вероятности начала сюжетов в месяц у ключевых держав (через N дней кампании).
 * npm run sim:chances -- [дней]
 */
import { readFileSync } from 'node:fs';
import { initWorld } from '../src/core/map/world';
import '../src/modules';
import '../src/content/eras';
import { newGame } from '../src/core/scenario';
import { allStories, makeCtx } from '../src/core/systems/stories';
import { tickDay } from '../src/core/engine';
import { resolveDecision } from '../src/core/actions';

initWorld(JSON.parse(readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8')));
const s = newGame({ country: 'DEU', mode: 'realistic', seed: 1, modules: ['treasury_credit', 'cities_trade', 'laws_justice'], era: 'era1936' });
const days = Number(process.argv[2] ?? 0);
for (let i = 0; i < days; i++) { tickDay(s); for (const d of [...s.pending]) resolveDecision(s, d.id, d.fallback, true); }
for (const id of ['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP']) {
  const x = makeCtx(s, { uid: '', story: '', country: id, stage: '', since: s.clock.day, due: s.clock.day, started: s.clock.day, roles: {}, vars: {}, picks: [] });
  const sum = { event: 0, chain: 0 };
  const list: string[] = [];
  for (const d of allStories()) {
    const p = d.chance(x);
    if (p > 0) { sum[d.kind] += p; list.push(`${d.id.replace(/^(ev|ch)\./, '')} ${p.toFixed(2)}`); }
  }
  console.log(`${id}: события ${sum.event.toFixed(2)}, цепочки ${sum.chain.toFixed(2)} — ${list.join(', ')}`);
}
