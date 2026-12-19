/**
 * Исторический каркас 1936 г.: внутренняя политика и экономика держав (docs/eras/1936/STORIES.md, цепочки 2, 3, 4, 9, 10
 * и сюжеты СССР и Польши). Условия — от состояния кампании и флагов старта (`STORY_FLAGS_1936` в world.ts):
 * при историческом старте они ведут к историческим развилкам, но исход решает игрок или ИИ.
 * Исторические лица в сюжетах действуют в симуляции (правило 8): их решения — не факт, а возможность.
 */
import type { StoryDef, StoryCtx } from '../../types';
import type { GroupId } from '../../../../core/content';
import { parliamentary, deficitShare, polarization, fictional, newPremier, roundPeople, regionAway, greatPowers, civilWarOf } from './lib';
import { coup } from '../../../../core/systems/events';

const N = 'STORIES.md#';
type Side = 'left' | 'center' | 'right';

// ———————————————— 2. Выборы массовых партий ————————————————
/** Блоки на выборах: левые, центр, правые, и сторона правящей коалиции на 1 января 1936 г. */
const BLOCS: Record<string, { left: string; center: string; right: string; ruling: Side }> = {
  FRA: { left: 'Народный фронт', center: 'Радикальная партия и центр', right: 'Национальный фронт', ruling: 'center' },
  GBR: { left: 'Лейбористская партия', center: 'Либеральная партия', right: 'Консервативная партия', ruling: 'right' },
  // Испания: большинство в распущенных кортесах — правые и радикалы (СЭДА и Радикальная партия, 1933–1935)
  ESP: { left: 'Народный фронт', center: 'партии центра', right: 'Национальный блок правых', ruling: 'right' },
  USA: { left: 'Демократическая партия', center: 'независимые кандидаты', right: 'Республиканская партия', ruling: 'left' },
  BEL: { left: 'Рабочая партия', center: 'Католическая партия', right: 'рексисты', ruling: 'center' },
  NLD: { left: 'Социал-демократическая рабочая партия', center: 'Католическая партия', right: 'Антиреволюционная партия', ruling: 'right' },
  CSK: { left: 'социал-демократы', center: 'Аграрная партия', right: 'Судетско-немецкая партия', ruling: 'center' },
  SWE: { left: 'Социал-демократическая партия', center: 'Крестьянский союз', right: 'Правая партия', ruling: 'left' },
  NOR: { left: 'Рабочая партия', center: 'Крестьянская партия', right: 'Хёйре', ruling: 'left' },
  JPN: { left: 'Социальная массовая партия', center: 'Минсэйто', right: 'Сэйюкай', ruling: 'center' },
  FIN: { left: 'социал-демократы', center: 'Аграрный союз', right: 'Национальная коалиция', ruling: 'center' },
};
const bloc = (x: StoryCtx, side: Side) => (BLOCS[x.c.id]?.[side] ?? (side === 'left' ? 'левые партии' : side === 'right' ? 'правые партии' : 'партии центра'));
const rulingSide = (x: StoryCtx): Side => (x.flag('ruling.side') as Side | undefined) ?? BLOCS[x.c.id]?.ruling ?? 'center';
const LEFT_GROUPS: GroupId[] = ['workers', 'youth', 'specialists'];
const RIGHT_GROUPS: GroupId[] = ['business', 'clergy', 'rural', 'security', 'officials'];
function discontent(x: StoryCtx, ids: GroupId[]): number {
  return x.c.groups.filter((g) => ids.includes(g.id as GroupId)).reduce((a, g) => a + g.influence * Math.max(0, 62 - g.approval) * (1 + g.radical), 0);
}
/** Кто бросает вызов правящим: противоположный блок, для центра — более недовольная сторона (единый список левых весит больше). */
function challenger(x: StoryCtx): Side {
  const r = rulingSide(x);
  if (r === 'left') return 'right';
  if (r === 'right') return 'left';
  // Единый фронт левых — главный соперник центра, пока он существует
  if (x.flag('left.alliance') === 1) return 'left';
  return discontent(x, LEFT_GROUPS) >= discontent(x, RIGHT_GROUPS) ? 'left' : 'right';
}
const swing = (x: StoryCtx, d: number) => { x.c.flags.electionSwing = (x.c.flags.electionSwing ?? 0) + d; };

