/**
 * Сюжетные цепочки, расписанные в `docs/eras/1936/narrative/chains/` (01, 05, 06, 14, 19).
 * Тексты — по документам; где в ядре нет нужной механики (партийные коалиции, министры по именам),
 * используются её приближения через группы общества, парламент и законы.
 */
import type { StoryDef, StoryCtx } from '../../types';
import { parliamentary, deficitShare, repressive, fictional, newPremier, roundPeople } from './lib';
import { makePeace } from '../../../../core/systems/war';

const N = 'narrative/chains/';

// ———————————————— 1. Правительственный кризис ————————————————
const PARTNER: Record<string, string> = {
  FRA: 'Радикальная партия', GBR: 'Национал-либералы', ESP: 'Радикальная партия', BEL: 'Либеральная партия', NLD: 'Католическая партия',
  CSK: 'Национальные социалисты', SWE: 'Крестьянский союз', DNK: 'Радикальная левая', NOR: 'Крестьянская партия', FIN: 'Аграрный союз',
};
function confidence(x: StoryCtx): number {
  const c = x.c;
  let w = 0, a = 0;
  for (const g of c.groups) { w += g.influence; a += g.influence * g.approval; }
  const appr = w > 0 ? a / w : 50;
  return Math.min(0.75, Math.max(0.25, 0.5 + (appr - 50) / 120 + (c.stability - 55) / 250 + x.num('сдвиг')));
}
function voteNumbers(x: StoryCtx) {
  const total = x.c.legislature?.total ?? 300;
  const share = confidence(x);
  const waver = Math.round(total * (0.04 + x.rand() * 0.06));
  const yes = Math.round((total - waver) * share);
  x.set('за', yes); x.set('против', total - waver - yes); x.set('колеблются', waver);
}

