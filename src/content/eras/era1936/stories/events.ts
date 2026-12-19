/**
 * Одиночные события эпохи 1936 г. — первая партия из каталога `docs/eras/1936/narrative/EVENTS.md`.
 * Каждое — одна развилка: причина в состоянии страны, документ эпохи, варианты с подсказкой
 * последствий и выбор ИИ. Последствия — через механики ядра.
 */
import type { StoryDef, StoryCtx, StoryOption, StoryStage } from '../../types';
import type { DocKind } from '../../../../core/types';
import { TECH } from '../tech';
import { stateByCode } from '../states';
import { deficitShare, parliamentary, polarization, repressive, refugeeSource, fictional, bank, party, roundPeople, mainPort } from './lib';

const DOC = 'narrative/EVENTS.md';
const DRY = new Set(['eeur', 'sib', 'casia', 'sasia', 'china', 'anat', 'iran', 'maghreb', 'egypt', 'arab', 'safr', 'soam', 'nam', 'oce', 'mesoam', 'seur']);
/** Макрорегион государства (из справочника эпохи). */
function regionOf(x: StoryCtx): string { return stateByCode(x.c.id)?.region ?? ''; }

function ev(id: string, title: string, rubric: StoryDef['rubric'], stage: {
  doc: DocKind; source?: StoryStage['source']; title: StoryStage['title']; text: StoryStage['text']; options?: StoryOption[]; ai?: StoryStage['ai']; urgent?: boolean; public?: boolean;
}, chance: StoryDef['chance'], setup?: StoryDef['setup'], cooldown = 730): StoryDef {
  return { id, title, kind: 'event', rubric, doc: `${DOC}#${id}`, chance: (x) => Math.min(0.5, chance(x) * EVENT_RATE), setup, cooldown, first: 's', stages: { s: stage } };
}
/**
 * Вероятности событий рассчитаны на полный каталог из 120 событий (STORIES.md). Пока готовы 30, они
 * умножены, чтобы у игрока было хотя бы одно сюжетное событие или решение в месяц (решение 15);
 * при полном каталоге множитель вернётся к 1. Пауза между повторами одного события — 2 года.
 */
const EVENT_RATE = 3;
const gdpAmount = (x: StoryCtx, share: number) => x.gdp() * share;