export const ELECTIONS: StoryDef = {
  id: 'ch.elections', title: 'Выборы массовых партий', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, cooldown: 300, public: true, priority: true,
  chance: (x) => {
    const d = x.daysToElection();
    if (d === null || !x.c.legislature || x.law('elections') === 'none') return 0;
    return d > 5 && d < 80 ? 0.9 : 0;
  },
  setup: (x) => {
    // Левые договариваются о едином списке, если общество расколото (как Народный фронт во Франции в 1935 г.)
    if (x.flag('left.alliance') !== 1 && rulingSide(x) !== 'left' && polarization(x.c) > 0.11 && x.chance(0.9)) x.setFlag('left.alliance', 1);
    const ch = challenger(x);
    // Единый список левых при мажоритарной системе собирает голоса, которые раньше дробились между партиями
    if (ch === 'left' && x.flag('left.alliance') === 1) swing(x, -18);
    // В расколотом обществе избиратели уходят от правящих к флангам
    swing(x, -Math.max(0, polarization(x.c) - 0.1) * 100);
    x.set('правящие', bloc(x, rulingSide(x))); x.set('соперник', bloc(x, ch)); x.set('сторона', ch);
    x.set('город', x.bigCity());
    x.set('митинг', roundPeople(x.c.demo.total * (0.0015 + x.rand() * 0.002)));
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:делов}', title: 'Предвыборная кампания началась',
      text: (x) => `До выборов меньше трёх месяцев. Правящий блок ({правящие}) идёт на выборы с отчётом о работе кабинета. Главный соперник — {соперник}: на митинг в {город:п} пришли {число:митинг:человек}.${x.flag('left.alliance') === 1 ? ' Левые партии выставляют единые списки — голоса их сторонников больше не дробятся.' : ''}`,
      options: [
        { id: 'promise', label: 'Щедрые обещания избирателям', hint: 'Больше голосов · обещания придётся выполнять · расходы', apply: (x) => { swing(x, 4); x.later('promises', [180, 300]); } },
        { id: 'alliance', label: 'Союз с партиями центра', hint: 'Больше голосов · партнёры потребуют министерств', apply: (x) => { swing(x, 3); x.setFlag('majority.thin', 1); } },
        { id: 'ban', label: 'Запретить партию соперника', hint: 'Соперник выбывает · −легитимность · радикализация его сторонников', when: (x) => x.c.regime !== 'dem' || x.law('emergency') !== 'none',
          apply: (x) => { swing(x, 9); x.legit(-8); x.reputation(-4); for (const g of x.c.groups) g.radical = Math.min(1, g.radical + 0.05); x.setFlag('party.banned', 1); } },
        { id: 'clean', label: 'Честная кампания', hint: '+легитимность · исход решают избиратели', apply: (x) => { x.legit(2); } },
      ],
      next: (x) => (polarization(x.c) > 0.1 && x.chance(0.6) ? 'clash' : 'vote'),
      ai: (x) => (x.c.regime !== 'dem' ? 'ban' : x.c.stability < 55 ? 'promise' : x.chance(0.5) ? 'clean' : 'alliance'),
    },
    clash: {
      doc: 'хроника', source: 'Хроника · донесение полиции', title: 'Столкновения сторонников партий в {город:п}', delay: [10, 25],
      text: 'Колонны сторонников соперничающих партий встретились на площади. Полиция сообщает о {число:погибли:погибший} и {число:ранены:раненый}. Обе стороны обвиняют друг друга; партийные отряды охраны обещают «ответить».',
      onEnter: (x) => { x.set('погибли', x.between(1, 9)); x.set('ранены', x.between(20, 160)); x.stab(-2); },
      options: [
        { id: 'ban_marches', label: 'Запретить шествия до выборов', hint: 'Спокойнее · кампании труднее · −1 к голосам', apply: (x) => { swing(x, -1); x.stab(2); } },
        { id: 'disarm', label: 'Распустить партийные отряды', hint: 'Обе стороны недовольны · меньше насилия впредь', apply: (x) => { for (const g of x.c.groups) g.radical = Math.max(0, g.radical - 0.03); x.group('youth', -3); } },
        { id: 'blame', label: 'Обвинить соперника в насилии', hint: '+голоса · поляризация растёт', apply: (x) => { swing(x, 2); for (const g of x.c.groups) g.radical = Math.min(1, g.radical + 0.03); } },
      ],
      next: 'vote',
      ai: (x) => (x.c.regime === 'dem' ? 'ban_marches' : 'blame'),
    },
    vote: {
      doc: 'газета', source: '{издание:агент}',
      title: (x) => (x.c.flags.electionWon === 1 ? 'Выборы: правящий блок сохранил большинство' : 'Выборы: {соперник} побеждает'),
      text: (x) => (x.c.flags.electionWon === 1
        ? 'Правящий блок ({правящие}) получил около {процент:итог} голосов и сохранил большинство в палате. Соперники ({соперник}) говорят о «нечестной кампании», но итоги признают.'
        : 'Блок «{соперник}» получил большинство: у правящих — лишь {процент:итог} голосов. Победители формируют новое правительство и обещают выполнить программу.'),
      when: (x) => (x.c.flags.electionDay ?? 0) >= x.run.started, wait: 160,
      onEnter: (x) => {
        x.set('итог', (x.c.flags.electionResult ?? 50) / 100);
        if (x.c.flags.electionWon === 1) { x.setFlag('majority.thin', (x.c.flags.electionResult ?? 50) < 52 ? 1 : 0); return; }
        const side = x.v('сторона') as Side;
        x.setFlag('ruling.side', side);
        x.setFlag(side === 'left' ? 'left.won' : 'right.won', 1);
        x.setFlag(side === 'left' ? 'right.won' : 'left.won', 0);
        const p = newPremier(x, side, true);
        if (p) x.setRuler(p);
        if (side === 'left') x.setFlag('strike.wave', 1);
      },
      options: [
        { id: 'program', label: 'Полная программа победителей', hint: (x) => (x.v('сторона') === 'left' ? 'Социальные законы и прибавки · рабочие + · крупные собственники −' : 'Экономия и порядок · крупные собственники + · рабочие −'), when: (x) => x.c.flags.electionWon !== 1, outcome: 'changed',
          apply: (x) => {
            if (x.v('сторона') === 'left') { x.budget('social', 0.006); x.group('workers', 10); x.group('business', -8); x.setLaw('labor', 'protective', 0.2); x.inflation(0.008); }
            else { x.budget('social', -0.004); x.group('business', 8); x.group('workers', -8); x.group('clergy', 4); }
          } },
        { id: 'moderate', label: 'Умеренная программа с центром', hint: 'Меньше перемен · победители разочарованы', when: (x) => x.c.flags.electionWon !== 1, outcome: 'changed',
          apply: (x) => { x.group(x.v('сторона') === 'left' ? 'workers' : 'business', 3); x.stab(2); } },
      ],
      outcome: 'kept',
      ai: (x) => (polarization(x.c) > 0.12 ? 'program' : 'moderate'),
    },
  },
  later: {
    promises: (x) => { if (x.c.eco.budget.social < 0.02 || x.chance(0.4)) { x.legit(-3); x.group('workers', -3); x.news('Обещания кампании не выполнены', 'Оппозиционная печать сравнивает предвыборные речи с бюджетом: обещанных прибавок и пособий нет.'); } },
  },
  chronicle: {
    kept: 'Выборы в {страна:п}: правящий блок ({правящие}) сохранил большинство.',
    changed: 'Выборы в {страна:п} выиграл блок «{соперник}»; сформировано новое правительство.',
  },
};

