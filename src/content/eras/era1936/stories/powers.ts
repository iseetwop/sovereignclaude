/**
 * Ветки держав 1936 г.: сюжеты, которые есть только у отдельных стран, потому что только у них на старте
 * сложилось нужное состояние (флаги `STORY_FLAGS_1936` в world.ts). Дальнейшие ветки — этап 4 ROADMAP.
 */
import type { StoryDef, StoryCtx } from '../../types';

const N = 'STORIES.md#';

// ———————————————— Испания: кабинет без большинства ————————————————
export const CARETAKER: StoryDef = {
  id: 'ch.caretaker', title: 'Кабинет без большинства', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, once: 'country', priority: true,
  chance: (x) => (x.flag('cabinet.caretaker') === 1 && x.c.legislature ? 0.6 : 0),
  setup: (x) => { x.setFlag('cabinet.caretaker', 0); },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Канцелярия главы государства', title: 'У кабинета нет большинства',
      text: 'Кабинет {лицо:глава_правительства} не опирается на большинство в палате: правые требуют власти по итогам прошлых выборов, левые — новых выборов. Глава государства готов подписать декрет о роспуске палаты; кабинет может и попытаться собрать коалицию.',
      options: [
        { id: 'dissolve', label: 'Распустить палату: выборы через шесть недель', hint: 'Решают избиратели · кампания при расколотом обществе', outcome: 'dissolved', apply: (x) => { x.callElection(45); } },
        { id: 'coalition', label: 'Собрать коалицию центра и правых', hint: 'Выборы отложены · большинство хрупкое · левые недовольны', outcome: 'coalition', apply: (x) => { x.setFlag('majority.thin', 1); x.group('workers', -5); x.group('business', 3); } },
        { id: 'decrees', label: 'Править декретами', hint: '−легитимность · обе стороны недовольны', outcome: 'decrees', apply: (x) => { x.legit(-6); x.group('workers', -4); x.group('specialists', -4); x.setFlag('crisis.decrees', 1); } },
      ],
      ai: () => 'dissolve',
    },
  },
  chronicle: { dissolved: 'В {страна:п} распущена палата: назначены досрочные выборы.', coalition: 'В {страна:п} собрана коалиция центра и правых без новых выборов.', decrees: 'Правительство {страна:р} правит декретами.' },
};

