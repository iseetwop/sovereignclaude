/**
 * Прогон симуляции без интерфейса: скорость и санитарные показатели мира.
 * npm run sim:bench -- [страна] [лет] [эпоха: era1936 | modern2026]
 */
import { readFileSync } from 'node:fs';
import { initWorld } from '../src/core/map/world';
import '../src/modules';
import '../src/content/eras';
import { newGame } from '../src/core/scenario';
import { tickDay } from '../src/core/engine';
import { formatDate } from '../src/core/calendar';
import { money, pct, people } from '../src/core/format';
import { resolveDecision } from '../src/core/actions';

const country = process.argv[2] ?? 'DEU';
const years = Number(process.argv[3] ?? 2);
const era = process.argv[4] ?? 'era1936';
initWorld(JSON.parse(readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8')));
let t0 = performance.now();
const s = newGame({ country, mode: 'realistic', seed: 12345, modules: ['treasury_credit', 'cities_trade', 'laws_justice'], era });
console.log(`newGame: ${(performance.now() - t0).toFixed(0)} мс; стран ${Object.keys(s.countries).length}, армий ${Object.keys(s.armies).length}`);
const show = (ids: string[]) => {
  for (const id of ids) {
    const c = s.countries[id];
    if (!c) continue;
    if (!c.exists) { console.log(`${c.name.padEnd(14)} (не существует)`); continue; }
    console.log(`${c.name.padEnd(14)} ВВП ${money(c.eco.gdp).padEnd(14)} рост ${pct(c.eco.growth, 1).padEnd(6)} инфл ${pct(c.eco.inflation, 1).padEnd(6)} доходы ${pct(c.eco.revenue / c.eco.gdp, 1).padEnd(6)} расходы ${pct(c.eco.expense / c.eco.gdp, 1).padEnd(6)} долг ${pct(c.eco.debt / c.eco.gdp, 0).padEnd(5)} ставка ${pct(c.eco.marketRate, 1).padEnd(6)} казна ${money(c.eco.treasury).padEnd(12)} стаб ${c.stability.toFixed(0).padStart(3)} лег ${c.legitimacy.toFixed(0).padStart(3)} нас ${people(c.demo.total)} ${c.exists ? '' : '(не существует)'}`);
  }
};
const watch = era === 'modern2026'
  ? ['USA', 'CHN', 'RUS', 'UKR', 'DEU', 'JPN', 'IND', 'BRA', 'NGA', 'FRA', 'TUR', 'ARG', 'SAU', 'IRN', 'SDN']
  : ['USA', 'GBR', 'FRA', 'DEU', 'ITA', 'SOV', 'JPN', 'CHN', 'POL', 'ESP', 'ETH', 'CSK', 'MAN', 'BRA', 'ARG', 'GXI'];
show(watch);
t0 = performance.now();
const days = Math.round(years * 365);
let decisions = 0;
for (let i = 0; i < days; i++) {
  tickDay(s);
  for (const d of [...s.pending]) { resolveDecision(s, d.id, d.fallback, true); decisions++; }
}
const dt = performance.now() - t0;
console.log(`\n${days} дней за ${(dt / 1000).toFixed(1)} с (${(dt / days).toFixed(2)} мс/день); решений игрока: ${decisions}; дата ${formatDate(s.clock.day, 'gregorian')}`);
show(watch);
const wars = s.wars.filter((w) => w.status === 'active');
console.log(`\nВойн активных: ${wars.length}`);
for (const w of s.wars) console.log(` ${w.status === 'active' ? '•' : '◦'} ${w.name}: счёт ${w.score.toFixed(0)}, сражений ${w.battles}${w.result ? ' — ' + w.result : ''}`);
const imp = s.news.filter((n) => n.importance >= 2).slice(-25);
console.log('\nПоследние важные новости:');
for (const n of imp) console.log(` [${formatDate(n.day, 'gregorian')}] ${n.title}`);
console.log(`\nРазмер сохранения: ${(JSON.stringify(s).length / 1024).toFixed(0)} КБ; договоров ${s.treaties.length}, отношений ${Object.keys(s.relations).length}, посланий ${s.messages.length}`);