// ———————————————— 3. Поляризация и гражданская война ————————————————
const CONSPIRATOR: Record<string, string> = { ESP: 'генерал Эмилио Мола' };
export const POLARIZATION: StoryDef = {
  id: 'ch.polarization', title: 'Поляризация и гражданская война', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, cooldown: 1460, public: true, priority: true,
  chance: (x) => {
    if (x.c.demo.total < 3e6 || civilWarOf(x, x.c.id)) return 0;
    const won = x.flag('left.won') === 1 || x.flag('right.won') === 1;
    if (!won || x.approval('security') > 50) return 0;
    return polarization(x.c) > 0.11 ? 0.25 : polarization(x.c) > 0.09 && x.c.stability < 50 ? 0.08 : 0;
  },
  setup: (x) => {
    const left = x.flag('left.won') === 1;
    x.set('город', x.capitalCity()); x.set('правые', left ? 'правых' : 'левых'); x.set('власть', left ? 'левое правительство' : 'правое правительство');
    x.set('жертва', left ? 'депутат правой оппозиции' : 'лидер профсоюза');
    x.set('генерал', CONSPIRATOR[x.c.id] ?? `генерал ${fictional(x)}`);
    x.set('пометка', CONSPIRATOR[x.c.id] ? 'историческое лицо; его действия в кампании — симуляция' : 'персонаж вымышленный');
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:оппоз}', title: 'Политическое убийство в {город:п}', delay: [20, 60],
      text: 'Ночью в {город:п} убит {жертва}. Сторонники {правые} обвиняют правительство в попустительстве и выходят на улицы; в провинции жгут партийные клубы, на сёлах захватывают землю. Офицеры в гарнизонах открыто говорят, что «так дальше продолжаться не может».',
      onEnter: (x) => { x.stab(-4); x.unrest(0.03); },
      options: [
        { id: 'amnesty', label: 'Компромисс: разоружить отряды обеих сторон', hint: 'Напряжение спадает · радикалы недовольны · заговор слабеет', apply: (x) => { for (const g of x.c.groups) g.radical = Math.max(0, g.radical - 0.06); x.group('youth', -4); x.group('workers', -3); }, next: (x) => (polarization(x.c) > 0.12 ? 's2' : null), outcome: 'calmed' },
        { id: 'emergency', label: 'Ввести чрезвычайное положение', hint: 'Порядок на время · −легитимность · заговорщики готовятся тише', apply: (x) => { x.setLaw('emergency', 'partial', 1); x.legit(-4); x.stab(3); }, next: 's2' },
        { id: 'arm', label: 'Опереться на партийные отряды сторонников', hint: 'Сторонники вооружаются · армия возмущена · заговор ускоряется', apply: (x) => { x.group('security', -10); for (const g of x.c.groups) g.radical = Math.min(1, g.radical + 0.06); x.setFlag('militias', 1); }, next: 's2' },
        { id: 'court', label: 'Расследование и суд', hint: 'Медленно · доверие к судам растёт', apply: (x) => { x.legit(2); }, next: 's2' },
      ],
      ai: (x) => (x.c.regime === 'dem' ? 'court' : 'emergency'),
    },
    s2: {
      doc: 'донесение', source: 'Донесение разведки · уверенность: оценка', title: 'Заговор в гарнизонах', delay: [20, 50],
      text: 'По сведениям разведки, {генерал} ({пометка}) рассылает гарнизонам инструкции: выступить одновременно в провинциях и взять под контроль города и узлы связи. В списках — командиры {число:дивизии:дивизия}. Заговорщики рассчитывают на помощь из-за границы.',
      onEnter: (x) => x.set('дивизии', x.between(4, 12)),
      options: [
        { id: 'arrest', label: 'Арестовать генералов-заговорщиков', hint: 'Если армия подчинится — заговор сорван · если нет — мятеж раньше', apply: (x) => { x.set('сорван', x.chance(0.3 + x.approval('security') / 150) ? 1 : 0); x.group('security', -6); }, next: (x) => (x.num('сорван') ? null : 's3'), outcome: 'foiled' },
        { id: 'transfer', label: 'Перевести генералов в дальние гарнизоны', hint: 'Мятеж слабее · заговор не прекращается', apply: (x) => { x.set('ослаблен', 1); }, next: 's3' },
        { id: 'concede', label: 'Уступки армии: бюджет и командование', hint: 'Армия успокаивается · сторонники правительства недовольны', apply: (x) => { x.budget('military', 0.006); x.group('security', 14); x.group('workers', -6); }, next: (x) => (x.approval('security') > 50 ? null : 's3'), outcome: 'appeased' },
        { id: 'ignore', label: 'Считать слухами', hint: 'Ничего не меняется', next: 's3' },
      ],
      ai: (x) => (x.approval('security') > 35 ? 'arrest' : 'transfer'),
    },
    s3: {
      doc: 'телеграмма', source: '{издание:агент}', title: 'Военный мятеж', delay: [15, 40], urgent: true,
      text: 'Гарнизоны в провинциях восстали против правительства. Мятежники держат {число:провинции:провинция} с населением около {число:население:человек}. В {город:п} правительство собирает верные части; профсоюзы требуют оружия. Страна раскололась.',
      onEnter: (x) => {
        const share = Math.min(0.5, Math.max(0.2, (60 - x.approval('security')) / 100 + 0.12 - (x.num('ослаблен') ? 0.08 : 0)));
        const provs = regionAway(x, share);
        x.set('провинции', provs.length); x.set('население', roundPeople(provs.reduce((a, p) => a + x.s.provinces[p].pop, 0)));
        const id = x.revolt(provs, x.c.id === 'ESP' ? 'Националисты (мятежные генералы)' : `Военная хунта: ${x.c.name}`, 0.012);
        if (id) {
          x.run.roles['мятежники'] = id;
          x.armyShock(0.8, 0.85);
          x.setFlag('civilwar', 1);
          for (const p of greatPowers(x)) if (p !== x.c.id) x.start('ch.intervention', p, { 'страна_войны': x.c.id, 'мятежники': id });
        }
      },
      options: [
        { id: 'arm_people', label: 'Раздать оружие профсоюзам и партиям', hint: 'Мятеж в городах подавлен быстрее · власть на местах у комитетов · насилие с обеих сторон', apply: (x) => { x.mobilize(0.15); x.group('workers', 8); x.group('business', -12); x.group('clergy', -10); x.stab(-6); } },
        { id: 'army', label: 'Опора на верные части и мобилизация', hint: 'Медленнее · порядок в тылу', apply: (x) => { x.mobilize(0.1); x.spend(0.004, 'military'); } },
        { id: 'talks', label: 'Предложить мятежникам переговоры', hint: 'Редко удаётся · свои сторонники обвинят в слабости', apply: (x) => { const r = x.run.roles['мятежники']; if (r && x.chance(0.2)) { x.peace(r); return 'Мятежники согласились на перемирие.'; } x.group('workers', -6); return 'Мятежники отвергли переговоры.'; } },
        { id: 'help', label: 'Просить помощи у других держав', hint: 'Оружие в долг или за золото · вмешательство держав', apply: (x) => { x.setFlag('civilwar.ask', 1); x.reputation(1); } },
      ],
      outcome: 'war',
      ai: (x) => (x.c.regime === 'dem' ? 'army' : 'arm_people'),
    },
  },
  chronicle: {
    war: 'В {страна:п} началась гражданская война: восстали гарнизоны в провинциях.',
    foiled: 'В {страна:п} сорван военный заговор.',
    appeased: 'Правительство {страна:р} уступило армии; заговор отложен.',
    calmed: 'В {страна:п} удалось остановить волну политического насилия.',
  },
};