// ———————————————— Страна под санкциями ————————————————
const sanctionsOn = (x: StoryCtx) => x.s.treaties.filter((t) => t.type === 'sanction' && t.status === 'in_force' && t.parties[1] === x.c.id).length;
export const UNDER_SANCTIONS: StoryDef = {
  id: 'ch.under_sanctions', title: 'Под санкциями', kind: 'chain', rubric: 'экономика', doc: `${N}внешняя-политика`, cooldown: 1095, public: true,
  chance: (x) => (sanctionsOn(x) >= 5 ? 0.3 : 0),
  setup: (x) => { x.set('стран', sanctionsOn(x)); x.set('потери', 0.15 + x.rand() * 0.15); x.run.roles['партнёр'] = 'DEU'; if (!x.s.countries.DEU?.exists || x.c.id === 'DEU') return false; },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад: {должность:министр_финансов}', title: 'Санкции: ввоз и вывоз сокращаются', delay: [10, 40],
      text: 'Санкции соблюдают {число:стран:страна}. Вывоз упал примерно на {процент:потери}; золото уходит на оплату войны и угля. Партия предлагает кампанию сбора золота у населения и курс на самообеспечение. Министерство иностранных дел видит другой выход: {партнёр} санкций не вводил и готов продавать уголь и сталь.',
      options: [
        { id: 'gold', label: 'Сбор золота у населения и самообеспечение', hint: 'Казна + · дорогие заменители · недовольство', outcome: 'autarky', apply: (x) => { x.earn(0.002, 'misc'); x.setLaw('trade', 'autarky', 0.3); x.group('workers', -3); x.legit(2); } },
        { id: 'partner', label: 'Сближение с {партнёр:т}: уголь и сталь в обход санкций', hint: 'Санкции слабеют · отношения с ним + · Лондон и Париж настороже', apply: (x) => { x.opinion('DEU', 15, true); x.growth(0.002); }, next: 's2' },
        { id: 'compromise', label: 'Искать компромисс с Лондоном и Парижем', hint: 'Отношения + · уступки в войне', outcome: 'compromise', apply: (x) => { x.opinion('GBR', 8, true); x.opinion('FRA', 8, true); x.legit(-3); } },
      ],
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'partner' : 'compromise'),
    },
    s2: {
      doc: 'нота', source: 'Министерство иностранных дел', title: 'Протокол о сотрудничестве с {партнёр:т}', delay: [120, 240],
      when: (x) => !!x.s.countries.DEU?.exists && !x.atWar('DEU'), wait: 365,
      text: 'Берлин предлагает подписать протокол о сотрудничестве: согласовывать политику в Европе, признать наши завоевания и не мешать друг другу в Дунайском бассейне. Взамен от нас ждут, что мы перестанем быть защитником Австрии.',
      options: [
        { id: 'axis', label: 'Подписать протокол', hint: 'Союзник против санкций · Австрия без защиты · Лондон и Париж отдаляются', outcome: 'axis',
          apply: (x) => { x.treaty('nap', 'DEU', 10); x.opinion('DEU', 10, true); x.opinion('GBR', -8, true); x.opinion('FRA', -8, true); x.setWorldFlag('axis', 1); x.opinion('AUT', -15, true); } },
        { id: 'free', label: 'Сохранить свободу рук', hint: 'Отношения с Германией хуже · Австрия под нашей защитой', outcome: 'free', apply: (x) => { x.opinion('DEU', -6, true); x.opinion('AUT', 8, true); } },
      ],
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'axis' : 'free'),
    },
  },
  chronicle: {
    axis: '{страна} подписал{страна:оконч} с {партнёр:т} протокол о сотрудничестве.',
    free: '{страна} отказал{страна:оконч_ся} от протокола с {партнёр:т}.',
    autarky: '{страна} отвечает на санкции курсом на самообеспечение.',
    compromise: '{страна} ищет компромисса с Лондоном и Парижем.',
  },
};

// ———————————————— Польша: Вольный город ————————————————
export const FREE_CITY: StoryDef = {
  id: 'ch.free_city', title: 'Вольный город', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 730, public: true,
  chance: (x) => (x.flag('danzig.rights') === 1 && x.s.countries.DNZ?.exists && x.flag('nazi.senate', 'DNZ') === 1 ? 0.08 : 0),
  setup: (x) => { x.run.roles['город'] = 'DNZ'; },
  first: 's1',
  stages: {
    s1: {
      doc: 'донесение', source: 'Донесение генерального комиссара в Данциге', title: 'Сенат Вольного города бросает вызов Лиге',
      text: 'Президент Сената ({лицо:глава_правительства:город}) публично отказался подчиняться верховному комиссару Лиги Наций. Оппозиционные газеты в городе закрыты, депутатов-социалистов арестовывают, польских таможенников притесняют. Сенат действует с одобрения Берлина.',
      options: [
        { id: 'firm', label: 'Военный корабль в гавань и жёсткий таможенный контроль', hint: 'Права подтверждены · Берлин и Сенат враждебнее', outcome: 'firm', apply: (x) => { x.opinion('DNZ', -10, true); x.opinion('DEU', -6, true); x.legit(3); } },
        { id: 'league', label: 'Требовать от Лиги защиты статуса города', hint: 'Сочувствие в Женеве · Лига слаба', outcome: 'league', apply: (x) => { x.reputation(2); if (x.worldFlag('league.weak') === 1) x.legit(-2); } },
        { id: 'berlin', label: 'Договориться с Берлином напрямую', hint: 'Спокойнее · Лига в городе теряет вес · оппозиция в городе без защиты', outcome: 'berlin', apply: (x) => { x.opinion('DEU', 6, true); x.opinion('DNZ', 4, true); x.legit(-2); x.setWorldFlag('danzig.deal', 1); } },
      ],
      ai: () => 'berlin',
    },
  },
  chronicle: { firm: '{страна} ответил{страна:оконч} на вызов Сената Данцига военным кораблём в гавани.', league: '{страна} обратил{страна:оконч_ся} в Лигу Наций из-за Данцига.', berlin: '{страна} договаривается о Данциге напрямую с Берлином.' },
};