export const GOVERNMENT_CRISIS: StoryDef = {
  id: 'ch.government_crisis', title: 'Правительственный кризис', kind: 'chain', rubric: 'политика', doc: `${N}01-government-crisis.md`, cooldown: 365,
  chance: (x) => {
    // Правительство зависит от палаты только в парламентской системе (в президентской министров назначает президент)
    if (!parliamentary(x.c) || !['parl', 'constmon'].includes(x.law('constitution') ?? '')) return 0;
    let p = 0;
    if (x.c.stability < 55) p += 0.03;
    if (deficitShare(x.c) > 0.05) p += 0.02;
    if (x.c.groups.some((g) => g.influence > 0.1 && g.approval < 35)) p += 0.02;
    if (x.flag('scandal') === 1 || x.flag('majority.thin') === 1) p += 0.08;
    if (x.flag('cabinet.minority') === 1) p += 0.25;
    return p;
  },
  setup: (x) => {
    x.set('меньшинство', x.flag('cabinet.minority') === 1 ? 1 : 0);
    x.setFlag('cabinet.minority', 0);
    x.set('партнёр', PARTNER[x.c.id] ?? 'Партия центра');
    x.set('министр', fictional(x));
    x.set('повод', x.pick(['несогласие с бюджетом', 'несогласие с внешней политикой кабинета', 'требования наших избирателей остались без ответа']));
    x.set('N', x.between(18, 60));
    x.set('сдвиг', 0);
    x.setFlag('scandal', 0); x.setFlag('majority.thin', 0);
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:правит} · министр — персонаж вымышленный', title: 'Министр подал в отставку',
      text: '{министр} направил главе правительства письмо об отставке. Причина, по словам его партии, — «{повод}». Фракция «{партнёр}» в палате ({число:N:депутат}) соберётся завтра, чтобы решить, остаётся ли она в правительстве.',
      options: [
        { id: 'persuade', label: 'Уговорить остаться', hint: 'Нужна уступка партнёру · кабинет сохраняется', next: 's2a' },
        { id: 'accept', label: 'Принять отставку, назначить своего', hint: 'Партнёр может уйти из коалиции · −5 одобрение его сторонников', apply: (x) => { x.group('specialists', -5); }, next: 's2b' },
        { id: 'confidence', label: 'Поставить вопрос о доверии', hint: 'Голосование через 1–2 недели · исход непредсказуем', next: 's3' },
      ],
      ai: (x) => (x.c.ai.caution > 0.6 ? 'persuade' : x.c.ai.aggression > 0.3 ? 'confidence' : 'accept'),
    },
    s2a: {
      doc: 'прошение', source: 'Фракция «{партнёр}»', title: 'Цена уступки', delay: [7, 7],
      text: 'Фракция «{партнёр}» готова оставаться в правительстве, если кабинет {требование}. Фракция просит ответа до конца недели.',
      onEnter: (x) => { x.set('требование', x.pick(['откажется от повышения налога на землю', 'внесёт закон о сорокачасовой неделе', 'увеличит пособия безработным', 'отдаст партии министерство торговли'])); },
      options: [
        { id: 'yes', label: 'Принять требование', hint: 'Мера ставится в журнал · кабинет устоял', outcome: 'kept', apply: (x) => { x.budget('social', 0.002); x.group('workers', 3); x.setFlag('crisis.concession', 1); x.later('reminder', [60, 120]); return 'Кабинет принял требование партнёра; коалиция сохранена.'; } },
        { id: 'haggle', label: 'Торговаться', hint: 'Задержка ещё неделя · шанс смягчить требование', next: (x) => (x.approval('specialists') >= 40 ? null : 's3'), outcome: 'kept', apply: (x) => (x.approval('specialists') >= 40 ? 'Партнёр смягчил требование; коалиция сохранена.' : 'Переговоры сорвались: партнёр выходит из коалиции.') },
        { id: 'no', label: 'Отказать', hint: 'Партнёр выходит · голосование о доверии', next: 's3' },
      ],
    },
    s2b: {
      doc: 'хроника', title: 'Новый министр назначен', delay: [7, 7],
      text: 'Новым министром назначен ставленник главы правительства. Фракция «{партнёр}» заявила, что «не несёт ответственности за политику кабинета».',
      next: (x) => (x.approval('specialists') < 40 || x.c.stability < 50 ? 's3' : null), outcome: 'kept',
    },
    s3: {
      doc: 'газета', source: '{издание:делов}', title: 'Палата голосует о доверии кабинету', delay: [7, 14],
      text: 'Голосование назначено на ближайшее заседание. По подсчётам {издание:делов}, за правительство готовы голосовать {число:за:депутат}, против — {число:против}, колеблются {число:колеблются}.',
      onEnter: (x) => voteNumbers(x),
      options: [
        { id: 'appeal', label: 'Обратиться к колеблющимся', hint: 'Нужна мера в их пользу · больше шансов устоять', apply: (x) => { x.spend(0.0004, 'social'); x.set('сдвиг', 0.06); }, next: 'vote' },
        { id: 'threat', label: 'Пригрозить роспуском палаты', hint: 'Колеблющиеся боятся выборов · если не сработает — роспуск', apply: (x) => { x.set('сдвиг', x.chance(0.5) ? 0.08 : -0.03); x.set('угроза', 1); }, next: 'vote' },
        { id: 'resign', label: 'Уйти в отставку до голосования', hint: 'Новый кабинет · легитимность не падает', next: 's4' },
        { id: 'wait', label: 'Ждать голосования', hint: 'Исход по раскладу', next: 'vote' },
      ],
      ai: (x) => (confidence(x) > 0.52 ? 'wait' : 'appeal'),
    },
    vote: {
      doc: 'хроника', title: (x) => (confidence(x) >= 0.5 ? 'Кабинет получил доверие' : 'Кабинет потерял доверие палаты'),
      text: (x) => { voteNumbers(x); return confidence(x) >= 0.5 ? 'Кабинет получил доверие: {число:за} против {число:против}. Биржа встретила итог ростом ренты.' : 'Кабинет потерял доверие палаты: {число:за} против {число:против}. Глава правительства отправился к главе государства с прошением об отставке.'; },
      onEnter: (x) => { if (confidence(x) >= 0.5) { x.stab(3); x.legit(1); } else { x.stab(-3); } },
      next: (x) => (confidence(x) >= 0.5 ? null : 's4'), outcome: 'kept',
    },
    s4: {
      doc: 'доклад', source: 'Доклад аппарата', title: 'Поиск нового кабинета', delay: [7, 21],
      text: 'Глава государства начал консультации с лидерами фракций. Большинство в палате можно собрать несколькими способами.',
      options: [
        { id: 'same', label: 'Та же коалиция, новый премьер', hint: 'Курс сохраняется · новый глава правительства', outcome: 'fell', apply: (x) => { const n = newPremier(x, 'center'); x.setRuler(n || '', x.c.ruler.title); x.setFlag('crisis.new_premier', 1); x.legit(2); return n ? `Новый кабинет возглавил ${n}.` : 'Сформирован новый кабинет той же коалиции.'; } },
        { id: 'left', label: 'Новая коалиция слева', hint: 'Рабочие и интеллигенция + · крупные собственники −', outcome: 'fell', apply: (x) => { const n = newPremier(x, 'left'); x.setRuler(n || '', x.c.ruler.title); x.group('workers', 8); x.group('specialists', 4); x.group('business', -8); return n ? `Новый кабинет левой коалиции возглавил ${n}.` : 'Сформирован кабинет левой коалиции.'; } },
        { id: 'right', label: 'Новая коалиция справа', hint: 'Крупные собственники и духовенство + · рабочие −', outcome: 'fell', apply: (x) => { const n = newPremier(x, 'right'); x.setRuler(n || '', x.c.ruler.title); x.group('business', 6); x.group('clergy', 3); x.group('workers', -8); return n ? `Новый кабинет правой коалиции возглавил ${n}.` : 'Сформирован кабинет правой коалиции.'; } },
        { id: 'decrees', label: 'Правительство чрезвычайных полномочий', hint: 'Правление декретами 6 мес. · −легитимность · недовольство слева и справа', outcome: 'decrees', apply: (x) => { x.legit(-6); x.group('workers', -4); x.group('specialists', -4); x.setFlag('crisis.decrees', 1); x.later('decrees_end', [170, 190]); } },
        { id: 'dissolve', label: 'Распустить палату, досрочные выборы', hint: 'Выборы через 6 недель · законы ждут', outcome: 'dissolution', apply: (x) => { x.callElection(42); x.setFlag('crisis.dissolution', 1); } },
      ],
      ai: (x) => (x.num('меньшинство') && x.chance(0.6) ? 'dissolve' : x.c.legitimacy < 40 && x.c.ai.aggression > 0.3 ? 'decrees' : 'same'),
    },
  },
  later: {
    reminder: (x) => { if (x.chance(0.4)) { x.news('Партнёр напоминает об обещании', 'Партия-партнёр требует выполнить уступку, обещанную при прошлом кризисе, и грозит выйти из коалиции.'); x.setFlag('majority.thin', 1); } },
    decrees_end: (x) => { if (x.flag('crisis.decrees') === 1) { x.legit(-3); x.group('specialists', -3); x.news('Палата требует вернуть полномочия', 'Срок чрезвычайных полномочий истёк; депутаты требуют вернуть палате право принимать законы.'); x.setFlag('crisis.decrees', 0); } },
  },
  chronicle: {
    fell: 'В {страна:п} сменилось правительство после правительственного кризиса.',
    kept: 'Палата сохранила доверие кабинету {страна:р} после кризиса.',
    decrees: 'Правительство {страна:р} получило чрезвычайные полномочия.',
    dissolution: 'В {страна:п} распущена палата: назначены досрочные выборы.',
  },
};