// ———————————————— 4. Военный заговор ————————————————
const PLOTTERS: Record<string, string> = { JPN: 'молодые офицеры фракции «Императорского пути»' };
export const ARMY_PLOT: StoryDef = {
  id: 'ch.army_plot', title: 'Военный заговор', kind: 'chain', rubric: 'армия', doc: `${N}внутренняя-политика`, cooldown: 1460, public: true, priority: true,
  chance: (x) => {
    if (x.law('constitution') === 'junta' || civilWarOf(x, x.c.id)) return 0;
    if (x.flag('army.factions') === 1) return 0.3;
    const a = x.approval('security');
    return x.c.regime !== 'dem' && a < 32 ? ((32 - a) / 32) * 0.06 : x.c.legitimacy < 35 && a < 40 ? 0.02 : 0;
  },
  setup: (x) => { x.set('офицеры', PLOTTERS[x.c.id] ?? 'офицеры столичного гарнизона'); x.set('полки', x.between(2, 4)); x.set('солдаты', roundPeople(x.between(1200, 2500))); },
  first: 's1',
  stages: {
    s1: {
      doc: 'донесение', source: 'Донесение военной полиции · уверенность: оценка', title: 'Офицеры готовят выступление',
      text: 'Военная полиция докладывает: {офицеры} собираются на квартирах и говорят о «восстановлении» власти армии и «очищении» правительства от продажных министров. У них есть списки — министры, банкиры, придворные советники. Заговорщики рассчитывают на {число:полки:батальон} столичного гарнизона.',
      options: [
        { id: 'transfer', label: 'Отправить их полки из столицы', hint: 'Угроза уходит из столицы · заговорщики могут ускориться', apply: (x) => { x.set('спешка', 1); }, next: (x) => (x.chance(0.6) ? 's2' : null), outcome: 'dispersed' },
        { id: 'arrest', label: 'Арестовать зачинщиков', hint: 'Если генералы поддержат — заговор сорван · недовольство армии', apply: (x) => { x.group('security', -6); }, next: (x) => (x.chance(0.6) ? null : 's2'), outcome: 'foiled' },
        { id: 'concede', label: 'Уступить армии', hint: 'Военный бюджет + · армия влиятельнее · заговор отложен', outcome: 'appeased', apply: (x) => { x.budget('military', 0.006); x.group('security', 12); x.setFlag('army.factions', 0); } },
        { id: 'ignore', label: 'Не реагировать', hint: 'Выступление вероятно', next: 's2' },
      ],
      ai: (x) => (x.c.id === 'JPN' ? 'transfer' : x.c.eco.treasury > 0 ? 'concede' : 'arrest'),
    },
    s2: {
      doc: 'телеграмма', source: '{издание:агент}', title: 'Мятеж в {столица:п}', delay: [10, 40], urgent: true,
      text: 'На рассвете {число:солдаты:солдат} под командой заговорщиков ({офицеры}) заняли правительственный квартал, военное министерство и полицейское управление. Несколько членов правительства убиты или ранены; глава правительства ({лицо:глава_правительства}) скрылся. Мятежники требуют «правительства армии». Командование гарнизона медлит.',
      onEnter: (x) => { x.stab(-8); x.legit(-4); },
      options: [
        { id: 'suppress', label: 'Объявить их мятежниками и окружить войсками', hint: 'Мятеж подавлен за дни · армия добивается влияния и денег', outcome: 'suppressed',
          apply: (x) => { x.budget('military', 0.008); x.group('security', 6); x.setFlag('army.factions', 0); x.setFlag('army.influence', 1); const p = newPremier(x, 'center', true); if (p) x.setRuler(p); return p ? `Мятеж подавлен. Кабинет ушёл в отставку; новое правительство возглавил ${p}, военные требуют программы перевооружения.` : 'Мятеж подавлен; военные требуют программы перевооружения.'; } },
        { id: 'head', label: 'Обратиться к главе государства', hint: 'Приказ сложить оружие · +легитимность · армия влиятельнее', when: (x) => x.law('constitution') === 'constmon', outcome: 'suppressed',
          apply: (x) => { x.legit(6); x.budget('military', 0.006); x.setFlag('army.factions', 0); x.setFlag('army.influence', 1); const p = newPremier(x, 'center', true); if (p) x.setRuler(p); } },
        { id: 'accept', label: 'Принять требования мятежников', hint: 'Власть переходит к военным · демократии осуждают', outcome: 'coup', apply: (x) => coup(x.s, x.c) },
      ],
      ai: (x) => (x.law('constitution') === 'constmon' ? 'head' : x.approval('security') > 40 ? 'suppress' : 'accept'),
    },
  },
  chronicle: {
    suppressed: 'В {страна:п} подавлен мятеж офицеров; армия добилась большего влияния на правительство.',
    foiled: 'В {страна:п} арестованы офицеры-заговорщики.',
    appeased: 'Правительство {страна:р} уступило требованиям армии.',
    dispersed: 'Заговорщики в армии {страна:р} разосланы по дальним гарнизонам.',
    coup: 'Военный переворот в {страна:п}.',
  },
};