// ———————————————— США: суд против реформ ————————————————
export const COURT: StoryDef = {
  id: 'ch.court', title: 'Суд против реформ', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, cooldown: 1095, public: true,
  chance: (x) => (x.flag('court.conservative') === 1 && x.law('courts') === 'independent' && ['works', 'mixed'].includes(x.law('property') ?? '') ? 0.12 : 0),
  setup: (x) => { x.set('закон', x.pick(['закон о регулировании сельского хозяйства', 'закон об угольной промышленности', 'закон о минимальной заработной плате'])); x.set('голоса', x.pick(['шестью голосами против трёх', 'пятью голосами против четырёх'])); },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:правит}', title: 'Верховный суд отменил {закон:в}',
      text: 'Верховный суд {голоса} признал {закон:в} противоречащим конституции: власть штатов, свобода договора. Программы реформ под угрозой; фермеры и профсоюзы ждут, что ответит правительство. Консервативные газеты называют решение «спасением конституции».',
      options: [
        { id: 'rewrite', label: 'Переписать закон в рамках решения суда', hint: 'Программа медленнее · уважение к суду', outcome: 'rewrite', apply: (x) => { x.growth(-0.001); x.group('rural', -3); x.legit(1); } },
        { id: 'pack', label: 'Расширить состав суда своими судьями', hint: 'Реформы спасены · обвинения в покушении на независимость судов · свои же против', apply: (x) => { x.legit(-5); x.group('specialists', -5); x.group('business', -5); x.set('прошло', x.chance(0.35) ? 1 : 0); }, next: 's2' },
        { id: 'wait', label: 'Ждать: судьи уйдут в отставку', hint: 'Реформы под угрозой · время работает на нас', outcome: 'wait', apply: (x) => { x.later('retire', [300, 700]); } },
      ],
      ai: () => 'wait',
    },
    s2: {
      doc: 'газета', source: '{издание:делов}', title: (x) => (x.num('прошло') ? 'Конгресс расширил состав суда' : 'Конгресс отверг план расширения суда'), delay: [90, 160],
      text: (x) => (x.num('прошло')
        ? 'Конгресс принял закон о новых судьях. Реформы спасены, но противники говорят о конце независимости судов; судьи-ветераны уходят в отставку.'
        : 'Конгресс отверг план: против проголосовала часть правящей партии. Правительство потеряло голоса в палатах; оппозиция торжествует.'),
      onEnter: (x) => { if (x.num('прошло')) { x.setLaw('courts', 'dependent', 0.3); x.group('workers', 4); } else { x.legit(-3); x.setFlag('majority.thin', 1); } x.setFlag('court.conservative', 0); },
      outcome: 'pack',
    },
  },
  later: { retire: (x) => { x.setFlag('court.conservative', 0); x.group('workers', 3); x.news('Судья Верховного суда ушёл в отставку', 'Освободившееся место займёт сторонник реформ; большинство в суде меняется.'); } },
  chronicle: { rewrite: 'Правительство {страна:р} переписало отменённый судом закон.', pack: 'В {страна:п} обсуждали расширение Верховного суда.', wait: 'Правительство {страна:р} ждёт перемен в Верховном суде.' },
};