// ———————————————— 5. Всеобщая забастовка ————————————————
export const GENERAL_STRIKE: StoryDef = {
  id: 'ch.general_strike', title: 'Всеобщая забастовка', kind: 'chain', rubric: 'общество', doc: `${N}05-general-strike.md`, cooldown: 540,
  chance: (x) => {
    if (x.law('unions') === 'banned' || x.c.demo.total < 2e6) return 0;
    // При государственных (корпоративных) профсоюзах стачка — редкость: только при крайнем недовольстве
    if (x.law('unions') !== 'free') return x.approval('workers') < 20 ? 0.02 : 0;
    // Победа левых на выборах — волна стачек с занятием заводов (Франция, май — июнь 1936 г.): рабочие ждут обещанного
    if (x.flag('strike.wave') === 1) return 0.35;
    // Профсоюзы получили право на коллективный договор и вербуют рабочих крупных заводов
    if (x.flag('union.drive') === 1 && x.law('unions') === 'free') return 0.06;
    const trig = x.c.eco.inflation > 0.05 || x.c.eco.unemployment > 0.12 || x.flag('strike.provoked') === 1 || x.flag('left.won') === 1;
    return x.approval('workers') < 35 && trig ? 0.07 : 0;
  },
  setup: (x) => {
    x.set('город', x.bigCity());
    x.set('профсоюз', x.c.id === 'FRA' ? 'Всеобщая конфедерация труда' : x.c.id === 'USA' ? 'Комитет промышленных профсоюзов' : 'Объединение профсоюзов');
    x.set('промышленники', 'Объединение промышленников');
    x.set('заводы', x.between(12, 60));
    x.set('охват', roundPeople(x.c.demo.total * (0.004 + x.rand() * 0.01)));
    x.set('предприятия', x.between(300, 3000));
    x.setFlag('strike.provoked', 0);
    x.set('волна', x.flag('strike.wave') === 1 ? 1 : 0);
    x.setFlag('strike.wave', 0);
    x.setFlag('union.drive', 0);
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'хроника', source: 'Хроника · донесение полиции', title: 'Стачки на заводах {город:р}',
      text: 'На {число:заводы:завод} {город:р} рабочие прекратили работу. Требования: прибавка к жалованью, признание профсоюзных делегатов, оплачиваемый отпуск. {профсоюз} пока не объявил общей забастовки, но, по сведениям полиции, обсуждает её.',
      options: [
        { id: 'talks', label: 'Пригласить стороны к переговорам', hint: 'Правительство посредник · рабочие +3 · промышленники настороже', apply: (x) => { x.group('workers', 3); x.group('business', -2); }, next: 's3' },
        { id: 'let', label: 'Предоставить заводам решать самим', hint: 'Стачка может перекинуться дальше · расходов нет', next: (x) => (x.num('волна') || x.chance(0.7) ? 's2' : null), outcome: 'faded' },
        { id: 'illegal', label: 'Объявить стачку незаконной', hint: '−10 рабочие · риск эскалации', when: (x) => x.law('unions') !== 'free' || x.law('emergency') !== 'none', apply: (x) => { x.group('workers', -10); }, next: (x) => (x.chance(0.8) ? 's2' : null), outcome: 'faded' },
      ],
      ai: (x) => (x.c.regime === 'aut' ? 'illegal' : x.c.regime === 'dem' ? 'talks' : 'let'),
    },
    s2: {
      doc: 'газета', source: '{издание:оппоз}', title: 'Рабочие заняли заводы', delay: [7, 14], public: true,
      text: 'Забастовка охватила {число:предприятия:предприятие} и {число:охват:человек}. На многих заводах рабочие не ушли домой: они остаются в цехах, охраняют станки и не пускают администрацию. {профсоюз} выдвинул общие требования: прибавку, сорокачасовую неделю, оплачиваемый отпуск, коллективные договоры.',
      onEnter: (x) => { x.growth(-0.006); x.setFlag('strike.occupied', 1); x.group('business', -4); },
      options: [
        { id: 'table', label: 'Соглашение за общим столом', hint: 'Нужна уступка обеих сторон', next: 's3' },
        { id: 'arbitration', label: 'Обязательный арбитраж', hint: 'Решение через 3–4 недели · стороны недовольны умеренно', outcome: 'arbitration', apply: (x) => { x.group('workers', 4); x.group('business', -3); x.setFlag('strike.arbitration', 1); return 'Спор передан арбитражу; заводы освобождаются.'; } },
        { id: 'force', label: 'Освободить заводы силой', hint: 'Полиция или войска · рабочие −20 · риск жертв', next: 's4' },
        { id: 'wait', label: 'Ждать, пока стачка выдохнется', hint: 'Выпуск падает каждую неделю', apply: (x) => { x.growth(-0.005); }, next: (x) => (x.chance(0.4) ? null : 's3'), outcome: 'collapsed' },
      ],
      ai: (x) => (x.c.regime === 'aut' ? 'force' : x.approval('workers') < 30 ? 'table' : 'arbitration'),
    },
    s3: {
      doc: 'доклад', source: 'Доклад: {должность:министр_труда}', title: 'Переговоры профсоюзов и хозяев', delay: [7, 7],
      text: 'Делегации профсоюзов и промышленников собрались в здании министерства. Профсоюзы готовы отказаться от одного требования, работодатели — уступить по одному. Главное расхождение — {спорный_пункт}.',
      onEnter: (x) => x.set('спорный_пункт', x.pick(['сорокачасовая неделя', 'размер прибавки', 'оплачиваемый отпуск', 'признание делегатов'])),
      options: [
        { id: 'unions', label: 'Поддержать профсоюзы', hint: 'Закон и прибавка · рабочие +15 · крупные собственники −10 · рост цен', outcome: 'agreement', apply: (x) => { x.setLaw('labor', 'protective', 0.4); if (x.law('unions') !== 'free') x.setLaw('unions', 'free', 0.5); x.group('workers', 15); x.group('business', -10); x.inflation(0.01); x.unemployment(0.004); x.setFlag('strike.agreement', 1); x.later('costs', [90, 180]); return 'Подписано соглашение: прибавка, оплачиваемый отпуск, сорокачасовая неделя.'; } },
        { id: 'employers', label: 'Поддержать работодателей', hint: 'Прибавка меньше · рабочие +3 · стачка может не кончиться', outcome: 'agreement', apply: (x) => { x.group('workers', 3); x.group('business', 4); if (x.chance(0.4)) x.later('restart', [60, 120]); } },
        { id: 'compromise', label: 'Компромисс: прибавка без закона', hint: 'Рабочие +7, крупные собственники −3 · через полгода вопрос вернётся', outcome: 'agreement', apply: (x) => { x.group('workers', 7); x.group('business', -3); x.inflation(0.004); x.later('restart', [170, 200]); } },
      ],
      ai: (x) => (x.c.regime === 'dem' && x.approval('workers') < 30 ? 'unions' : 'compromise'),
    },
    s4: {
      doc: 'донесение', source: 'Донесение полиции', title: 'Заводы освобождены силой', public: true,
      text: (x) => (x.num('погибли') > 0
        ? 'Полиция освободила {число:заводы:завод} в {город:п}. При столкновениях пострадали {число:ранены:человек}, погибли {число:погибли:человек}. Аресты: {число:аресты:человек}, в том числе {число:делегаты:делегат}.'
        : 'Полиция освободила {число:заводы:завод} в {город:п}. При столкновениях пострадали {число:ранены:человек}. Аресты: {число:аресты:человек}, в том числе {число:делегаты:делегат}.'),
      onEnter: (x) => {
        const dead = x.chance(x.c.regime === 'aut' ? 0.7 : 0.4) ? x.between(2, 30) : 0;
        x.set('погибли', dead); x.set('ранены', x.between(40, 400)); x.set('аресты', x.between(100, 900)); x.set('делегаты', x.between(10, 60));
        x.group('workers', -20); x.stab(dead ? -12 : -5); x.setFlag('strike.force', 1); x.later('anniversary', [360, 370]);
        for (const g of x.c.groups) if (g.id === 'workers' || g.id === 'youth') g.radical = Math.min(1, g.radical + 0.08);
      },
      outcome: 'force',
    },
  },
  later: {
    costs: (x) => { x.group('business', -3); x.inflation(0.006); x.news('Издержки соглашения', 'Промышленники требуют компенсировать рост издержек пошлинами и снижением налогов; цены выросли.'); },
    restart: (x) => { if (x.approval('workers') < 45) x.start('ch.general_strike'); },
    anniversary: (x) => { x.stab(-2); x.news('Годовщина событий на заводах', 'Марш памяти прошёл по рабочим кварталам; оппозиционная печать напечатала имена пострадавших.'); },
  },
  chronicle: {
    agreement: 'Забастовка в {страна:п} окончена: подписано соглашение.',
    arbitration: 'Стачка в {страна:п} передана арбитражу; заводы снова работают.',
    force: 'Стачка в {страна:п} подавлена силой; профсоюзы объявили траур.',
    collapsed: 'Забастовка в {страна:п} выдохлась без соглашения.',
    faded: 'Стачки на заводах {страна:р} затихли.',
  },
};