// ———————————————— 9. Валютный кризис ————————————————
export const CURRENCY: StoryDef = {
  id: 'ch.currency', title: 'Валютный кризис', kind: 'chain', rubric: 'экономика', doc: `${N}экономика`, cooldown: 1095,
  chance: (x) => {
    if (x.law('capital') !== 'open' && !x.member('gold_bloc')) return 0;
    let p = 0;
    if (x.member('gold_bloc')) p += 0.03;
    if (deficitShare(x.c) > 0.08) p += 0.04;
    if (x.flag('left.won') === 1) p += 0.12;
    if (x.c.eco.unemployment > 0.1) p += 0.02;
    return p;
  },
  setup: (x) => { x.set('отток', 0.08 + x.rand() * 0.12); x.set('банк', 'центральный банк'); },
  first: 's1',
  stages: {
    s1: {
      doc: 'бюллетень', source: '{издание:делов}', title: 'Золото уходит из страны',
      text: 'За квартал золотой запас сократился на {процент:отток}. Вкладчики переводят сбережения в Лондон и Нью-Йорк, биржевики играют на понижение валюты. Держаться за золотой паритет можно только ценой новых сокращений бюджета и зарплат — экономика при этом не растёт.',
      onEnter: (x) => { x.c.eco.reserves = Math.max(0, x.c.eco.reserves * (1 - x.num('отток'))); },
      options: [
        { id: 'devalue', label: 'Девальвация и выход из золотого блока', hint: 'Экспорт и рост оживают · цены растут · вкладчики теряют', outcome: 'devalued',
          apply: (x) => { x.setLaw('capital', 'partial', 1); x.leaveOrg('gold_bloc'); x.growth(0.012); x.inflation(0.025); x.group('business', 5); x.group('pensioners', -6); x.setFlag('devalued', 1); x.later('tripartite', [60, 150]); return 'Валюта девальвирована; золотой паритет отменён.'; } },
        { id: 'controls', label: 'Валютный контроль', hint: 'Отток остановлен · торговля через разрешения · деловые круги недовольны', outcome: 'controls',
          apply: (x) => { x.setLaw('capital', 'controls', 0.6); x.group('business', -8); x.growth(-0.003); } },
        { id: 'austerity', label: 'Держать паритет: сократить расходы', hint: 'Дефляция: безработица и недовольство · вопрос вернётся', apply: (x) => { x.budget('social', -0.004); x.budget('admin', -0.002); x.growth(-0.006); x.unemployment(0.01); x.group('workers', -8); x.group('officials', -6); }, next: 's2' },
      ],
      ai: (x) => (x.c.eco.unemployment > 0.08 || x.flag('left.won') === 1 ? 'devalue' : 'austerity'),
    },
    s2: {
      doc: 'бюллетень', source: '{издание:делов}', title: 'Новая волна бегства капитала', delay: [90, 160],
      text: 'Экономия не остановила отток: золото продолжает уходить, а безработных стало больше. Банкиры советуют девальвацию «пока не поздно», профсоюзы — валютный контроль.',
      options: [
        { id: 'devalue', label: 'Девальвация', hint: 'Рост оживает · цены растут', outcome: 'devalued', apply: (x) => { x.setLaw('capital', 'partial', 1); x.leaveOrg('gold_bloc'); x.growth(0.01); x.inflation(0.02); x.setFlag('devalued', 1); x.later('tripartite', [60, 150]); } },
        { id: 'controls', label: 'Валютный контроль', hint: 'Отток остановлен · торговля сжимается', outcome: 'controls', apply: (x) => { x.setLaw('capital', 'controls', 0.6); x.group('business', -8); } },
      ],
      ai: () => 'devalue',
    },
  },
  later: {
    tripartite: (x) => {
      const partners = ['GBR', 'USA', 'FRA'].filter((p) => p !== x.c.id && x.s.countries[p]?.exists);
      if (!partners.length) return;
      for (const p of partners) x.opinion(p, 4, true);
      x.growth(0.002);
      x.news('Соглашение о стабилизации валют', `${x.c.name} договорилась с ${partners.map((p) => x.s.countries[p].name).join(' и ')} не устраивать «войну девальваций» и поддерживать курсы.`);
    },
  },
  chronicle: { devalued: '{страна} девальвировал{страна:оконч} валюту и отказал{страна:оконч_ся} от золотого паритета.', controls: 'В {страна:п} введён валютный контроль.' },
};