// ———————————————— Олимпийские игры ————————————————
export const OLYMPICS: StoryDef = {
  id: 'ch.olympics', title: 'Олимпийские игры', kind: 'chain', rubric: 'общество', doc: `${N}внешняя-политика`, once: 'country', public: true,
  chance: (x) => (x.flag('olympics.host') === 1 && !x.atWar() && x.season() !== 'зима' ? 0.25 : 0),
  setup: (x) => { x.set('гости', x.between(120, 180) * 1000); x.set('стран', x.between(45, 50)); },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад организационного комитета', title: 'Игры в {столица:п}: мир приедет смотреть',
      text: (x) => `На игры приедут спортсмены из {число:стран:страна} и около {число:гости:человек} гостей. ${x.law('minorities') === 'discrimination'
        ? 'В Америке и Британии требуют бойкота из-за дискриминационных законов — преследования евреев. Министерство пропаганды предлагает на время игр снять антиеврейские вывески и смягчить тон печати, чтобы гости увидели «спокойную страну».'
        : 'Иностранная печать ждёт праздника; комитет просит денег на стадион и олимпийскую деревню.'}`,
      options: [
        { id: 'facade', label: 'На время игр убрать вывески и смягчить тон', hint: 'Бойкот не состоится · после игр преследования вернутся — мир это заметит', when: (x) => x.law('minorities') === 'discrimination', outcome: 'facade', apply: (x) => { x.reputation(5); x.later('after', [60, 90]); } },
        { id: 'grand', label: 'Пышные игры: стадион, радио, кинохроника', hint: 'Расходы · престиж · гости увидят то, что им покажут', outcome: 'grand', apply: (x) => { x.spend(0.0008, 'infra'); x.legit(3); x.reputation(2); } },
        { id: 'modest', label: 'Скромные игры', hint: 'Дешевле · меньше престижа', outcome: 'modest', apply: (x) => { x.legit(1); } },
      ],
      ai: (x) => (x.law('minorities') === 'discrimination' ? 'facade' : 'grand'),
    },
  },
  later: { after: (x) => { x.reputation(-4); x.news('После игр', 'Иностранные корреспонденты сообщают: вывески вернулись, преследования продолжаются; «спокойная страна» была декорацией.', true); } },
  chronicle: { facade: 'В {столица:п} прошли Олимпийские игры; на время игр власти скрыли преследования.', grand: 'В {столица:п} прошли пышные Олимпийские игры.', modest: 'В {столица:п} прошли Олимпийские игры.' },
};


// ———————————————— Ратификация договора о взаимопомощи ————————————————
export const RATIFY: StoryDef = {
  id: 'ch.ratify', title: 'Договор о взаимопомощи', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, once: 'country', public: true,
  chance: (x) => { const p = x.flag('pact.unratified') as string | undefined; return p && x.s.countries[p]?.exists && x.c.legislature ? 0.3 : 0; },
  setup: (x) => { x.run.roles['партнёр'] = x.flag('pact.unratified') as string; x.setFlag('pact.unratified', ''); },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:делов}', title: 'Палата голосует о договоре с {партнёр:т}',
      text: 'Договор о взаимной помощи с {партнёр:т} подписан, но не ратифицирован. Левые требуют ратификации: «только союз с востока удержит Германию». Правые предупреждают, что договор втянет страну в чужую войну и даст Берлину повод разорвать прежние договоры.',
      options: [
        { id: 'ratify', label: 'Ратифицировать договор', hint: 'Союз в силе · Германия получит повод · правые недовольны', outcome: 'ratified',
          apply: (x) => { const p = x.run.roles['партнёр']; x.treaty('alliance', p); x.opinion(p, 10, true); x.opinion('DEU', -8, true); x.group('business', -3); x.group('workers', 3); x.setFlag('treaty.pretext', 1, 'DEU'); } },
        { id: 'delay', label: 'Отложить голосование', hint: 'Партнёр разочарован · союз не действует', outcome: 'delayed', apply: (x) => { x.opinion(x.run.roles['партнёр'], -6, true); } },
        { id: 'reject', label: 'Отклонить договор', hint: 'Партнёр ищет других союзников · правые довольны', outcome: 'rejected', apply: (x) => { x.opinion(x.run.roles['партнёр'], -15, true); x.group('business', 3); } },
      ],
      ai: (x) => (x.c.regime === 'dem' && x.opinionOf('DEU') < 0 ? 'ratify' : 'delay'),
    },
  },
  chronicle: { ratified: '{страна} ратифицировал{страна:оконч} договор о взаимопомощи с {партнёр:т}.', delayed: '{страна} отложил{страна:оконч} ратификацию договора с {партнёр:т}.', rejected: '{страна} отклонил{страна:оконч} договор с {партнёр:т}.' },
};