// ———————————————— 6. Чистки и их цена ————————————————
const AGENCY: Record<string, [string, string]> = {
  SOV: ['НКВД', 'нарком внутренних дел Генрих Ягода'], DEU: ['гестапо', 'инспектор гестапо Генрих Гиммлер'], ITA: ['ОВРА', 'начальник полиции Артуро Боккини'],
  JPN: ['особая высшая полиция', 'начальник особой высшей полиции'], POL: ['политическая полиция', 'начальник политической полиции'],
};
/** Предел масштаба (решение 14): чистка не растёт сверх доли населения, которую задаёт ядро. */
const purgeCap = (x: StoryCtx) => x.c.demo.total * 0.004;
function arrestWave(x: StoryCtx, k: number) {
  const left = Math.max(0, purgeCap(x) - x.num('арестовано'));
  const n = Math.min(left, x.c.demo.total * 0.00015 * k * (0.7 + x.rand() * 0.6));
  const shot = x.law('courts') === 'tribunals' ? n * 0.12 : 0;
  x.set('волна', roundPeople(n)); x.set('инженеры', roundPeople(n * 0.012)); x.set('офицеры', roundPeople(n * (x.flag('purge.army') === 1 ? 0.03 : 0.006))); x.set('служащие', roundPeople(n * 0.04));
  x.set('расстреляно', roundPeople(shot));
  x.set('арестовано', roundPeople(x.num('арестовано') + n)); x.set('погибли', roundPeople(x.num('погибли') + shot));
  x.set('месяцы', Math.max(1, Math.round(x.age() / 30)));
  x.set('отставание', Math.min(0.4, 0.04 * k));
  x.cadres(0.015 * k); x.growth(-0.002 * k); x.group('specialists', -4 * k); x.reputation(-2); x.unrest(-0.02);
  x.c.flags.refugees = (x.c.flags.refugees ?? 0) - 0.0003 * k;
}
const capReached = (x: StoryCtx) => x.num('арестовано') >= purgeCap(x) * 0.98;