export const EVENTS_1936: StoryDef[] = [
  // ———————————————— Экономика ————————————————
  ev('ev.eco.bank_run', 'Очереди у банка', 'экономика', {
    doc: 'хроника', source: '{издание:делов}', title: 'Очереди у {банк:р}',
    text: 'С утра у отделений {банк:р} в {столица:п} стоят очереди вкладчиков. Банк выдал за день {деньги:N}; правление просит казначейство о поддержке.',
    options: [
      { id: 'support', label: 'Поддержать банк за счёт казны', hint: '−{деньги:N} · паника стихает', apply: (x) => { x.spend(x.num('N') / x.gdp(), 'relief'); x.stab(1); return 'Банк получил кредит казначейства; очереди рассосались.'; } },
      { id: 'guarantee', label: 'Гарантировать вклады законом', hint: 'Доверие вкладчиков растёт · риски ложатся на казну', apply: (x) => { x.group('pensioners', 4); x.group('specialists', 2); x.later('guarantee_cost', [90, 240]); return 'Объявлена государственная гарантия вкладов.'; } },
      { id: 'refuse', label: 'Пусть банк сам выкручивается', hint: 'Банкротство вероятно · мелкие собственники −8', apply: (x) => { x.growth(-0.004); x.group('pensioners', -8); x.group('specialists', -3); return 'Банк приостановил платежи; вкладчики ждут ликвидации.'; } },
    ],
    ai: (x) => (x.c.eco.treasury > x.num('N') * 3 ? 'support' : 'refuse'),
  }, (x) => ((x.c.eco.debt / x.gdp() > 0.6 && x.c.eco.marketRate > 0.05) || (x.law('capital') === 'open' && x.c.eco.unemployment > 0.08) ? 0.035 : 0.004),
  (x) => { x.set('банк', bank(x)); x.set('N', gdpAmount(x, 0.002)); }),

  ev('ev.eco.harvest_record', 'Рекордный урожай', 'экономика', {
    doc: 'доклад', source: 'Доклад: {должность:министр_земледелия}', title: 'Рекордный урожай',
    text: 'Сбор зерна превысил прошлогодний на {процент:прирост}. Цены на хлеб падают; крестьяне жалуются, что продают дешевле, чем в прошлом году.',
    options: [
      { id: 'reserve', label: 'Закупить зерно в резерв', hint: '−{деньги:N} · крестьянство +6 · запас на неурожай', apply: (x) => { x.spend(x.num('N') / x.gdp(), 'relief'); x.group('rural', 6); x.c.demo.food = Math.min(1.2, x.c.demo.food + 0.05); return 'Зерно закуплено в государственный резерв.'; } },
      { id: 'export', label: 'Разрешить вывоз без пошлин', hint: 'Экспорт растёт · хлеб в городах дорожает', apply: (x) => { x.group('rural', 3); x.group('workers', -3); x.growth(0.002); return 'Вывоз зерна освобождён от пошлин.'; } },
      { id: 'none', label: 'Ничего не делать', hint: 'Цены падают · крестьянство −4, рабочие +2', apply: (x) => { x.group('rural', -4); x.group('workers', 2); } },
    ],
    ai: (x) => (x.approval('rural') < 45 ? 'reserve' : 'none'),
  }, (x) => ((x.season() === 'лето' || x.season() === 'осень') ? 0.02 + (x.law('agrarian') === 'reform' ? 0.01 : 0) + ((x.c.tech.known.mech_agri ?? 0) >= 1 ? 0.01 : 0) : 0),
  (x) => { x.set('прирост', 0.08 + x.rand() * 0.12); x.set('N', gdpAmount(x, 0.001)); }),

  ev('ev.eco.dockers', 'Забастовка докеров', 'экономика', {
    doc: 'телеграмма', source: 'Телеграмма из порта', title: 'Порт {порт:р} стоит',
    text: '{порт}, {дата:кратко}. Докеры прекратили погрузку тчк в порту стоят {число:N:судно} тчк требуют прибавки и найма через профсоюз тчк',
    options: [
      { id: 'concede', label: 'Уговорить хозяев уступить', hint: 'Рабочие +4 · промышленники −3', apply: (x) => { x.group('workers', 4); x.group('business', -3); return 'Хозяева согласились на прибавку; погрузка возобновилась.'; } },
      { id: 'troops', label: 'Прислать солдат на погрузку', hint: 'Порт работает · рабочие −10 · риск всеобщей забастовки', apply: (x) => { x.group('workers', -10); x.setFlag('strike.provoked', 1); return 'Солдаты грузят суда; профсоюз объявил протест.'; } },
      { id: 'wait', label: 'Ждать', hint: 'Экспорт задерживается на 2–4 недели', apply: (x) => { x.growth(-0.002); } },
    ],
    ai: (x) => (x.c.regime === 'aut' ? 'troops' : 'concede'),
  }, (x) => (mainPort(x) && x.approval('workers') < 45 && x.law('unions') !== 'banned' ? 0.04 : 0), (x) => { const p = mainPort(x); if (!p) return false; x.set('порт', p); x.set('N', x.between(8, 40)); }),

  ev('ev.eco.oilfield', 'Найдено месторождение', 'экономика', {
    doc: 'доклад', source: '{издание:делов}', title: 'Нефть близ {город:р}',
    text: 'Геологи нашли нефть близ {город:р}. Иностранные компании уже присылают представителей.',
    options: [
      { id: 'state', label: 'Государственная разработка', hint: 'Долгая стройка · −{деньги:N} · вся прибыль казне', apply: (x) => { x.spend(x.num('N') / x.gdp(), 'projects'); x.later('oil_state', [540, 900]); return 'Создан государственный нефтяной трест; бурение начнётся весной.'; } },
      { id: 'concession', label: 'Концессия иностранной компании', hint: 'Быстро · доход меньше · отношения с её страной +', apply: (x) => { x.later('oil_concession', [180, 360]); const p = x.pick(['GBR', 'USA', 'NLD', 'FRA'].filter((k) => k !== x.c.id && x.s.countries[k])); if (p) x.opinion(p, 6); return 'Концессия передана иностранной компании.'; } },
      { id: 'wait', label: 'Отложить', hint: 'Месторождение ждёт' },
    ],
    ai: (x) => (x.c.eco.treasury > x.num('N') * 2 ? 'state' : 'concession'),
  }, (x) => 0.002 + (x.colonies().length ? 0.001 : 0), (x) => { x.set('город', x.pick(x.provinces().slice(0, 8).map((p) => x.provName(p)))); x.set('N', gdpAmount(x, 0.003)); }, 3650),

  ev('ev.eco.gold_flight', 'Утечка золота', 'экономика', {
    doc: 'бюллетень', source: '{издание:делов}', title: 'Золото уходит',
    text: 'Золотой запас за неделю сократился на {деньги:N}. {издание:делов} пишет о «тихом бегстве капитала» за границу.',
    options: [
      { id: 'rate', label: 'Поднять учётную ставку', hint: 'Отток замедляется · кредит дорожает · рост −0,3', apply: (x) => { x.growth(-0.003); x.inflation(-0.004); x.c.eco.reserves = Math.max(0, x.c.eco.reserves - x.num('N') * 0.5); return 'Учётная ставка повышена; отток замедлился.'; } },
      { id: 'controls', label: 'Ввести валютный контроль', hint: 'Отток остановлен · крупные собственники −10 · торговля сложнее', apply: (x) => { x.setLaw('capital', 'controls', 0.6); x.group('business', -10); return 'Введён валютный контроль: обмен валюты — только с разрешения.'; } },
      { id: 'parity', label: 'Заявить о незыблемости паритета', hint: 'Ничего не стоит сейчас · если не поверят — отток растёт', apply: (x) => { x.c.eco.reserves = Math.max(0, x.c.eco.reserves - x.num('N')); if (x.chance(0.5)) x.later('parity_doubt', [60, 150]); return 'Правительство обещало удержать паритет любой ценой.'; } },
    ],
    ai: (x) => (x.c.regime === 'aut' ? 'controls' : 'rate'),
  }, (x) => (x.law('capital') === 'open' ? (deficitShare(x.c) > 0.05 ? 0.07 : 0.02) : 0), (x) => { x.set('N', Math.max(x.c.eco.reserves * 0.04, gdpAmount(x, 0.002))); }, 365),

  ev('ev.eco.cartel_offer', 'Предложение картеля', 'экономика', {
    doc: 'прошение', source: 'Объединение промышленников', title: 'Заводы просят узаконить картель',
    text: 'Крупнейшие заводы {отрасль:р} предлагают договориться о квотах и ценах и просят правительство придать соглашению силу закона.',
    options: [
      { id: 'approve', label: 'Утвердить картель', hint: 'Цены в отрасли растут · крупные собственники +8 · потребители −4', apply: (x) => { x.group('business', 8); x.group('workers', -4); x.inflation(0.004); return 'Картельное соглашение утверждено.'; } },
      { id: 'refuse', label: 'Отказать', hint: 'Цены падают · закрытие слабых заводов', apply: (x) => { x.group('business', -4); x.unemployment(0.003); } },
    ],
    ai: (x) => (x.law('property') === 'mixed' || x.law('property') === 'works' ? 'approve' : 'refuse'),
  }, (x) => (x.law('property') !== 'state' && x.gdp() > 30 ? 0.02 : 0), (x) => { x.set('отрасль', x.pick(['угольная промышленность', 'металлургия', 'текстильная промышленность', 'химическая промышленность'])); }),

  // ———————————————— Общество ————————————————
  ev('ev.soc.epidemic_typhus', 'Вспышка тифа', 'общество', {
    doc: 'доклад', source: 'Доклад: {должность:министр_здравоохранения}', title: 'Сыпной тиф в {регион:п}', urgent: true,
    text: 'В {регион:п} — {число:N:случай} сыпного тифа за две недели. Больницы переполнены; врачей не хватает.',
    options: [
      { id: 'quarantine', label: 'Карантин и санитарные отряды', hint: '−{деньги:M} · вспышка гаснет за месяц', apply: (x) => { x.spend(x.num('M') / x.gdp(), 'relief'); x.c.demo.health = Math.min(0.99, x.c.demo.health + 0.003); return 'Карантин введён; санитарные отряды работают в уездах.'; } },
      { id: 'hospitals', label: 'Только помощь больницам', hint: 'Дешевле · вспышка может перекинуться', apply: (x) => { x.spend(x.num('M') * 0.3 / x.gdp(), 'relief'); if (x.chance(0.4)) { x.c.flags.epidemic = 3; x.c.demo.health = Math.max(0.05, x.c.demo.health - 0.01); return 'Тиф перекинулся в соседние уезды.'; } } },
      { id: 'hide', label: 'Скрыть, чтобы не было паники', hint: 'Ничего сейчас · при раскрытии −доверие, смертность выше', apply: (x) => { x.c.flags.epidemic = 3; if (x.chance(0.6)) x.later('typhus_revealed', [30, 90]); } },
    ],
    ai: (x) => (x.c.eco.treasury > x.num('M') * 3 ? 'quarantine' : 'hospitals'),
  }, (x) => (x.c.demo.health < 0.45 || x.c.demo.food < 0.95 || x.atWar() ? 0.025 : 0.003), (x) => { x.set('регион', x.provName(x.pick(x.provinces().slice(0, 10)))); x.set('N', x.between(300, 4000)); x.set('M', gdpAmount(x, 0.0008)); }),

  ev('ev.soc.aviator', 'Рекорд авиатора', 'общество', {
    doc: 'газета', source: '{издание:правит} · персонаж вымышленный', title: 'Новый рекорд дальности', public: true,
    text: 'Лётчик {персонаж} пролетел без посадки от {столица:р} до {город:р}: {число:путь:километр} за {число:время:час}. Это новый рекорд дальности.',
    options: [
      { id: 'honor', label: 'Наградить и устроить встречу', hint: 'Немного денег · настроения + на месяц', apply: (x) => { x.spend(0.00005); x.stab(2); x.group('youth', 4); } },
      { id: 'airforce', label: 'Пригласить лётчика в авиацию', hint: 'Престиж + · опыт для программы авиации', apply: (x) => { x.reputation(1); const p = x.c.tech.programs.find((q) => q.tech === 'monoplanes' && q.status === 'active'); if (p) p.progress = Math.min(0.99, p.progress + 0.05); } },
    ],
  }, (x) => (((x.c.tech.known.monoplanes ?? 0) >= 0.5 || x.gdp() > 300) ? 0.015 : 0), (x) => { x.set('персонаж', fictional(x)); x.set('город', x.pick(['Кейптаун', 'Бомбей', 'Нью-Йорк', 'Рио-де-Жанейро', 'Токио', 'Сингапур', 'Каир'])); x.set('путь', x.between(5000, 9500)); x.set('время', x.between(30, 70)); }, 1460),

  ev('ev.soc.football', 'Матч с соседом', 'общество', {
    doc: 'хроника', source: 'Спортивная хроника', title: 'Сборная {страна:р} и сборная {сосед:р}',
    text: (x) => x.v('итог') === 'ничья' ? 'Сборная {страна:р} сыграла вничью со сборной {сосед:р} — {счёт}. На стадионе было {число:N:тысяча} зрителей.' : 'Сборная {страна:р} {результат} сборной {сосед:р} со счётом {счёт}. На стадионе было {число:N:тысяча} зрителей.',
    options: [
      { id: 'gracious', label: 'Поздравить соседей или сдержанно отметить', hint: 'Отношения с соседом +3', when: (x) => x.v('итог') !== 'ничья', apply: (x) => { x.opinion(x.role('сосед')!.id, 3, true); } },
      { id: 'nationalism', label: 'Сделать из матча повод для национальных чувств', hint: 'Настроения +2 · отношения −5', when: (x) => x.v('итог') !== 'ничья', apply: (x) => { x.stab(2); x.opinion(x.role('сосед')!.id, -5, true); } },
    ],
    ai: (x) => (x.c.regime === 'aut' ? 'nationalism' : 'gracious'),
  }, (x) => (x.neighbors().some((n) => Math.abs(x.opinionOf(n)) < 30) ? 0.02 : 0), (x) => {
    const n = x.neighbors().filter((k) => Math.abs(x.opinionOf(k)) < 30);
    if (!n.length) return false;
    x.run.roles['сосед'] = x.pick(n);
    const a = x.between(0, 4), b = x.between(0, 3);
    x.set('итог', a > b ? 'победа' : a < b ? 'поражение' : 'ничья');
    x.set('результат', a > b ? 'обыграла' : 'уступила');
    x.set('счёт', `${a} : ${b}`);
    x.set('N', x.between(15, 60));
  }, 365),

  ev('ev.soc.emigration_wave', 'Волна эмиграции', 'общество', {
    doc: 'доклад', source: '{издание:делов}', title: 'Страну покидают люди',
    text: 'За месяц за границу выехали {число:N:человек}, среди них {число:спец:специалист}. Пароходные компании продают билеты на месяц вперёд.',
    options: [
      { id: 'restrict', label: 'Ограничить выезд', hint: 'Выезд по разрешениям · интеллигенция −6 · отношения с демократиями −', apply: (x) => { x.setLaw('migration', 'closed', 0.6); x.group('specialists', -6); x.reputation(-2); return 'Выезд разрешён только по особым разрешениям.'; } },
      { id: 'retain', label: 'Удержать работой и жалованьем', hint: '−{деньги:M} · специалисты остаются', apply: (x) => { x.spend(x.num('M') / x.gdp(), 'social'); x.group('specialists', 3); } },
      { id: 'let', label: 'Отпустить', hint: 'Население и кадры уходят · переводы эмигрантов возвращаются', apply: (x) => { x.c.flags.refugees = (x.c.flags.refugees ?? 0) - 0.004; x.cadres(0.01); } },
    ],
    ai: (x) => (x.c.regime === 'aut' ? 'restrict' : 'let'),
  }, (x) => ((x.c.eco.unemployment > 0.15 || repressive(x.c) || x.law('minorities') === 'discrimination') && x.law('migration') !== 'closed' ? 0.04 : 0),
  (x) => { const n = roundPeople(x.c.demo.total * (0.0003 + x.rand() * 0.0004)); x.set('N', n); x.set('спец', roundPeople(n * 0.06)); x.set('M', gdpAmount(x, 0.0006)); }),

  ev('ev.soc.flood_refugees_city', 'Наплыв в города', 'общество', {
    doc: 'доклад', source: 'Доклад городской управы', title: 'Бараки на окраинах {город:р}',
    text: 'В {город:п} за полгода прибавилось {число:N:тысяча} жителей из деревень. Бараки, нет воды, растёт преступность.',
    options: [
      { id: 'housing', label: 'Строить жильё', hint: '−{деньги:M} · рабочие + · беспорядки в городе −', apply: (x) => { x.spend(x.num('M') / x.gdp(), 'infra'); x.group('workers', 4); x.unrest(-0.05, x.provinces().slice(0, 1)); } },
      { id: 'expel', label: 'Высылать обратно', hint: 'Ограничение передвижения · крестьянство −8', apply: (x) => { x.group('rural', -8); x.unrest(0.03); } },
      { id: 'none', label: 'Ничего', hint: 'Риск эпидемии растёт', apply: (x) => { if (x.chance(0.4)) x.start('ev.soc.epidemic_typhus'); } },
    ],
    ai: (x) => (x.c.regime === 'aut' ? 'expel' : 'housing'),
  }, (x) => (x.law('agrarian') === 'collective' || x.c.demo.food < 0.95 || x.approval('rural') < 35 ? 0.03 : 0), (x) => { x.set('город', x.bigCity()); x.set('N', x.between(20, 120)); x.set('M', gdpAmount(x, 0.0008)); }),

  ev('ev.soc.radio_spread', 'Радио в каждом доме', 'общество', {
    doc: 'хроника', title: 'Радиоприёмников больше, чем когда-либо',
    text: 'Число радиоприёмников в стране превысило {число:N:тысяча}. Правительство может обращаться к стране напрямую.',
    options: [
      { id: 'subsidy', label: 'Субсидировать дешёвый приёмник', hint: '−{деньги:M} · радиообращения действуют сильнее', apply: (x) => { x.spend(x.num('M') / x.gdp(), 'education'); x.legit(2); x.setFlag('radio.people', 1); } },
      { id: 'market', label: 'Оставить рынку', hint: 'Без расходов' },
    ],
    ai: (x) => (x.c.regime === 'aut' ? 'subsidy' : 'market'),
  }, (x) => ((x.c.tech.known.radio_broadcast ?? 0) >= 1 && !x.flag('radio.people') ? 0.03 : 0), (x) => { x.set('N', roundPeople(x.c.demo.total / 1000 * (0.05 + x.rand() * 0.1))); x.set('M', gdpAmount(x, 0.0005)); }, 3650),

  // ———————————————— Политика ————————————————
  ev('ev.pol.minister_scandal', 'Скандал с министром', 'политика', {
    doc: 'газета', source: '{издание:оппоз}', title: 'Министр и подрядчики',
    text: '{издание:оппоз} опубликовала письма, из которых следует, что {должность:министр} получал деньги от подрядчиков стройки {проект:р}.',
    options: [
      { id: 'trial', label: 'Отставка и суд', hint: 'Доверие + · чиновничество недовольно', apply: (x) => { x.legit(3); x.group('officials', -5); x.group('specialists', 3); } },
      { id: 'resign', label: 'Отставка без суда', hint: 'Доверие слегка + · вопрос может вернуться', apply: (x) => { x.legit(1); if (x.chance(0.3)) x.later('scandal_back', [120, 300]); } },
      { id: 'defend', label: 'Защитить министра', hint: 'Доверие −8 · правительственный кризис вероятнее', apply: (x) => { x.legit(-8); x.setFlag('scandal', 1); x.group('specialists', -4); } },
    ],
    ai: (x) => (x.law('press') === 'free' ? 'trial' : 'defend'),
  }, (x) => (x.law('press') !== 'state' ? (x.law('corruption') === 'lax' ? 0.03 : 0.012) : 0), (x) => { x.set('проект', x.pick(['железная дорога', 'плотина', 'новая гавань', 'шоссе', 'казармы'])); }),

  ev('ev.pol.party_split', 'Раскол партии', 'политика', {
    doc: 'газета', title: 'Раскол в {партия:п}',
    text: 'Левое крыло {партия:р} ({число:N:депутат}) отказалось голосовать за закон «{закон}». Его лидер заявил, что крыло создаёт отдельную фракцию.',
    options: [
      { id: 'withdraw', label: 'Отозвать закон', hint: 'Партия цела · закон не принят', apply: (x) => { x.legit(-1); } },
      { id: 'pass', label: 'Принять с другими голосами', hint: 'Закон проходит · фракция уходит', apply: (x) => { x.stab(-2); x.setFlag('scandal', 1); } },
      { id: 'expel', label: 'Исключить бунтовщиков', hint: 'Большинство −{число:N:депутат} · правительственный кризис вероятнее', apply: (x) => { x.stab(-4); x.setFlag('scandal', 1); x.setFlag('majority.thin', 1); } },
    ],
  }, (x) => (parliamentary(x.c) ? 0.012 : 0), (x) => { x.set('партия', party(x.c, 'ruling')); x.set('N', x.between(8, 30)); x.set('закон', x.pick(['о бюджете', 'о пошлинах на зерно', 'о социальном страховании', 'о военных расходах'])); }),

  ev('ev.pol.street_clash', 'Уличные столкновения', 'политика', {
    doc: 'хроника', source: 'Хроника · донесение полиции', title: 'Столкновения в {город:п}', public: true,
    text: 'В {город:п} сторонники {левые:р} и {правые:р} столкнулись после митинга. Ранены {число:N:человек}.',
    options: [
      { id: 'ban', label: 'Запретить митинги на месяц', hint: 'Стабильность + · свобода собраний − · обе стороны недовольны', apply: (x) => { x.stab(3); x.group('youth', -4); x.group('workers', -2); } },
      { id: 'arrest', label: 'Арестовать зачинщиков обеих сторон', hint: 'Стабильность + · партии требуют освобождения', apply: (x) => { x.stab(2); x.group('youth', -3); x.setFlag('police.fail', 0); } },
      { id: 'none', label: 'Не вмешиваться', hint: 'Поляризация растёт', apply: (x) => { for (const g of x.c.groups) g.radical = Math.min(1, g.radical + 0.03); x.setFlag('police.fail', 1); } },
    ],
    ai: (x) => (x.c.regime === 'dem' ? 'arrest' : 'ban'),
  }, (x) => (polarization(x.c) > 0.3 || ((x.daysToElection() ?? 999) < 90 && x.law('elections') !== 'none') ? 0.04 : 0), (x) => { x.set('город', x.bigCity()); x.set('левые', 'социалисты'); x.set('правые', 'националисты'); x.set('N', x.between(12, 140)); }, 365),

  ev('ev.pol.police_chief', 'Отставка главы полиции', 'политика', {
    doc: 'доклад', source: 'Доклад: {должность:министр_внутренних_дел} · персонаж вымышленный', title: 'Глава полиции ушёл',
    text: 'Глава полиции {персонаж} подал в отставку после беспорядков в столице. Министр предлагает две кандидатуры.',
    options: [
      { id: 'pro', label: 'Профессионал без партии', hint: 'Полиция работает лучше · партии недовольны', apply: (x) => { x.stab(2); x.legit(1); x.setFlag('police.fail', 0); } },
      { id: 'loyal', label: 'Человек правящей партии', hint: 'Лоялен · полиция ближе к политике', apply: (x) => { x.group('officials', 3); x.legit(-1); x.setFlag('police.fail', 0); } },
    ],
  }, (x) => (x.flag('police.fail') === 1 ? 0.15 : 0), (x) => { x.set('персонаж', fictional(x)); }),

  ev('ev.pol.monarchist_rally', 'Монархический съезд', 'политика', {
    doc: 'газета', source: 'Правая газета', title: 'Монархисты собрались в {город:п}',
    text: 'В {город:п} прошёл съезд сторонников восстановления монархии; присутствовали {число:N:тысяча} человек и несколько генералов в отставке.',
    options: [
      { id: 'ban', label: 'Запретить движение', hint: 'Монархисты в подполье · офицерство −5', apply: (x) => { x.group('security', -5); x.group('clergy', -2); } },
      { id: 'ignore', label: 'Не замечать', hint: 'Движение растёт', apply: (x) => { x.setFlag('monarchists', Number(x.flag('monarchists') ?? 0) + 1); } },
      { id: 'talk', label: 'Вступить в переговоры', hint: 'Консерваторы + · левые −6', apply: (x) => { x.group('clergy', 4); x.group('business', 2); x.group('workers', -6); } },
    ],
  }, (x) => (['pres', 'parl'].includes(x.law('constitution') ?? '') && x.c.legitimacy < 55 ? 0.015 : 0), (x) => { x.set('город', x.bigCity()); x.set('N', x.between(3, 25)); }),

  ev('ev.pol.amnesty_demand', 'Требование амнистии', 'политика', {
    doc: 'прошение', source: 'Комитет родственников заключённых', title: 'Петиция об амнистии',
    text: 'Комитет родственников политических заключённых передал правительству петицию с {число:N:тысяча} подписей. В тюрьмах — {число:M:человек} осуждённых по политическим статьям.',
    options: [
      { id: 'amnesty', label: 'Объявить амнистию', hint: 'Интеллигенция и рабочие + · офицерство −', apply: (x) => { x.setLaw('amnesty_policy', 'none', 0.8); x.group('specialists', 6); x.group('workers', 4); x.group('security', -5); } },
      { id: 'partial', label: 'Частичная амнистия', hint: 'Умеренный эффект', apply: (x) => { x.group('specialists', 3); x.group('security', -2); } },
      { id: 'refuse', label: 'Отказать', hint: 'Протесты · −доверие за границей', apply: (x) => { x.reputation(-2); x.unrest(0.02); } },
    ],
    ai: (x) => (x.c.regime === 'dem' ? 'amnesty' : 'refuse'),
  }, (x) => (x.law('amnesty_policy') && x.law('amnesty_policy') !== 'none' && x.law('press') !== 'state' ? 0.02 : 0), (x) => { x.set('N', x.between(20, 300)); x.set('M', roundPeople(x.c.demo.total * 0.00005)); }),

  // ———————————————— Внешняя политика ————————————————
  ev('ev.for.border_incident', 'Инцидент на границе', 'внешняя', {
    doc: 'телеграмма', source: 'Телеграмма пограничной стражи', title: 'Перестрелка у {город:р}', urgent: true, public: true,
    text: 'Пограничный пост у {город:р} обстрелян с сопредельной стороны; есть раненые. {сосед} утверждает, что первыми стреляли наши пограничники.',
    options: [
      { id: 'commission', label: 'Совместная комиссия', hint: 'Напряжение спадает · уступчивость видна', apply: (x) => { x.opinion(x.role('сосед')!.id, 6, true); x.group('security', -2); } },
      { id: 'note', label: 'Нота протеста', hint: 'Отношения −5 · без последствий', apply: (x) => { x.opinion(x.role('сосед')!.id, -5, true); } },
      { id: 'reinforce', label: 'Усилить границу', hint: 'Расходы · сосед отвечает тем же', apply: (x) => { x.spend(0.0005, 'recruit'); x.opinion(x.role('сосед')!.id, -8, true); x.group('security', 3); } },
    ],
    ai: (x) => (x.c.ai.aggression > 0.4 ? 'reinforce' : 'note'),
  }, (x) => (x.neighbors().some((n) => x.opinionOf(n) < -20) ? 0.025 : 0), (x) => {
    const n = x.neighbors().filter((k) => x.opinionOf(k) < -20);
    if (!n.length) return false;
    const other = x.pick(n);
    x.run.roles['сосед'] = other;
    const b = x.borderWith(other);
    x.set('город', b.length ? x.provName(x.pick(b)) : x.bigCity());
  }, 540),

  ev('ev.for.diplomat_expelled', 'Высылка дипломата', 'внешняя', {
    doc: 'донесение', source: 'Донесение контрразведки · факт', title: 'Дипломат {гость:р} уличён',
    text: 'Контрразведка установила, что второй секретарь посольства {гость:р} передавал сведения о {предмет}.',
    options: [
      { id: 'open', label: 'Выслать открыто', hint: 'Отношения −10 · ответная высылка', apply: (x) => { x.opinion(x.role('гость')!.id, -10, true); } },
      { id: 'quiet', label: 'Выслать тихо', hint: 'Отношения −3', apply: (x) => { x.opinion(x.role('гость')!.id, -3, true); } },
      { id: 'watch', label: 'Оставить и следить', hint: 'Можно подбрасывать ложные сведения · риск утечки', apply: (x) => { x.setFlag('counterintel', 1); } },
    ],
  }, (x) => (Object.values(x.s.countries).some((k) => k.eco.gdp > 100 && k.exists && !k.faction && k.id !== x.c.id && x.opinionOf(k.id) < -10) ? 0.012 : 0), (x) => {
    const n = Object.values(x.s.countries).filter((k) => k.exists && !k.faction && k.id !== x.c.id && x.opinionOf(k.id) < -10 && k.eco.gdp > 100);
    if (!n.length) return false;
    x.run.roles['гость'] = x.pick(n).id;
    x.set('предмет', x.pick(['перевооружении флота', 'новых укреплениях', 'железнодорожных перевозках', 'заказах военных заводов']));
  }),

  ev('ev.for.minister_visit', 'Визит министра', 'внешняя', {
    doc: 'хроника', title: 'Министр иностранных дел {гость:р} едет в {столица:в}', public: true,
    text: 'Министр иностранных дел {гость:р} прибудет в {столица:в} через две недели. Повестка: {тема}.',
    options: [
      { id: 'high', label: 'Принять на высшем уровне', hint: 'Отношения +8 · соперники гостя насторожатся', apply: (x) => { const g = x.role('гость')!.id; x.opinion(g, 8, true); for (const r of x.s.countries[g].ai.rivals) if (x.s.countries[r]) x.s.countries[r] && x.opinion(r, -2); } },
      { id: 'protocol', label: 'Принять по протоколу', hint: 'Отношения +3', apply: (x) => { x.opinion(x.role('гость')!.id, 3, true); } },
    ],
  }, (x) => (Object.values(x.s.countries).some((k) => k.eco.gdp > 150 && k.exists && !k.faction && k.id !== x.c.id && x.opinionOf(k.id) > 20) ? 0.025 : 0), (x) => {
    // Визит министра заметной державы (выпуск больше 150 млрд $ в ценах 2020-х)
    const n = Object.values(x.s.countries).filter((k) => k.eco.gdp > 150 && k.exists && !k.faction && k.id !== x.c.id && x.opinionOf(k.id) > 20);
    if (!n.length) return false;
    x.run.roles['гость'] = x.pick(n).id;
    x.set('тема', x.pick(['торговое соглашение', 'положение в Европе', 'долги и кредиты', 'коллективная безопасность']));
  }, 365),

  ev('ev.for.refugee_ship', 'Судно с беженцами', 'внешняя', {
    doc: 'телеграмма', source: 'Телеграмма из порта', title: 'Беженцы на рейде {порт:р}',
    text: 'В {порт} пришло судно с {число:N:человек} беженцев из {откуда:р}. У многих нет виз; капитан просит разрешения на высадку.',
    options: [
      { id: 'all', label: 'Принять всех', hint: 'Специалисты + · отношения с {откуда:т} − · расходы', apply: (x) => { x.spend(0.0001, 'social'); x.c.flags.refugees = (x.c.flags.refugees ?? 0) + 0.0005; x.cadres(-0.004); x.opinion(x.role('откуда')!.id, -4); x.reputation(2); } },
      { id: 'visas', label: 'Принять по визам', hint: 'Часть остаётся на борту · пресса критикует', apply: (x) => { x.reputation(-1); } },
      { id: 'refuse', label: 'Отказать', hint: 'Судно уходит · осуждение в иностранной прессе', apply: (x) => { x.reputation(-3); } },
    ],
    ai: (x) => (x.c.regime === 'dem' ? 'visas' : 'refuse'),
  }, (x) => (mainPort(x) ? 0.02 : 0), (x) => { const src = refugeeSource(x); const p = mainPort(x); if (!src || !p) return false; x.run.roles['откуда'] = src; x.set('порт', p); x.set('N', x.between(80, 900)); }),

  ev('ev.for.naval_note', 'Нота о флоте', 'внешняя', {
    doc: 'донесение', source: 'Донесение морского атташе · оценка', title: 'Закладка кораблей у {держава:р}',
    text: 'Морской атташе в {столица:держава:п} сообщает о закладке {число:N:корабль} крупного водоизмещения.',
    options: [
      { id: 'ask', label: 'Запросить разъяснений', hint: 'Ничего не стоит · ответ через месяц' },
      { id: 'build', label: 'Заложить ответные корабли', hint: 'Бюджет обороны + · морская гонка ускоряется', apply: (x) => { x.budget('military', x.c.eco.budget.military * 0.05); x.setFlag('naval.race', 1); } },
      { id: 'none', label: 'Ничего', hint: 'Баланс на море меняется' },
    ],
    ai: (x) => (x.c.mil.navy > 30 ? 'build' : 'ask'),
  }, (x) => (x.c.mil.navy > 5 ? 0.012 : 0), (x) => {
    const n = Object.values(x.s.countries).filter((k) => k.exists && k.id !== x.c.id && k.mil.navy > Math.max(10, x.c.mil.navy * 0.3) && x.c.ai.rivals.includes(k.id));
    if (!n.length) return false;
    x.run.roles['держава'] = x.pick(n).id; x.set('N', x.between(2, 5));
  }),

  // ———————————————— Армия и флот ————————————————
  ev('ev.mil.maneuver_crash', 'Авария на манёврах', 'армия', {
    doc: 'доклад', source: 'Доклад: {должность:военный_министр}', title: 'Авария на манёврах у {город:р}',
    text: 'На манёврах у {город:р} опрокинулся танк и столкнулись два грузовика с солдатами: погибли {число:N:человек}. Комиссия называет причиной {причина}.',
    options: [
      { id: 'inquiry', label: 'Расследование и наказание', hint: 'Офицерство −3 · подготовка +', apply: (x) => { x.group('security', -3); } },
      { id: 'training', label: 'Деньги на подготовку водителей', hint: '−{деньги:M} · аварий меньше', apply: (x) => { x.spend(x.num('M') / x.gdp(), 'recruit'); } },
      { id: 'hide', label: 'Замять', hint: 'Ничего сейчас · раскрытие позже', apply: (x) => { if (x.chance(0.4)) x.later('crash_revealed', [60, 200]); } },
    ],
  }, (x) => (Object.values(x.s.armies).some((a) => a.owner === x.c.id) && x.gdp() > 50 ? 0.012 : 0), (x) => { x.set('город', x.bigCity()); x.set('N', x.between(3, 19)); x.set('причина', x.pick(['неопытность водителей', 'износ машин', 'спешку командования'])); x.set('M', gdpAmount(x, 0.0002)); }),

  ev('ev.mil.new_prototype', 'Новый образец', 'армия', {
    doc: 'доклад', source: 'Доклад конструкторского бюро', title: 'Испытан опытный образец',
    text: 'Испытан опытный образец по программе «{образец}». Он превосходит принятый на вооружение по {параметр}, но дороже на {процент:дороже} и требует новых станков.',
    options: [
      { id: 'adopt', label: 'Принять на вооружение', hint: 'Переоснащение заводов · временный спад выпуска', apply: (x) => { x.growth(-0.002); const p = x.c.tech.programs.find((q) => q.tech === x.v('tech') && q.status === 'active'); if (p) p.progress = Math.min(0.99, p.progress + 0.08); } },
      { id: 'refine', label: 'Доработать', hint: 'Задержка 6 мес. · надёжнее' },
      { id: 'drop', label: 'Отказаться', hint: 'Деньги сэкономлены · отставание', apply: (x) => { const p = x.c.tech.programs.find((q) => q.tech === x.v('tech') && q.status === 'active'); if (p) p.progress = Math.max(0, p.progress - 0.05); } },
    ],
  }, (x) => (x.c.tech.programs.some((p) => p.status === 'active' && TECH[p.tech]?.field === 'military' && p.progress > 0.3) ? 0.04 : 0), (x) => {
    const p = x.pick(x.c.tech.programs.filter((q) => q.status === 'active' && TECH[q.tech]?.field === 'military' && q.progress > 0.3));
    if (!p) return false;
    x.set('tech', p.tech); x.set('образец', TECH[p.tech]?.name ?? p.tech); x.set('параметр', x.pick(['скорости', 'дальности', 'бронированию', 'огневой мощи'])); x.set('дороже', 0.15 + x.rand() * 0.3);
  }, 365),

  ev('ev.mil.officer_shortage', 'Нехватка офицеров', 'армия', {
    doc: 'доклад', source: 'Доклад: {должность:начальник_генштаба}', title: 'В полках не хватает офицеров',
    text: 'На {число:N:дивизия} приходится {процент:офицеры} штатных офицеров. Командирами взводов ставят сержантов.',
    options: [
      { id: 'courses', label: 'Ускоренные курсы', hint: 'Офицеры через 6 мес. · качество ниже', apply: (x) => { x.armyShock(0.98, 0.97); } },
      { id: 'reserve', label: 'Вернуть уволенных из запаса', hint: 'Быстро · интеллигенция и офицерство +', apply: (x) => { x.group('security', 4); x.group('specialists', 2); x.cadres(-0.01); } },
      { id: 'slow', label: 'Замедлить рост армии', hint: 'Сроки перевооружения сдвигаются', apply: (x) => { x.mobilize(-0.05); } },
    ],
  }, (x) => (x.flag('purge.army') === 1 ? 0.12 : x.c.mil.mobilization > 0.3 ? 0.05 : 0), (x) => { x.set('N', x.between(10, 60)); x.set('офицеры', 0.55 + x.rand() * 0.25); }, 540),

  ev('ev.mil.ship_mutiny', 'Волнения на корабле', 'армия', {
    doc: 'телеграмма', source: 'Телеграмма командующего флотом', title: 'Команда крейсера «{корабль}» отказалась выходить в море', urgent: true,
    text: 'Команда крейсера «{корабль}» отказалась выходить в море, требуя выплаты жалованья и смены старшего офицера.',
    options: [
      { id: 'pay', label: 'Выплатить и сменить офицера', hint: 'Флот +, дисциплина −', apply: (x) => { x.spend(0.0001, 'military'); x.group('workers', 2); } },
      { id: 'arrest', label: 'Арестовать зачинщиков', hint: 'Дисциплина + · рабочие и левые −', apply: (x) => { x.group('workers', -5); x.group('security', 2); } },
      { id: 'admiral', label: 'Переговоры через адмирала', hint: 'Медленно · исход зависит от адмирала', apply: (x) => { if (x.chance(0.5)) x.group('security', -2); } },
    ],
  }, (x) => (x.c.mil.navy > 2 && (x.approval('workers') < 35 || x.c.eco.arrears > 0) ? 0.025 : 0), (x) => { x.set('корабль', x.pick(['Республика', 'Свобода', 'Слава', 'Отечество', 'Победа', 'Звезда'])); }),

  // ———————————————— Местность ————————————————
  ev('ev.ter.flood', 'Разлив реки', 'местность', {
    doc: 'доклад', source: 'Доклад губернатора', title: 'Половодье в {регион:п}', urgent: true,
    text: 'Вода в реках {регион:р} поднялась на {число:подъём} м выше нормы. Под угрозой — {число:N:деревня} и железнодорожный мост у {город:р}.',
    options: [
      { id: 'evacuate', label: 'Эвакуировать деревни', hint: 'Жертв нет · потери урожая', apply: (x) => { x.group('rural', -2); x.c.demo.food = Math.max(0.5, x.c.demo.food - 0.02); } },
      { id: 'bridge', label: 'Укреплять мост', hint: 'Дорога цела · деревни могут быть затоплены', apply: (x) => { if (x.chance(0.5)) { x.group('rural', -6); return 'Часть деревень затоплена; мост устоял.'; } } },
      { id: 'help', label: 'Попросить помощи соседей', hint: 'Помощь через неделю · отношения +', apply: (x) => { for (const n of x.neighbors().slice(0, 2)) x.opinion(n, 3, true); } },
    ],
    ai: () => 'evacuate',
  }, (x) => (x.season() === 'весна' ? 0.012 : 0), (x) => { const p = x.pick(x.provinces().slice(0, 12)); x.set('регион', x.provName(p)); x.set('город', x.provName(p)); x.set('подъём', x.between(2, 6)); x.set('N', x.between(6, 40)); }, 365),

  ev('ev.ter.earthquake', 'Землетрясение', 'местность', {
    doc: 'телеграмма', source: 'Телеграмма губернатора', title: 'Землетрясение в {регион:п}', urgent: true, public: true,
    text: 'В {регион:п} произошло сильное землетрясение. Разрушены {число:N:дом}; связь с {город:т} прервана.',
    options: [
      { id: 'army', label: 'Бросить армию на спасение', hint: 'Жертв меньше · подготовка армии прервана на месяц', apply: (x) => { x.armyShock(1, 0.9); x.stab(2); x.spend(0.0005, 'relief'); } },
      { id: 'foreign', label: 'Принять иностранную помощь', hint: 'Быстрее · отношения + · престиж −', apply: (x) => { for (const n of x.neighbors().slice(0, 3)) x.opinion(n, 4, true); x.group('security', -2); } },
      { id: 'own', label: 'Обойтись своими силами', hint: 'Медленнее · жертв больше', apply: (x) => { x.spend(0.0003, 'relief'); x.stab(-2); x.unrest(0.04, x.provinces().slice(0, 3)); } },
    ],
  }, (x) => (['JPN', 'ITA', 'TUR', 'IRN', 'CHL', 'GRC', 'PER', 'ECU', 'MEX', 'AFG', 'NPL', 'GTM', 'SLV', 'NIC', 'ALB', 'YUG', 'ROU', 'CHN', 'SCH', 'YUN'].includes(x.c.id) ? 0.006 : 0),
  (x) => { const p = x.pick(x.provinces().slice(0, 10)); x.set('регион', x.provName(p)); x.set('город', x.provName(p)); x.set('N', roundPeople(x.between(200, 8000))); }, 1460),

  ev('ev.ter.drought', 'Засуха', 'местность', {
    doc: 'доклад', source: 'Доклад: {должность:министр_земледелия}', title: 'Засуха в {регион:п}',
    text: 'Третий месяц без дождей в {регион:п}. Урожай ожидается на {процент:недород} ниже среднего. Скот гонят к рекам.',
    options: [
      { id: 'seed', label: 'Раздать семенное зерно и корм', hint: '−{деньги:M} · крестьянство +', apply: (x) => { x.spend(x.num('M') / x.gdp(), 'relief'); x.group('rural', 5); x.c.flags.drought = 3; } },
      { id: 'import', label: 'Закупить зерно за границей', hint: 'Валюта − · цены стабильны', apply: (x) => { x.spend(x.num('M') * 1.5 / x.gdp(), 'relief'); x.c.flags.drought = 2; } },
      { id: 'none', label: 'Ничего', hint: 'Риск голода растёт · крестьянство −', apply: (x) => { x.c.flags.drought = 8; x.group('rural', -6); x.c.demo.food = Math.max(0.5, x.c.demo.food - 0.08); } },
    ],
    ai: (x) => (x.c.eco.treasury > x.num('M') * 2 ? 'seed' : 'none'),
  }, (x) => (x.season() === 'лето' && DRY.has(regionOf(x)) ? 0.03 : 0),
  (x) => { x.set('регион', x.provName(x.pick(x.provinces().slice(0, 10)))); x.set('недород', 0.15 + x.rand() * 0.3); x.set('M', gdpAmount(x, 0.0015)); }, 540),

  // ———————————————— Добавлено в alpha.4: события для держав с редкими сюжетами ————————————————
  ev('ev.soc.land_seizure', 'Захват помещичьих земель', 'общество', {
    doc: 'донесение', source: 'Донесение гражданской гвардии', title: 'Батраки заняли поместья в {регион:п}',
    text: 'В {регион:п} батраки и безземельные крестьяне заняли {число:N:поместье} и начали пахать «ничью» землю. Помещики требуют войск; профсоюз батраков — закона о разделе.',
    options: [
      { id: 'legalize', label: 'Узаконить занятые земли', hint: 'Аграрная реформа · крестьянство + · крупные собственники и духовенство −', apply: (x) => { x.setLaw('agrarian', 'reform', 0.2); x.group('rural', 8); x.group('business', -6); x.group('clergy', -4); return 'Занятые земли переданы крестьянам до решения палаты.'; } },
      { id: 'evict', label: 'Выселить захватчиков', hint: 'Порядок · крестьянство −10 · риск столкновений', apply: (x) => { x.group('rural', -10); x.group('business', 3); x.unrest(0.02); if (x.chance(0.4)) { x.stab(-2); return 'При выселении есть убитые; деревни бастуют.'; } return 'Поместья очищены жандармерией.'; } },
      { id: 'commission', label: 'Земельная комиссия', hint: 'Решение через полгода · обе стороны ждут', apply: (x) => { x.spend(0.0002, 'admin'); return 'Создана земельная комиссия.'; } },
    ],
    ai: (x) => (x.flag('left.won') === 1 ? 'legalize' : x.c.regime === 'aut' ? 'evict' : 'commission'),
  }, (x) => (x.law('agrarian') === 'estates' && x.approval('rural') < 52 && x.law('unions') === 'free' ? 0.02 + (x.flag('left.won') === 1 ? 0.04 : 0) : 0),
  (x) => { x.set('регион', x.provName(x.pick(x.provinces().slice(0, 12)))); x.set('N', x.between(12, 80)); }),

  ev('ev.eco.plan_shortfall', 'План не выполнен', 'экономика', {
    doc: 'сводка', source: 'Сводка Госплана', title: 'План по {отрасль:д} не выполнен',
    text: 'За полугодие план по {отрасль:д} выполнен на {процент:выполнено}. Наркомат объясняет нехваткой станков и транспорта; местные органы — «саботажем» руководителей.',
    options: [
      { id: 'correct', label: 'Исправить план: снизить задания', hint: 'Рост меньше · заводы работают ровнее', apply: (x) => { x.growth(-0.002); x.group('specialists', 3); return 'Задания на следующий год снижены.'; } },
      { id: 'invest', label: 'Дать отрасли станки и вагоны', hint: 'Расходы · выпуск растёт', apply: (x) => { x.spend(0.0015, 'infra'); x.growth(0.003); return 'Отрасль получила дополнительные фонды.'; } },
      { id: 'punish', label: 'Наказать руководителей', hint: 'Аресты директоров и инженеров · страх · потеря кадров', apply: (x) => { x.cadres(0.006); x.group('specialists', -6); x.setFlag('conspiracy', 1); return 'Директоров сняли с должностей; дела переданы политической полиции.'; } },
    ],
    ai: (x) => (x.law('police') === 'mass' || x.law('police') === 'repressive' ? 'punish' : 'correct'),
  }, (x) => (x.law('property') === 'state' ? 0.04 : 0),
  (x) => { x.set('отрасль', x.pick(['чёрная металлургия', 'добыча угля', 'железнодорожный транспорт', 'тракторостроение'])); x.set('выполнено', 0.72 + x.rand() * 0.2); }, 365),

  ev('ev.ter.dust_storm', 'Пыльные бури', 'местность', {
    doc: 'газета', source: '{издание:правит}', title: 'Пыльные бури над равнинами {регион:р}',
    text: 'Ветер поднимает распаханную землю: в {регион:п} днём зажигают фонари, посевы засыпаны, фермеры с семьями уезжают на запад. Агрономы говорят, что без лесополос и новой вспашки бури будут повторяться.',
    options: [
      { id: 'soil', label: 'Служба охраны почв и лесополосы', hint: 'Расходы на годы · урожаи восстанавливаются', apply: (x) => { x.spend(0.0012, 'infra'); x.group('rural', 5); x.c.flags.drought = 2; return 'Создана служба охраны почв.'; } },
      { id: 'relief', label: 'Пособия уехавшим фермерам', hint: 'Расходы · переселенцы в городах', apply: (x) => { x.spend(0.0008, 'social'); x.group('rural', 3); x.unemployment(0.002); } },
      { id: 'none', label: 'Ничего', hint: 'Фермеры разоряются · крестьянство −', apply: (x) => { x.group('rural', -6); x.c.flags.drought = 6; } },
    ],
    ai: (x) => (x.c.regime === 'dem' ? 'soil' : 'none'),
  }, (x) => (x.season() !== 'зима' && regionOf(x) === 'nam' && x.c.demo.total > 5e7 ? 0.03 : 0),
  (x) => { x.set('регион', x.provName(x.pick(x.provinces().slice(4, 20)))); }, 540),

  ev('ev.soc.polar_flight', 'Перелёт через полюс', 'общество', {
    doc: 'радио', source: '{издание:радио}', title: 'Экипаж {лётчик:р} идёт на рекорд',
    text: 'Экипаж лётчика {лётчик} (персонаж вымышленный) готов к беспосадочному перелёту через Северный полюс. Авиаконструкторы просят денег на подготовку; военные — чтобы машина и штурманы потом работали на авиацию.',
    options: [
      { id: 'fund', label: 'Финансировать перелёт', hint: 'Расходы · престиж · опыт дальней навигации', apply: (x) => { x.spend(0.0002, 'research'); if (x.chance(0.75)) { x.legit(3); x.reputation(2); return 'Перелёт удался: экипаж встречают как героев.'; } x.legit(-1); return 'Самолёт пропал над льдами; поиски ведутся.'; } },
      { id: 'military', label: 'Отдать машину авиации', hint: 'Без шума · армия довольна', apply: (x) => { x.group('security', 3); } },
      { id: 'refuse', label: 'Отказать', hint: 'Экономия' },
    ],
    ai: () => 'fund',
  }, (x) => (['SOV', 'USA', 'CAN', 'NOR'].includes(x.c.id) || x.c.eco.gdp > 300 ? 0.012 : 0),
  (x) => { x.set('лётчик', fictional(x)); }, 1095),

  ev('ev.eco.bread_prices', 'Хлеб дорожает', 'экономика', {
    doc: 'газета', source: '{издание:оппоз}', title: 'Хлеб подорожал на {процент:рост}',
    text: 'За три месяца хлеб в булочных {столица:р} подорожал на {процент:рост}. Хозяйки стоят в очередях с утра; профсоюзы требуют твёрдых цен, пекари — снижения налога на муку.',
    options: [
      { id: 'cap', label: 'Твёрдые цены на хлеб', hint: 'Горожане + · пекари и крестьяне − · очереди вероятны', apply: (x) => { x.group('workers', 5); x.group('rural', -5); x.inflation(-0.004); } },
      { id: 'subsidy', label: 'Дотация пекарям', hint: 'Расходы · цены стабильны', apply: (x) => { x.spend(0.0008, 'social'); x.group('workers', 3); } },
      { id: 'market', label: 'Пусть решает рынок', hint: 'Горожане −', apply: (x) => { x.group('workers', -5); x.group('pensioners', -4); } },
    ],
    ai: (x) => (x.c.regime === 'dem' ? 'subsidy' : 'cap'),
  }, (x) => (x.c.eco.inflation > 0.04 ? 0.04 : 0),
  (x) => { x.set('рост', Math.max(0.06, x.c.eco.inflation * 0.6 + x.rand() * 0.08)); }, 540),

  ev('ev.pol.exile_return', 'Эмигрант просит вернуться', 'политика', {
    doc: 'прошение', source: 'Прошение на имя {лицо:глава_правительства}', title: 'Известный эмигрант просит разрешения вернуться',
    text: 'Писатель-эмигрант {имя} (персонаж вымышленный), уехавший после прошлых преследований, просит разрешения вернуться на родину. Эмигрантская печать следит за ответом: от него зависит, поверят ли другие обещаниям властей.',
    options: [
      { id: 'allow', label: 'Разрешить и гарантировать безопасность', hint: 'Репутация + · силовики недовольны · эмигранты возвращаются', apply: (x) => { x.reputation(2); x.group('security', -3); x.group('specialists', 3); } },
      { id: 'trap', label: 'Разрешить и арестовать по прибытии', hint: 'Преследование: эмиграция не вернётся · −репутация', apply: (x) => { x.reputation(-4); x.group('specialists', -4); x.c.flags.refugees = (x.c.flags.refugees ?? 0) - 0.0002; } },
      { id: 'refuse', label: 'Отказать', hint: 'Ничего не меняется' },
    ],
    ai: (x) => (repressive(x.c) ? 'refuse' : 'allow'),
  }, (x) => (x.law('amnesty_policy') !== 'none' || repressive(x.c) ? 0.015 : 0),
  (x) => { x.set('имя', fictional(x)); }, 1095),
];