// ———————————————— СССР: коллективная безопасность ————————————————
export const COLLECTIVE_SECURITY: StoryDef = {
  id: 'ch.collective_security', title: 'Коллективная безопасность', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 1095,
  chance: (x) => (x.law('property') === 'state' && x.member('league') && x.s.countries.DEU?.exists && x.opinionOf('DEU') < 0 ? 0.1 : 0),
  setup: (x) => { x.set('нарком', x.c.id === 'SOV' ? 'нарком иностранных дел Максим Литвинов' : 'министр иностранных дел'); },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад: {нарком}', title: 'Германия перевооружается: чей союз искать', delay: [20, 90],
      text: 'Германия перевооружается и не скрывает планов на востоке. {нарком} (историческое лицо; его действия в кампании — симуляция) предлагает добиваться договоров о взаимопомощи с Францией, Чехословакией и Великобританией и действовать через Лигу Наций. Часть руководства советует иное: тайно прощупать Берлин через торгового представителя — «соглашение с Германией надёжнее бумаг Лиги».',
      options: [
        { id: 'pacts', label: 'Коллективная безопасность: договоры и Лига', hint: 'Отношения с демократиями + · Германия враждебнее', outcome: 'pacts', apply: (x) => { for (const p of ['FRA', 'CSK', 'GBR']) if (x.s.countries[p]?.exists) x.opinion(p, 6, true); x.opinion('DEU', -5, true); x.reputation(3); } },
        { id: 'probe', label: 'Тайный зондаж Берлина', hint: 'Возможна сделка с Германией · утечка поссорит с демократиями', apply: (x) => { x.opinion('DEU', 4, true); }, next: 's2' },
        { id: 'alone', label: 'Опора на свои силы: армия и промышленность', hint: 'Военный бюджет + · отношения не меняются', outcome: 'alone', apply: (x) => { x.budget('military', 0.006); } },
      ],
      ai: () => 'pacts',
    },
    s2: {
      doc: 'донесение', source: 'Донесение торгового представительства в Берлине', title: 'Берлин отвечает уклончиво', delay: [60, 120],
      text: (x) => (x.s.countries.DEU && (x.s.relations[`DEU>${x.c.id}`]?.opinion ?? 0) > 0
        ? 'В Берлине готовы говорить о торговле и кредитах, а о политике — «когда придёт время». Сделка возможна, но цена — свобода рук Германии на западе.'
        : 'В Берлине отвечают, что политическое соглашение невозможно, пока у власти в Москве коммунисты. Сведения о встречах могут просочиться в Париж.'),
      options: [
        { id: 'trade', label: 'Торговое соглашение и кредит', hint: 'Станки и кредиты · утечка вероятна', outcome: 'trade', apply: (x) => { x.growth(0.002); x.opinion('DEU', 5, true); if (x.chance(0.5)) x.later('leak', [60, 180]); } },
        { id: 'stop', label: 'Свернуть зондаж', hint: 'Ничего не меняется', outcome: 'stopped' },
      ],
      ai: () => 'trade',
    },
  },
  later: { leak: (x) => { x.opinion('FRA', -8, true); x.opinion('GBR', -5, true); x.news('Утечка о переговорах с Берлином', 'Парижская печать сообщает о тайных встречах наших представителей с германскими министрами; в Париже спрашивают, чего стоят договоры о взаимопомощи.'); } },
  chronicle: { pacts: '{страна} добивается коллективной безопасности: договоров о взаимопомощи и действий через Лигу Наций.', trade: '{страна} заключил{страна:оконч} торговое соглашение с Германией после тайного зондажа.', stopped: '', alone: '{страна} делает ставку на собственную армию.' },
};