export const PURGES: StoryDef = {
  id: 'ch.purges', title: 'Чистки и их цена', kind: 'chain', rubric: 'политика', doc: `${N}06-purges.md`, cooldown: 1460,
  chance: (x) => {
    if (!repressive(x.c)) return 0;
    let p = x.law('police') === 'mass' ? 0.03 : 0.005;
    if (x.c.legitimacy < 40) p += 0.01;
    if (x.law('amnesty_policy') === 'mass') p += 0.04;
    if (x.flag('conspiracy') === 1 || x.flag('attempt') === 1) p += 0.15;
    return p;
  },
  setup: (x) => {
    const a = AGENCY[x.c.id] ?? ['политическая полиция', 'глава политической полиции'];
    x.set('ведомство', a[0]); x.set('глава', a[1]);
    x.set('круг', x.pick(['в аппарате наркоматов и министерств', 'на оборонных заводах', 'в партийных организациях', 'в штабах армии']));
    x.set('N', roundPeople(x.c.demo.total * 0.00004));
    x.set('арестовано', 0); x.set('погибли', 0);
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'донесение', source: 'Донесение: {ведомство} · источник заинтересован · уверенность: слух', title: '{ведомство} просит санкции на аресты',
      text: 'Ведомство ({ведомство}) докладывает, что {круг} «действуют враждебные группы». Ведомство просит санкции на аресты {число:N:человек} по спискам и расширения штатов. Доказательства в докладе — показания арестованных ранее и анонимные заявления.',
      options: [
        { id: 'court', label: 'Передать дело в суд', hint: 'Проверка улик 1–2 мес. · аресты только по решению суда · ведомство недовольно', outcome: 'court', apply: (x) => { x.group('security', -3); x.legit(2); } },
        { id: 'sanction', label: 'Санкционировать аресты по спискам', hint: 'Аресты без суда · страх · потеря кадров · эмиграция', apply: (x) => { x.setFlag('purge.started', 1); }, next: 's2' },
        { id: 'reject', label: 'Отклонить доклад', hint: 'Ведомство недовольно · если заговор настоящий — риск растёт', outcome: 'rejected', apply: (x) => { x.group('security', -5); } },
      ],
      ai: (x) => (x.c.regime === 'aut' && x.law('police') !== 'standard' ? 'sanction' : 'court'),
    },
    s2: {
      doc: 'сводка', source: 'Сводка аппарата · точные числа', title: 'Аресты: сводка за месяц', delay: [14, 28],
      text: (x) => `За месяц арестованы {число:волна:человек}. Среди них: {число:инженеры:инженер} оборонных и промышленных предприятий, {число:офицеры:офицер}, {число:служащие:человек} из аппарата.${x.num('расстреляно') > 0 ? ' {число:расстреляно:человек} расстреляны по приговорам внесудебных органов; остальные направлены в лагеря или ждут решения.' : ' Арестованные направлены в лагеря или ждут решения.'} Отток кадров: планы ведомств выполняются медленнее на {процент:отставание}. {издание:правит} пишет об «очищении аппарата»; {издание:эмигр} сообщает, что арестованных больше, чем признают власти.`,
      onEnter: (x) => arrestWave(x, x.flag('purge.wide') === 1 ? 2.5 : 1),
      options: [
        { id: 'widen', label: 'Расширить: новые списки', hint: 'Аресты растут до предела масштаба · страх парализует инициативу · специалисты бегут', when: (x) => !x.picked('widen') && !capReached(x), apply: (x) => { x.setFlag('purge.wide', 1); x.cadres(0.03); }, next: 's3' },
        { id: 'army', label: 'Распространить на армию', hint: 'Потеря командиров · боеспособность падает на годы', when: (x) => !x.picked('army') && !capReached(x), apply: (x) => { x.setFlag('purge.army', 1); x.armyShock(0.85, 0.9); x.group('security', -10); x.cadres(0.02); }, next: 's3' },
        { id: 'continue', label: 'Продолжать по прежним спискам', hint: 'Аресты идут · цена копится', when: (x) => !capReached(x), next: 's2' },
        { id: 'limit', label: 'Ограничить: только по суду', hint: 'Аресты сокращаются · ведомство теряет влияние', next: 's4' },
        { id: 'stop', label: 'Прекратить', hint: 'Ведомство против · нужна замена его главы', next: 's4' },
      ],
      ai: (x) => (capReached(x) ? 'limit' : !x.picked('widen') ? 'widen' : !x.picked('army') && x.approval('security') < 60 ? 'army' : x.age() > 180 ? 'limit' : 'continue'),
    },
    s3: {
      doc: 'доклад', source: 'Доклад министра промышленности (персонаж вымышленный) и генштаба', title: 'Цена чистки', delay: [30, 45],
      text: (x) => `Из оборонных заводов арестованы {число:инженеры:инженер} — главные инженеры и технологи. Оставшиеся не подписывают решений без согласования: каждый боится стать следующим. Планы выполняются медленнее на {процент:отставание}.${x.flag('purge.army') === 1 ? ' Генштаб оценивает, что подготовка армии отброшена на годы: командиров корпусов и дивизий заменяют офицеры, недавно командовавшие полками. — оценка штаба' : ''} Всего с начала чистки арестованы {число:арестовано:человек}.`,
      onEnter: (x) => arrestWave(x, x.flag('purge.wide') === 1 ? 2.5 : 1),
      options: [
        { id: 'continue', label: 'Продолжать', hint: 'Аресты идут до предела масштаба · цена растёт', when: (x) => !capReached(x), next: 's2' },
        { id: 'limit', label: 'Ограничить: только по суду', hint: 'Аресты сокращаются', next: 's4' },
        { id: 'stop', label: 'Прекратить', hint: 'Нужна замена главы ведомства', next: 's4' },
      ],
      ai: (x) => (capReached(x) || x.age() > 400 ? 'limit' : 'continue'),
    },
    s4: {
      doc: 'доклад', source: 'Доклад аппарата', title: 'Как остановить аресты',
      text: 'Чтобы остановить аресты, нужно сменить руководство ведомства. Его глава ({глава}) пользуется поддержкой части аппарата; его отставка может вызвать сопротивление.',
      options: [
        { id: 'replace', label: 'Сменить главу ведомства', hint: 'Аресты прекращаются через 1–2 мес. · риск интриги', outcome: 'stopped', apply: (x) => { x.setFlag('purge.stopped', 1); x.group('security', -4); x.stab(-1); } },
        { id: 'review', label: 'Пересмотр дел и освобождение', hint: 'Часть заключённых возвращается · кадры восстанавливаются частично', outcome: 'stopped', apply: (x) => { x.setFlag('purge.rehab', 1); x.cadres(-0.03); x.group('specialists', 4); x.legit(2); } },
        { id: 'excess', label: 'Объявить «перегибы» и наказать исполнителей', hint: 'Аресты прекращаются · доверие не восстанавливается', outcome: 'stopped', apply: (x) => { x.group('security', -2); } },
      ],
      ai: () => 'excess',
    },
  },
  chronicle: {
    stopped: 'В {страна:п} прекращены массовые аресты. По данным сводки, за {число:месяцы:месяц} арестованы {число:арестовано:человек}, погибли {число:погибли:человек}.',
    court: 'В {страна:п} дело о «враждебных группах» передано в суд.',
    rejected: 'В {страна:п} отклонён доклад политической полиции об арестах.',
  },
  public: true,
};

// ———————————————— 14. Национальное движение ————————————————
const colonyOf = (x: StoryCtx) => x.colonies().find((k) => k.unit === x.v('unit'));
function colonyUnrest(x: StoryCtx, d: number) { const k = colonyOf(x); if (k) x.unrest(d, k.provinces); }