// ———————————————— 10. Дефицит сырья при перевооружении ————————————————
const ECONOMY_MINISTER: Record<string, string> = { DEU: 'министр экономики и президент Рейхсбанка Ялмар Шахт' };
export const RAW_MATERIALS: StoryDef = {
  id: 'ch.raw_materials', title: 'Пушки или масло', kind: 'chain', rubric: 'экономика', doc: `${N}экономика`, cooldown: 1095,
  chance: (x) => {
    if (x.c.eco.budget.military < 0.07) return 0;
    const reserveShort = x.c.eco.reserves < x.c.eco.gdp * 0.01;
    return (x.flag('rearm.fast') === 1 ? 0.15 : 0) + (reserveShort ? 0.04 : 0);
  },
  setup: (x) => { x.set('министр', ECONOMY_MINISTER[x.c.id] ?? 'министр экономики'); x.set('заказы', 0.2 + x.rand() * 0.25); x.set('военные', x.c.eco.budget.military); },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад: {министр}', title: 'Валюты не хватает на сырьё', delay: [30, 90],
      text: 'На армию идёт {процент:военные} выпуска, и военные заказы растут быстрее, чем валютные поступления. Заводы ждут каучука, меди, нефти и марганцевой руды: из-за нехватки сырья {процент:заказы} заказов не выполнены в срок. Импорт продовольствия и сырья для армии теперь соперничают за одну и ту же валюту.',
      options: [
        { id: 'autarky', label: 'План самообеспечения: синтетика и своя руда', hint: 'Большие вложения · дорогое сырьё · меньше зависимости от импорта', outcome: 'autarky',
          apply: (x) => { x.setLaw('trade', 'autarky', 0.3); x.spend(0.006, 'infra'); x.growth(-0.003); x.group('business', -3); x.setFlag('autarky.plan', 1); x.later('synthetic', [300, 500]); x.setFlag('rearm.fast', 0); return 'Принят план самообеспечения: заводы синтетического каучука и топлива, разработка бедных руд.'; } },
        { id: 'clearing', label: 'Клиринговые сделки: машины за зерно и руду', hint: 'Сырьё без валюты · аграрные страны в зависимости от нас · валютный контроль', outcome: 'clearing',
          apply: (x) => { x.setLaw('capital', 'controls', 0.5); x.growth(0.002); for (const n of x.neighbors()) if (x.s.countries[n].eco.gdp < x.gdp() * 0.3) x.opinion(n, 3, true); x.setFlag('rearm.fast', 0); } },
        { id: 'credit', label: 'Платить скрытыми долгами', hint: 'Заказы идут · инфляция и долги растут · вопрос вернётся', apply: (x) => { x.inflation(0.01); x.later('debts', [200, 320]); }, next: 's2' },
        { id: 'slow', label: 'Замедлить перевооружение', hint: 'Сырьё для потребителей · армия и силовики недовольны', outcome: 'slowed', apply: (x) => { x.budget('military', -0.012); x.group('security', -12); x.group('workers', 4); x.setFlag('rearm.fast', 0); } },
      ],
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'autarky' : x.c.regime === 'aut' ? 'clearing' : 'slow'),
    },
    s2: {
      doc: 'сводка', source: 'Сводка: {министр}', title: 'Пушки или масло', delay: [120, 200],
      text: 'Валютные резервы почти исчерпаны. Либо мы урезаем ввоз продовольствия и тканей — очереди за маслом и мясом уже видны в городах, — либо сокращаем ввоз сырья для военных заводов.',
      options: [
        { id: 'guns', label: 'Пушки: урезать потребительский импорт', hint: 'Программа идёт · рабочие и крестьяне недовольны · нормирование', outcome: 'guns', apply: (x) => { x.group('workers', -8); x.group('rural', -4); x.inflation(0.006); x.setFlag('rationing', 1); } },
        { id: 'butter', label: 'Масло: вернуть ввоз продовольствия', hint: 'Армия получит меньше', outcome: 'butter', apply: (x) => { x.budget('military', -0.006); x.group('workers', 4); x.group('security', -6); } },
        { id: 'plan', label: 'Перейти к плану самообеспечения', hint: 'Дорогая синтетика · меньше импорта', outcome: 'autarky', apply: (x) => { x.setLaw('trade', 'autarky', 0.3); x.spend(0.005, 'infra'); x.setFlag('autarky.plan', 1); x.later('synthetic', [300, 500]); } },
      ],
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'plan' : 'butter'),
    },
  },
  later: {
    synthetic: (x) => { x.growth(0.003); x.news('Первые заводы синтетики', 'Пущены заводы синтетического каучука и топлива. Их продукция дороже ввозной, но не требует валюты.'); },
    debts: (x) => { x.inflation(0.008); x.news('Скрытые долги всплывают', 'Векселя, которыми оплачивали военные заказы, предъявлены к погашению; банки требуют денег, цены растут.'); },
  },
  chronicle: {
    autarky: '{страна} перешл{страна:оконч} к плану самообеспечения сырьём.',
    clearing: '{страна} расплачивается за сырьё клиринговыми сделками.',
    slowed: '{страна} замедлил{страна:оконч} перевооружение из-за нехватки сырья.',
    guns: 'В {страна:п} урезан ввоз продовольствия ради военных заказов.',
    butter: 'В {страна:п} часть валюты возвращена на ввоз продовольствия.',
  },
};