// ———————————————— 20. Тайные переговоры ————————————————
function secretPartner(x: StoryCtx): string | undefined {
  if (x.c.regime === 'dem') return undefined;
  const enemy = x.c.ai.rivals.find((r) => x.s.countries[r]?.laws.property === 'state');
  if (!enemy) return undefined;
  return Object.values(x.s.countries).filter((k) => k.exists && !k.faction && !k.overlord && k.id !== x.c.id && k.regime !== 'dem' && k.ai.rivals.includes(enemy) && k.eco.gdp > x.gdp() * 0.3
    && !x.s.treaties.some((t) => t.status === 'in_force' && ['alliance', 'nap'].includes(t.type) && t.parties.includes(k.id) && t.parties.includes(x.c.id)))
    .sort((a, b) => b.eco.gdp - a.eco.gdp)[0]?.id;
}
export const SECRET_TALKS: StoryDef = {
  id: 'ch.secret_talks', title: 'Тайные переговоры', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 1460, public: true,
  chance: (x) => (x.c.ai.aggression > 0.4 && secretPartner(x) ? 0.06 : 0),
  setup: (x) => {
    const p = secretPartner(x);
    if (!p) return false;
    x.run.roles['партнёр'] = p;
    x.run.roles['противник'] = x.c.ai.rivals.find((r) => x.s.countries[r]?.laws.property === 'state' && x.s.countries[p].ai.rivals.includes(r))!;
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'донесение', source: 'Донесение посольства в {столица:партнёр:п}', title: 'Зондаж: соглашение с {партнёр:т}', delay: [30, 120],
      text: 'Военный атташе в {столица:партнёр:п} передаёт: в {партнёр:п} готовы к соглашению против Коммунистического интернационала. Открытая часть — обмен сведениями о коммунистической деятельности; закрытое приложение — обязательство не помогать {противник:д}, если тот нападёт на одну из сторон.',
      options: [
        { id: 'both', label: 'Подписать открытое соглашение и секретное приложение', hint: 'Партнёр против общего противника · {противник} враждебен · утечка ударит по репутации', outcome: 'signed',
          apply: (x) => { const p = x.run.roles['партнёр']; x.treaty('nap', p, 5); x.opinion(p, 12, true); x.opinion(x.run.roles['противник'], -10, true); x.setWorldFlag('anticomintern', 1); if (x.chance(0.5)) x.later('leak', [90, 360]); } },
        { id: 'public', label: 'Только открытое соглашение', hint: 'Пропаганда без обязательств', outcome: 'public', apply: (x) => { x.opinion(x.run.roles['партнёр'], 6, true); x.opinion(x.run.roles['противник'], -5, true); } },
        { id: 'decline', label: 'Отказаться', hint: 'Свобода рук', outcome: 'declined', apply: (x) => { x.opinion(x.run.roles['партнёр'], -4, true); } },
      ],
      ai: () => 'both',
    },
  },
  later: { leak: (x) => { x.reputation(-3); x.opinion(x.run.roles['противник'], -6, true); x.news('Секретное приложение стало известно', 'Разведка противника добыла текст закрытого приложения к соглашению; его пересказывают иностранные газеты.', true); } },
  chronicle: { signed: '{страна} и {партнёр} подписали соглашение против Коминтерна с секретным приложением.', public: '{страна} и {партнёр} подписали соглашение против Коминтерна.', declined: '' },
};

export const POWERS_1936: StoryDef[] = [CARETAKER, UNDER_SANCTIONS, FREE_CITY, COURT, OLYMPICS, RATIFY, COLLECTIVE_SECURITY, SECRET_TALKS];