export const NATIONAL_MOVEMENT: StoryDef = {
  id: 'ch.national_movement', title: 'Национальное движение', kind: 'chain', rubric: 'колонии', doc: `${N}14-national-movement.md`, cooldown: 1095,
  chance: (x) => (x.colonies().some((k) => k.unrest >= 0.28 && k.pop > 5e5) ? 0.035 + (x.flag('colony.example') === 1 ? 0.05 : 0) : 0),
  setup: (x) => {
    const list = x.colonies().filter((k) => k.unrest >= 0.28 && k.pop > 5e5);
    if (!list.length) return false;
    const k = list.sort((a, b) => b.unrest - a.unrest)[0];
    x.set('unit', k.unit); x.set('колония', k.name);
    x.set('столица_колонии', x.provName(k.provinces.slice().sort((a, b) => x.s.provinces[b].pop - x.s.provinces[a].pop)[0]));
    x.set('конгресс', `Народный конгресс`); x.set('губернатор', fictional(x)); x.set('лидер', fictional(x, '*'));
    x.set('N', x.between(2, 30)); x.set('города', x.between(4, 30));
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'телеграмма', source: 'Губернатор · официально', title: 'Съезд движения в {столица_колонии:п}', public: true,
      text: '{столица_колонии}, {дата:кратко}. Съезд народного конгресса колонии ({колония}) собрал {число:N:тысяча} делегатов тчк принята резолюция о самоуправлении тчк призыв к бойкоту товаров метрополии тчк',
      options: [
        { id: 'talks', label: 'Пригласить лидеров к переговорам', hint: 'Движение получает признание · правые в метрополии недовольны', apply: (x) => { x.setFlag('colony.talks', 1); x.group('business', -2); colonyUnrest(x, -0.05); }, next: 's3a' },
        { id: 'promise', label: 'Пообещать реформы', hint: 'Нужно выполнить за год · движение ждёт', apply: (x) => colonyUnrest(x, -0.03), next: 's2' },
        { id: 'ban', label: 'Запретить конгресс', hint: 'Аресты руководства · движение уходит в подполье', apply: (x) => { x.setFlag('colony.arrests', 1); colonyUnrest(x, -0.05); x.reputation(-2); }, next: 's3b' },
        { id: 'nothing', label: 'Ничего не делать', hint: 'Бойкот начинается · доходы колонии падают', next: 's2' },
      ],
      ai: (x) => (x.law('colonial') === 'self_rule' || x.law('colonial') === 'indirect' ? 'talks' : x.c.regime === 'aut' ? 'ban' : 'promise'),
    },
    s2: {
      doc: 'доклад', source: 'Доклад губернатора (персонаж вымышленный)', title: 'Бойкот в колонии', delay: [30, 90],
      text: 'Губернатор {губернатор} докладывает: бойкот охватил торговлю в {число:города:город}. Таможенные сборы упали; местные служащие уходят с постов; набор в колониальные войска сорван. Губернатор просит {просьба}.',
      onEnter: (x) => { colonyUnrest(x, 0.06); x.set('просьба', x.pick(['подкреплений', 'полномочий на аресты', 'разрешения начать переговоры', 'денег на общественные работы'])); },
      options: [
        { id: 'reform', label: 'Реформа: выборные советы', hint: 'Движение слабеет на время · уважение к метрополии', outcome: 'reform', apply: (x) => { x.setFlag('colony.reform', 1); colonyUnrest(x, -0.12); } },
        { id: 'econ', label: 'Экономические уступки', hint: 'Снижение налога, общественные работы · расходы метрополии', outcome: 'concessions', apply: (x) => { x.spend(0.0008, 'colonial'); colonyUnrest(x, -0.07); } },
        { id: 'arrests', label: 'Аресты лидеров', hint: 'Бойкот слабеет на 2–3 мес. · затем рост движения', apply: (x) => { x.setFlag('colony.arrests', 1); colonyUnrest(x, -0.04); x.reputation(-2); }, next: 's3b' },
        { id: 'governor', label: 'Выполнить просьбу губернатора', hint: 'По просьбе · губернатор лоялен', outcome: 'governor', apply: (x) => { x.spend(0.0004, 'colonial'); colonyUnrest(x, -0.03); } },
      ],
      ai: (x) => (x.c.regime === 'dem' ? 'reform' : 'arrests'),
    },
    s3a: {
      doc: 'доклад', source: 'Доклад: {должность:министр_колоний}', title: 'Переговоры с конгрессом', delay: [30, 90],
      text: 'Делегация конгресса во главе с {лидер} требует {требование}. Лидер готов уступить в сроках, но не в сути. Правые газеты метрополии называют переговоры «распродажей империи».',
      onEnter: (x) => x.set('требование', x.pick(['самоуправления по образцу доминионов', 'выборного законодательного собрания', 'независимости через десять лет'])),
      options: [
        { id: 'selfrule', label: 'Самоуправление', hint: 'Доходы с колонии ниже · колония остаётся союзником', outcome: 'selfrule', apply: (x) => { x.setFlag('colony.selfrule', 1); colonyUnrest(x, -0.2); x.group('business', -4); x.later('example', [365, 1000]); } },
        { id: 'plan', label: 'Поэтапный план', hint: 'Нужно соблюдать сроки · срыв — восстание вероятнее', outcome: 'plan', apply: (x) => { colonyUnrest(x, -0.08); x.later('plan_check', [330, 400]); } },
        { id: 'break', label: 'Прервать переговоры', hint: 'Движение радикализуется · восстание вероятнее', apply: (x) => colonyUnrest(x, 0.12), next: 's4' },
      ],
      ai: (x) => (x.c.regime === 'dem' ? 'plan' : 'break'),
    },
    s3b: {
      doc: 'донесение', source: 'Донесение колониальной полиции · иностранная пресса', title: 'Движение ушло в подполье', delay: [60, 180],
      text: 'В тюрьмах колонии — {число:арестованные:человек}, арестованных за участие в движении. Полиция сообщает о листовках, забастовках и нападениях на посты. Руководство конгресса действует из-за границы.',
      onEnter: (x) => { x.set('арестованные', x.between(400, 6000)); colonyUnrest(x, 0.1); x.reputation(-2); },
      options: [
        { id: 'amnesty', label: 'Амнистия и переговоры', hint: 'Переговоры с конгрессом', apply: (x) => colonyUnrest(x, -0.06), next: 's3a' },
        { id: 'garrison', label: 'Усилить гарнизон', hint: 'Расходы · восстание вероятнее', apply: (x) => { x.spend(0.0006, 'colonial'); colonyUnrest(x, -0.04); }, next: (x) => ((colonyOf(x)?.unrest ?? 0) > 0.55 ? 's4' : null), outcome: 'held' },
        { id: 'martial', label: 'Военное положение', hint: '−репутация · движение подавлено на время', outcome: 'martial', apply: (x) => { colonyUnrest(x, -0.1); x.reputation(-5); x.setFlag('colony.martial', 1); } },
      ],
      ai: (x) => (x.c.regime === 'dem' ? 'amnesty' : 'martial'),
    },
    s4: {
      doc: 'телеграмма', source: 'Губернатор · военная сводка', title: 'Восстание в колонии', public: true, urgent: true,
      text: 'В колонии ({колония}) вооружённые отряды конгресса заняли несколько городов. Губернатор объявил военное положение и просит подкреплений. Сведения о потерях противоречивы.',
      when: (x) => (colonyOf(x)?.unrest ?? 0) >= 0.45, wait: 365,
      onEnter: (x) => {
        const k = colonyOf(x);
        if (k) { const id = x.revolt(k.provinces.slice(0, Math.max(1, Math.ceil(k.provinces.length / 3))), `Повстанцы: ${k.name}`, 0.004); if (id) x.run.roles['повстанцы'] = id; }
      },
      options: [
        { id: 'truce', label: 'Переговоры о перемирии', hint: 'Восстание останавливается · требования выше', outcome: 'truce', apply: (x) => { const r = x.run.roles['повстанцы']; if (r) x.peace(r); colonyUnrest(x, -0.08); } },
        { id: 'suppress', label: 'Подавление', hint: 'Военная операция · расходы и потери · −репутация · пострадавшие мирные жители', outcome: 'suppressed', apply: (x) => { x.mobilize(0.05); x.reputation(-6); x.setFlag('colony.uprising', 1); } },
        { id: 'independence', label: 'Предоставить независимость', hint: 'Колония уходит · −престиж у правых · уважение у других колоний и Лиги', outcome: 'independence', apply: (x) => { const r = x.run.roles['повстанцы']; const w = r ? x.s.wars.find((ww) => ww.status === 'active' && ww.attackers.members.includes(r)) : undefined; if (w && r) makePeace(x.s, w, r, x.c.id, { kind: 'independence', winner: r }); x.group('business', -6); x.reputation(4); } },
      ],
      ai: (x) => (x.c.regime === 'dem' ? 'truce' : 'suppress'),
    },
  },
  later: {
    example: (x) => { for (const n of Object.values(x.s.countries)) if (n.exists && n.id !== x.c.id && x.colonies(n.id).length) x.setFlag('colony.example', 1, n.id); },
    plan_check: (x) => { if (x.chance(0.4)) { colonyUnrest(x, 0.15); x.news('План реформ в колонии сорван', 'Сроки поэтапного плана прошли; конгресс обвиняет метрополию в обмане.'); } },
  },
  chronicle: {
    selfrule: '{колония} получил{колония:оконч} выборное собрание и самоуправление.',
    reform: 'В колонии ({колония}) введены выборные советы.',
    martial: 'В колонии ({колония}) объявлено военное положение.',
    independence: '{колония} получил{колония:оконч} независимость.',
    suppressed: 'Восстание в колонии ({колония}) подавляется войсками метрополии.',
    concessions: 'В колонии ({колония}) снижены налоги и начаты общественные работы.',
    governor: 'Губернатор колонии ({колония}) получил то, что просил.',
    plan: 'Метрополия и национальный конгресс колонии ({колония}) договорились о поэтапном плане реформ.',
    held: 'В колонии ({колония}) усилен гарнизон; движение в подполье.',
    truce: 'В колонии ({колония}) заключено перемирие с повстанцами.',
  },
};