// ———————————————— СССР: стахановское движение ————————————————
export const STAKHANOV: StoryDef = {
  id: 'ch.stakhanov', title: 'Рекордсмены и нормы', kind: 'chain', rubric: 'экономика', doc: `${N}экономика`, cooldown: 1460,
  chance: (x) => (x.law('property') !== 'state' ? 0 : x.flag('stakhanov') === 1 ? 0.25 : 0.01),
  setup: (x) => { x.set('рекорд', x.between(9, 14)); x.set('рост', 0.1 + x.rand() * 0.15); x.setFlag('stakhanov', 0); },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:правит}', title: 'Рекорд выработки: норма перекрыта в {рекорд} раз',
      text: 'Забойщик донбасской шахты за смену выдал угля в {рекорд} раз больше нормы. Печать называет рекордсменов примером; наркомат предлагает пересмотреть нормы выработки на {процент:рост} по всей промышленности. Инженеры возражают: рекорд поставлен при особой подготовке забоя и помощи бригады.',
      options: [
        { id: 'norms', label: 'Поднять нормы по всей промышленности', hint: 'Выпуск + · заработки рабочих падают · аварии и брак · инженеров обвинят', apply: (x) => { x.growth(0.008); x.group('workers', -6); x.group('specialists', -4); }, next: 's2' },
        { id: 'bonus', label: 'Премии рекордсменам, нормы не трогать', hint: 'Расходы · рабочие + · выпуск растёт меньше', outcome: 'bonus', apply: (x) => { x.spend(0.001, 'social'); x.group('workers', 4); x.growth(0.003); } },
        { id: 'voluntary', label: 'Опыт — по добровольному почину', hint: 'Небольшой рост · без нажима', outcome: 'voluntary', apply: (x) => { x.growth(0.002); } },
      ],
      ai: () => 'norms',
    },
    s2: {
      doc: 'доклад', source: 'Доклад наркомата тяжёлой промышленности', title: 'Аварии и брак после новых норм', delay: [90, 180],
      text: 'Новые нормы выполняют за счёт ремонта и техники безопасности: аварий на шахтах и заводах стало больше, брак растёт. Инженеров, которые возражали против норм, местная печать называет «вредителями»; политическая полиция запрашивает их списки.',
      options: [
        { id: 'blame', label: 'Обвинить инженеров во вредительстве', hint: 'Аресты специалистов · страх · потеря кадров', outcome: 'blame', apply: (x) => { x.setFlag('conspiracy', 1); x.group('specialists', -10); x.cadres(0.01); x.reputation(-2); } },
        { id: 'safety', label: 'Техника безопасности важнее норм', hint: 'Рост меньше · рабочие +', outcome: 'safety', apply: (x) => { x.growth(-0.003); x.group('workers', 4); x.group('specialists', 3); } },
        { id: 'quality', label: 'Приёмка качества и ремонтные дни', hint: 'Рост сохраняется частично', outcome: 'safety', apply: (x) => { x.growth(-0.0015); x.group('specialists', 2); } },
      ],
      ai: (x) => (x.law('police') === 'mass' || x.law('police') === 'repressive' ? 'blame' : 'quality'),
    },
  },
  chronicle: {
    blame: 'В {страна:п} инженеров обвиняют во «вредительстве» после аварий; начались аресты.',
    safety: 'В {страна:п} нормы выработки смягчены ради безопасности.',
    bonus: 'В {страна:п} рекордсменам назначены премии; нормы не пересматривались.',
    voluntary: 'В {страна:п} движение рекордсменов остаётся добровольным.',
  },
};

