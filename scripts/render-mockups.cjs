/**
 * Снимки макетов экранов (этап 0): docs/mockups/*.html → docs/mockups/png/*.png, ширина 360 px.
 * Вставки в HTML:
 *   <!--nav:ID-->   нижняя навигация с активным разделом (cabinet | stories | state | world | army | more);
 *   <!--svg:NAME--> содержимое docs/mockups/assets/NAME.svg (строится scripts/prototype-sector.ts).
 * Требует Playwright с Chromium (в проект не входит). Запуск: node scripts/render-mockups.cjs
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'docs', 'mockups');
const outDir = path.join(dir, 'png');
fs.mkdirSync(outDir, { recursive: true });

const ICONS = {
  cabinet: '<path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  stories: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
  state: '<path d="M3 9l9-5 9 5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  world: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16"/>',
  army: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
  more: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
};
const NAMES = { cabinet: 'Кабинет', stories: 'Сюжеты', state: 'Государство', world: 'Мир', army: 'Армия', more: 'Ещё' };
const nav = (active) =>
  '<nav class="nav">' +
  Object.keys(ICONS).map((id) =>
    `<a class="${id === active ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[id]}</svg>${NAMES[id]}</a>`,
  ).join('') +
  '</nav>';

(async () => {
  const files = fs.readdirSync(dir).filter((f) => /^\d\d-.*\.html$/.test(f)).sort();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2 });
  for (const f of files) {
    let html = fs.readFileSync(path.join(dir, f), 'utf8');
    html = html.replace(/<!--nav:(\w+)-->/g, (_, id) => nav(id));
    html = html.replace(/<!--svg:([\w-]+)-->/g, (_, name) => fs.readFileSync(path.join(dir, 'assets', `${name}.svg`), 'utf8'));
    // На снимке всей страницы закреплённая навигация оказалась бы посреди содержимого: ставим её в конец.
    html = html.replace('</head>', '<style>.nav{position:static}.main{padding-bottom:16px}</style></head>');
    const tmp = path.join(dir, `.render-${f}`);
    fs.writeFileSync(tmp, html);
    try {
      await page.goto('file://' + tmp);
      await page.evaluate(() => document.fonts.ready);
      const out = path.join(outDir, f.replace('.html', '.png'));
      await page.screenshot({ path: out, fullPage: true, timeout: 60000 });
      console.log('✓', path.relative(process.cwd(), out));
    } finally {
      fs.unlinkSync(tmp);
    }
  }
  await browser.close();
})();