// ———————————————— 19. Санкции Лиги Наций ————————————————
/** Агрессор, против которого член Лиги соблюдает санкции (идущая война). */
function sanctionTarget(x: StoryCtx): string | undefined {
  for (const t of x.s.treaties) {
    if (t.type !== 'sanction' || t.status !== 'in_force' || t.parties[0] !== x.c.id) continue;
    const a = t.parties[1];
    if (x.s.wars.some((w) => w.status === 'active' && w.attackers.members.includes(a))) return a;
  }
  return undefined;
}

const aggressorAtWar = (x: StoryCtx) => x.s.wars.some((w) => w.status === 'active' && w.attackers.members.includes(x.role('агрессор')?.id ?? ''));

export const LEAGUE_SANCTIONS: StoryDef = {
  id: 'ch.league_sanctions', title: 'Санкции Лиги Наций', kind: 'chain', rubric: 'внешняя', doc: `${N}19-league-sanctions.md`, cooldown: 1460,
  chance: (x) => (x.member('league') && sanctionTarget(x) && x.gdp() > 40 ? 0.15 : 0),
  setup: (x) => {
    const a = sanctionTarget(x);
    if (!a) return false;
    x.run.roles['агрессор'] = a;
    const victim = x.s.wars.find((w) => w.status === 'active' && w.attackers.members.includes(a))?.defenders.leader;
    if (victim) x.run.roles['жертва'] = victim;
    x.set('товар', x.pick(['нефти', 'стали', 'угля', 'каучука'])); x.set('объём', 0.3 + x.rand() * 0.4);
  },
  first: 'comply',
  stages: {
    comply: {
      doc: 'донесение', source: 'Донесение разведки · оценка', title: 'Санкции против {агрессор:р}: соблюдение и обход', delay: [20, 40],
      text: 'Разведка сообщает: поставки {товар} в {агрессор:в} продолжаются через страны, не входящие в Лигу. Объём — около {процент:объём} довоенного. Комитет по санкциям ждёт от членов Лиги отчёта о соблюдении мер.',
      when: (x) => !!x.role('агрессор')?.exists,
      options: [
        { id: 'strict', label: 'Соблюдать строго', hint: 'Потери торговли · авторитет Лиги + · доверие жертвы +', apply: (x) => { x.growth(-0.001); x.opinion(x.role('агрессор')!.id, -3); x.setWorldFlag('league.authority', Number(x.worldFlag('league.authority') ?? 0) + 1); const v = x.role('жертва'); if (v) x.opinion(v.id, 4); } },
        { id: 'blind', label: 'Закрывать глаза на посредников', hint: 'Торговля идёт через третьи страны · утечка в прессу вероятна', apply: (x) => { x.earn(0.0003, 'misc'); if (x.chance(0.3)) x.later('leak', [30, 90]); } },
        { id: 'expand', label: 'Требовать нефтяного эмбарго', hint: 'Новое голосование в Совете · отношения с агрессором −10', apply: (x) => { x.opinion(x.role('агрессор')!.id, -10); x.setWorldFlag('oil.votes', Number(x.worldFlag('oil.votes') ?? 0) + 1); } },
      ],
      // Не больше двух отчётов: дальше комитет ждёт конца войны
      next: (x) => (x.run.picks.length < 2 && aggressorAtWar(x) ? 'comply' : 'outcome'),
      ai: (x) => (x.c.regime === 'dem' && x.opinionOf(x.role('агрессор')!.id) < -10 ? (x.chance(0.3) ? 'expand' : 'strict') : 'blind'),
    },
    outcome: {
      doc: 'газета', source: 'Женевский бюллетень Лиги Наций', title: 'Комитет по санкциям рекомендует отменить меры',
      when: (x) => !aggressorAtWar(x), wait: 900,
      text: 'Война окончена. Комитет по санкциям рекомендует отменить меры против {агрессор:р} как утратившие смысл. Малые государства обсуждают, можно ли полагаться на Лигу.',
      onEnter: (x) => { const a = x.role('агрессор'); if (a) x.sanction(a.id, false); x.setWorldFlag('league.weak', 1); },
      outcome: 'lifted',
    },
  },
  later: { leak: (x) => { x.reputation(-2); x.news('Утечка о посредниках', 'Иностранная пресса пишет, что товары под санкциями идут в страну-агрессора через наши порты.'); } },
  chronicle: { lifted: 'Санкции {страна:р} против {агрессор:р} отменены.' },
};