/** Отложенные последствия событий. */
const LATER: Record<string, Record<string, (x: StoryCtx) => void>> = {
  'ev.eco.bank_run': { guarantee_cost: (x) => { if (x.chance(0.5)) { x.spend(0.001, 'relief'); x.news('Гарантия вкладов обошлась казне', 'Два банка закрылись, и казначейство выплатило вкладчикам гарантированные суммы.'); } } },
  'ev.eco.oilfield': {
    oil_state: (x) => { x.growth(0.003); x.c.eco.potential += 0.0008; x.news('Первая нефть государственного треста', 'Скважины дали нефть; доход пойдёт в казну.'); },
    oil_concession: (x) => { x.growth(0.002); x.earn(0.0005); x.news('Концессия дала нефть', 'Иностранная компания начала добычу и выплатила казне первые отчисления.'); },
  },
  'ev.eco.gold_flight': { parity_doubt: (x) => { x.c.eco.reserves = Math.max(0, x.c.eco.reserves * 0.85); x.group('business', -4); x.growth(-0.003); x.news('Паритету не поверили', 'Отток золота продолжился: банки скупают валюту, вкладчики требуют обмена.'); } },
  'ev.soc.epidemic_typhus': { typhus_revealed: (x) => { x.legit(-5); x.stab(-3); x.news('Сокрытие эпидемии раскрыто', 'Пресса узнала о вспышке тифа, которую власти скрывали; смертность оказалась выше официальных сведений.'); } },
  'ev.pol.minister_scandal': { scandal_back: (x) => { x.legit(-3); x.setFlag('scandal', 1); x.news('Дело министра вернулось', 'Следствие нашло новые документы по делу бывшего министра; оппозиция требует ответа.'); } },
  'ev.mil.maneuver_crash': { crash_revealed: (x) => { x.legit(-3); x.group('security', -2); x.news('Правда об аварии на манёврах', 'Газеты узнали о гибели солдат на манёврах, которую командование пыталось скрыть.'); } },
};
for (const e of EVENTS_1936) if (LATER[e.id]) e.later = LATER[e.id];