// ———————————————— СССР: новая конституция ————————————————
export const CONSTITUTION: StoryDef = {
  id: 'ch.constitution', title: 'Новая конституция', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, once: 'country', public: true,
  chance: (x) => (x.flag('constitution.draft') === 1 && x.law('constitution') === 'onepart' ? 0.15 : 0),
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:правит}', title: 'Проект новой конституции вынесен на всенародное обсуждение', delay: [60, 150],
      text: 'Конституционная комиссия опубликовала проект. Он вводит всеобщее, равное и прямое избирательное право при тайном голосовании, права на труд, отдых и образование, свободу слова и собраний. Иностранная печать отмечает: политическая полиция, внесудебные органы и власть одной партии проект не затрагивает — права записаны на бумаге.',
      options: [
        { id: 'paper', label: 'Принять: один кандидат на округ', hint: '+легитимность и репутация · власть не меняется', outcome: 'paper', apply: (x) => { x.legit(6); x.reputation(2); x.later('vote', [300, 420]); } },
        { id: 'contest', label: 'Допустить нескольких кандидатов на выборах', hint: '+легитимность · аппарат и силовики против · риск чисток', apply: (x) => { x.legit(8); x.group('officials', -10); x.group('security', -8); x.setLaw('elections', 'managed', 0.2); }, next: 's2' },
        { id: 'delay', label: 'Отложить принятие', hint: 'Ничего не меняется', outcome: 'delayed' },
      ],
      ai: () => 'paper',
    },
    s2: {
      doc: 'доклад', source: 'Доклад аппарата ЦК', title: 'Аппарат против состязательных выборов', delay: [90, 180],
      text: 'Местные руководители предупреждают: при нескольких кандидатах в округах победят «чуждые элементы» — верующие, бывшие кулаки, недовольные колхозники. Политическая полиция требует «очистить» избирательные списки.',
      options: [
        { id: 'keep', label: 'Сохранить нескольких кандидатов', hint: 'Выборы с выбором · аппарат слабеет · реформа необратима', outcome: 'contested', apply: (x) => { x.legit(6); x.group('officials', -8); x.group('rural', 6); x.group('clergy', 6); } },
        { id: 'retreat', label: 'Вернуться к одному кандидату', hint: 'Аппарат доволен · ничего не изменилось', outcome: 'paper', apply: (x) => { x.setLaw('elections', 'none', 1); x.group('officials', 6); } },
        { id: 'lists', label: 'Очистить списки арестами', hint: 'Массовые аресты · страх · потеря кадров', outcome: 'purge', apply: (x) => { x.setLaw('elections', 'none', 1); x.setFlag('conspiracy', 1); x.reputation(-4); } },
      ],
      ai: () => 'retreat',
    },
  },
  later: { vote: (x) => { x.news('Выборы по новой конституции', 'Выборы прошли с одним кандидатом на округ. Официальная явка — почти все избиратели; иностранные наблюдатели не допускались.'); } },
  chronicle: {
    paper: 'В {страна:п} принята новая конституция; власть одной партии сохранена.',
    contested: 'В {страна:п} проведены выборы с несколькими кандидатами в округах.',
    purge: 'В {страна:п} избирательные списки «очищали» арестами.',
    delayed: 'В {страна:п} принятие новой конституции отложено.',
  },
};

// ———————————————— Польша: наследство маршала ————————————————
export const SANACJA: StoryDef = {
  id: 'ch.sanacja', title: 'Наследство маршала', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, once: 'country',
  chance: (x) => (x.flag('sanacja.split') === 1 ? 0.15 : 0),
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад канцелярии президента', title: 'Кто наследует власть маршала', delay: [30, 120],
      text: 'После смерти Пилсудского правящий лагерь расколот. Группа президента ({лицо:глава_государства}) держит правительство и бюджет; генеральный инспектор вооружённых сил Эдвард Рыдз-Смиглы (историческое лицо; его действия в кампании — симуляция) — армию. Оппозиция в эмиграции и в стране предлагает соглашение о свободных выборах.',
      options: [
        { id: 'marshal', label: 'Признать генерального инспектора «вторым лицом в государстве»', hint: 'Армия + · военный бюджет + · гражданские недовольны', apply: (x) => { x.group('security', 10); x.group('specialists', -4); x.budget('military', 0.004); x.legit(-2); }, next: 's2' },
        { id: 'president', label: 'Опора на президента и правительство', hint: 'Аппарат + · армия недовольна', outcome: 'president', apply: (x) => { x.group('officials', 6); x.group('security', -6); if (x.chance(0.4)) x.setFlag('army.factions', 1); } },
        { id: 'opposition', label: 'Соглашение с оппозицией: свободные выборы', hint: '+легитимность · силовики против · выборы через год', outcome: 'opposition', apply: (x) => { x.legit(6); x.group('security', -8); x.group('workers', 5); x.group('rural', 5); x.setLaw('elections', 'free', 0.2); x.callElection(365); } },
      ],
      ai: () => 'marshal',
    },
    s2: {
      doc: 'газета', source: '{издание:правит}', title: 'Лагерь национального единства', delay: [120, 240],
      text: 'Сторонники генерального инспектора создают массовое движение «национального единства». Его правое крыло требует ограничить права национальных меньшинств — украинцев, белорусов, евреев — в университетах, торговле и на государственной службе.',
      options: [
        { id: 'restrict', label: 'Принять ограничения для меньшинств', hint: 'Дискриминация — преследование меньшинств · волнения в восточных воеводствах · −репутация · эмиграция', outcome: 'restrict', apply: (x) => { x.setLaw('minorities', 'assimilation', 0.4); x.unrest(0.04); x.reputation(-5); x.c.flags.refugees = (x.c.flags.refugees ?? 0) - 0.0003; x.group('clergy', 3); } },
        { id: 'unity', label: 'Движение без ограничений для меньшинств', hint: 'Правые недовольны · спокойнее на востоке', outcome: 'unity', apply: (x) => { x.legit(2); x.group('youth', -3); } },
        { id: 'dissolve', label: 'Распустить движение', hint: 'Армейская группа слабеет', outcome: 'dissolved', apply: (x) => { x.group('security', -5); } },
      ],
      ai: () => 'unity',
    },
  },
  chronicle: {
    restrict: 'В {страна:п} приняты ограничения прав национальных меньшинств.',
    unity: 'В {страна:п} создан лагерь национального единства без ограничений для меньшинств.',
    dissolved: 'В {страна:п} распущено движение национального единства.',
    president: 'В {страна:п} власть осталась у группы президента.',
    opposition: 'В {страна:п} власть договорилась с оппозицией о свободных выборах.',
  },
};

export const POLITICS_1936: StoryDef[] = [ELECTIONS, POLARIZATION, ARMY_PLOT, CURRENCY, RAW_MATERIALS, STAKHANOV, CONSTITUTION, SANACJA];