/** Совет Лиги: голосование о нефтяном эмбарго (одно на мир; решает Великобритания как ведущий член Совета). */
export const LEAGUE_OIL: StoryDef = {
  id: 'ch.league_oil', title: 'Нефтяное эмбарго', kind: 'chain', rubric: 'внешняя', doc: `${N}19-league-sanctions.md`, once: 'world', public: true,
  chance: (x) => (x.c.id === 'GBR' && Number(x.worldFlag('oil.votes') ?? 0) >= 2 && sanctionTarget(x) ? 0.5 : 0),
  setup: (x) => { const a = sanctionTarget(x); if (!a) return false; x.run.roles['агрессор'] = a; },
  first: 'vote',
  stages: {
    vote: {
      doc: 'телеграмма', source: 'МТА · официально', title: 'Совет Лиги: нефтяное эмбарго против {агрессор:р}?', urgent: true,
      text: 'Женева, {дата:кратко}. Комитет по санкциям вынес на Совет вопрос о нефтяном эмбарго против {агрессор:р} тчк без поставщиков вне Лиги эмбарго не сработает тчк {агрессор} предупреждает что сочтёт эмбарго враждебным актом тчк',
      options: [
        { id: 'embargo', label: 'Поддержать нефтяное эмбарго', hint: 'Агрессору тяжело вести войну · отношения −30 · риск войны', outcome: 'embargo', apply: (x) => { const a = x.role('агрессор')!; a.flags.growthShock = (a.flags.growthShock ?? 0) - 0.012; for (const ar of Object.values(x.s.armies)) if (ar.owner === a.id) ar.equip = Math.max(0.2, ar.equip * 0.88); x.opinion(a.id, -30, true); x.setWorldFlag('league.oil', 1); } },
        { id: 'canal', label: 'Эмбарго и закрытие канала', hint: 'Война агрессора почти невозможна · очень высокий риск войны', when: (x) => x.c.id === 'GBR', outcome: 'canal', apply: (x) => { const a = x.role('агрессор')!; a.flags.growthShock = (a.flags.growthShock ?? 0) - 0.02; for (const ar of Object.values(x.s.armies)) if (ar.owner === a.id) ar.equip = Math.max(0.2, ar.equip * 0.75); x.opinion(a.id, -45, true); x.setWorldFlag('league.canal', 1); if (a.ai.aggression > 0.5 && x.chance(0.35)) x.war(a.id, x.c.id, 'Ответ на закрытие канала'); } },
        { id: 'reject', label: 'Отклонить эмбарго', hint: 'Авторитет Лиги падает · агрессор продолжает войну', outcome: 'rejected', apply: (x) => { x.setWorldFlag('league.weak', 1); x.opinion(x.role('агрессор')!.id, 5); } },
      ],
      ai: (x) => (x.c.ai.caution > 0.55 ? 'reject' : 'embargo'),
    },
  },
  chronicle: { embargo: 'Лига Наций ввела нефтяное эмбарго против {агрессор:р}.', canal: 'Лига Наций ввела нефтяное эмбарго против {агрессор:р}; канал закрыт для её судов.', rejected: 'Нефтяное эмбарго против {агрессор:р} отклонено Советом Лиги.' },
};

/** Жертва агрессии обращается к Ассамблее Лиги. */
export const VICTIM_APPEAL: StoryDef = {
  id: 'ch.victim_appeal', title: 'Обращение к Лиге', kind: 'chain', rubric: 'внешняя', doc: `${N}19-league-sanctions.md`, once: 'country', public: true,
  chance: (x) => (x.member('league') && x.s.wars.some((w) => w.status === 'active' && w.defenders.leader === x.c.id && w.score > 35) ? 0.3 : 0),
  setup: (x) => { const w = x.s.wars.find((ww) => ww.status === 'active' && ww.defenders.leader === x.c.id); if (!w) return false; x.run.roles['агрессор'] = w.attackers.leader; },
  first: 's1',
  stages: {
    s1: {
      doc: 'нота', source: 'Правительство {страна:р}', title: 'Последняя надежда — Женева', urgent: true,
      text: 'Войска {агрессор:р} продвигаются вглубь страны. Правительство {страна:р} может обратиться к Ассамблее Лиги Наций с просьбой о помощи, продолжать сопротивление или готовиться к правительству в изгнании.',
      options: [
        { id: 'assembly', label: 'Обратиться к Ассамблее', hint: 'Мир узнаёт правду о войне · репутация агрессора падает', apply: (x) => { const a = x.role('агрессор')!; a.reputation = Math.max(0, a.reputation - 8); x.reputation(5); }, outcome: 'assembly' },
        { id: 'resist', label: 'Продолжать сопротивление', hint: 'Мобилизация · партизанская война', apply: (x) => { x.mobilize(0.15); x.stab(2); }, outcome: 'resist' },
        { id: 'exile', label: 'Готовить правительство в изгнании', hint: 'Сохранить государство за границей · армия деморализована', apply: (x) => { x.armyShock(0.9, 0.85); x.legit(4); }, outcome: 'exile' },
      ],
      ai: () => 'assembly',
    },
  },
  chronicle: { assembly: '{страна} направил{страна:оконч} Ассамблее Лиги Наций просьбу о помощи против {агрессор:р}.', resist: '{страна} продолжает сопротивление {агрессор:д}.', exile: 'Правительство {страна:р} готовит эвакуацию за границу.' },
};

export const CHAINS_1936: StoryDef[] = [GOVERNMENT_CRISIS, GENERAL_STRIKE, PURGES, NATIONAL_MOVEMENT, LEAGUE_SANCTIONS, LEAGUE_OIL, VICTIM_APPEAL];
