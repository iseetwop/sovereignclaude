/**
 * Исторический каркас 1936 г.: Китай, Япония, колонии (docs/eras/1936/STORIES.md, цепочки 15, 16 и китайские сюжеты).
 * Китай на старте расколот: Нанкин, номинально подчинённые группировки, советский район КПК, японские ставленники.
 * Условия сюжетов — от этого состояния; исход (единый фронт, война, распад) решают игрок и ИИ.
 */
import type { StoryDef, StoryCtx } from '../../types';
import type { CountryId } from '../../../../core/types';
import { roundPeople, civilWarOf, absorb, weakestWarlord } from './lib';
import { news, chronicle, setOwner } from '../../../../core/state';
import { makePeace, joinWar } from '../../../../core/systems/war';

const N = 'STORIES.md#';

/**
 * Повстанцы, заключившие мир с правительством, становятся автономным районом под его номинальной властью
 * (как советский район в Шэньси после соглашения о едином фронте): война кончается, земли и войска остаются.
 */
export function rebelsToAutonomy(x: StoryCtx, rebels: CountryId, overlord: CountryId, loyalty: number, name?: string) {
  const s = x.s;
  const r = s.countries[rebels];
  if (!r?.exists || !r.faction) return false;
  for (const w of s.wars) {
    if (w.status !== 'active' || !w.attackers.members.concat(w.defenders.members).includes(rebels)) continue;
    w.status = 'ended'; w.ended = s.clock.day; w.result = 'Перемирие: автономия под номинальной властью правительства';
  }
  for (let p = 0; p < s.provinces.length; p++) if (s.provinces[p].c === rebels) setOwner(s, p, rebels);
  delete r.faction;
  r.overlord = { id: overlord, kind: 'nominal', loyalty };
  if (name) r.name = name;
  r.ai = { ...r.ai, aggression: 0.2, target: null, claims: [], rivals: r.ai.rivals.filter((id) => id !== overlord) };
  news(s, 'world', `${s.countries[overlord].name}: перемирие с ${r.name}`, 'Гражданская война окончена соглашением: повстанцы признали номинальную власть правительства и сохранили свой район и армию.', { scope: overlord, importance: 2 });
  chronicle(s, `${r.name}: автономия по соглашению с правительством`, 'peace', overlord);
  return true;
}

// ———————————————— Северный Китай ————————————————
const nc = (x: StoryCtx) => x.s.countries.HBC;
export const NORTH_CHINA: StoryDef = {
  id: 'ch.north_china', title: 'Северный Китай', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 365, public: true,
  chance: (x) => {
    const h = nc(x);
    if (x.flag('north.china') !== 1 || !h?.exists || !h.overlord || x.atWar('CHN')) return 0;
    return 0.1 + (x.worldFlag('china.united') === 1 ? 0.1 : 0);
  },
  setup: (x) => { x.run.roles['совет'] = 'HBC'; x.run.roles['нанкин'] = nc(x)!.overlord!.id; x.setWorldFlag('north.reply', ''); },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад командования Квантунской армии', title: 'Армия требует «автономии» Северного Китая', delay: [20, 60],
      text: 'Командование Квантунской армии докладывает: Хэбэй-Чахарский совет ({совет}) колеблется между Нанкином и нами. Армия предлагает добиться от Нанкина «полной автономии» пяти северных провинций, а в случае отказа — увеличить гарнизон. Министерство иностранных дел предупреждает: студенты в Бэйпине уже выходят на демонстрации, а Нанкин и коммунисты могут объединиться против нас.',
      options: [
        { id: 'autonomy', label: 'Потребовать от Нанкина автономии Севера', hint: 'Нота Нанкину · совет отдаляется от Нанкина · китайская печать возмущена', apply: (x) => { x.start('ch.north_china_reply', x.run.roles['нанкин'], { 'давление': x.c.id, 'совет': 'HBC' }); }, next: 's2' },
        { id: 'garrison', label: 'Усилить гарнизон в Северном Китае', hint: 'Отношения с Китаем −10 · инциденты вероятнее', outcome: 'garrison', apply: (x) => { x.mobilize(0.02); x.opinion(x.run.roles['нанкин'], -10, true); x.setFlag('china.incident', 1); } },
        { id: 'restrain', label: 'Сдержать армию: экономическое сотрудничество', hint: 'Армия недовольна · отношения с Китаем +', outcome: 'restrained', apply: (x) => { x.group('security', -8); x.opinion(x.run.roles['нанкин'], 6, true); } },
      ],
      ai: (x) => (x.flag('army.influence') === 1 || x.c.ai.aggression > 0.5 ? 'autonomy' : 'restrain'),
    },
    s2: {
      doc: 'донесение', source: 'Донесение военного атташе в Нанкине', title: (x) => (x.worldFlag('north.reply') === 'concede' ? 'Нанкин уступает на Севере' : 'Нанкин отказывает'), delay: [14, 30],
      when: (x) => !!x.worldFlag('north.reply') || x.stageAge() > 45, wait: 90,
      text: (x) => (x.worldFlag('north.reply') === 'concede'
        ? 'Нанкин согласился расширить права Хэбэй-Чахарского совета. Совет всё больше смотрит на нас; в Бэйпине студенты бойкотируют наши товары.'
        : 'Нанкин отверг требования и усиливает войска к югу от Хуанхэ. Китайская печать пишет о «последней черте»; в Северном Китае множатся стычки патрулей.'),
      options: [
        { id: 'puppet', label: 'Взять совет под покровительство', hint: 'Северный Китай — наш ставленник · Нанкин враждебен · держатели концессий встревожены', when: (x) => x.worldFlag('north.reply') === 'concede' && (nc(x)?.overlord?.loyalty ?? 100) < 30, outcome: 'puppet',
          apply: (x) => { const h = nc(x)!; h.overlord = { id: x.c.id, kind: 'puppet', loyalty: 50 }; x.opinion(x.run.roles['нанкин'], -15, true); x.reputation(-4); } },
        { id: 'trade', label: 'Закрепить экономическое влияние', hint: 'Торговля и концессии · без новых требований', when: (x) => x.worldFlag('north.reply') === 'concede', outcome: 'influence', apply: (x) => { x.growth(0.001); } },
        { id: 'war', label: 'Использовать стычку как повод к войне', hint: 'Большая война в Китае · мобилизация · санкции держав возможны', when: (x) => x.worldFlag('north.reply') !== 'concede', outcome: 'war',
          apply: (x) => { x.war(x.c.id, x.run.roles['нанкин'], 'Северный Китай'); } },
        { id: 'wait', label: 'Ждать удобного момента', hint: 'Напряжённость сохраняется', when: (x) => x.worldFlag('north.reply') !== 'concede', outcome: 'tension', apply: (x) => { x.setFlag('china.incident', 1); } },
      ],
      ai: (x) => (x.worldFlag('north.reply') === 'concede' ? ((nc(x)?.overlord?.loyalty ?? 100) < 30 ? 'puppet' : 'trade') : x.worldFlag('china.united') === 1 && x.c.ai.aggression > 0.5 && x.flag('army.influence') === 1 ? 'war' : 'wait'),
    },
  },
  chronicle: {
    puppet: '{страна} взял{страна:оконч} Хэбэй-Чахарский совет под покровительство.',
    influence: '{страна} расширил{страна:оконч} влияние в Северном Китае.',
    war: '{страна} начал{страна:оконч} войну с {нанкин:т} после инцидента в Северном Китае.',
    tension: 'Напряжённость в Северном Китае растёт.',
    garrison: '{страна} усилил{страна:оконч} гарнизон в Северном Китае.',
    restrained: '{страна} сдержал{страна:оконч} армию в Северном Китае.',
  },
};

export const NORTH_CHINA_REPLY: StoryDef = {
  id: 'ch.north_china_reply', title: 'Требования Японии на Севере', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 30,
  chance: () => 0,
  first: 's1',
  stages: {
    s1: {
      doc: 'нота', source: 'Нота посольства {давление:р}', title: '{давление} требует «автономии» Северного Китая', delay: [2, 6], deadline: 20,
      text: 'Посольство {давление:р} требует расширить права Хэбэй-Чахарского совета до «полной автономии», вывести из пяти северных провинций войска и партийные органы. В Бэйпине студенты вышли на улицы с лозунгом «Прекратить гражданскую войну, объединиться против Японии»; их разгоняет полиция.',
      options: [
        { id: 'concede', label: 'Уступить: расширить права совета', hint: 'Война отложена · совет отдаляется · студенты и офицеры возмущены', outcome: 'conceded',
          apply: (x) => { x.setWorldFlag('north.reply', 'concede'); x.loyalty(-15, 'HBC'); x.legit(-6); x.group('youth', -10); x.group('security', -4); } },
        { id: 'delay', label: 'Тянуть переговоры и укреплять оборону', hint: 'Расходы на армию · {давление} раздражён', outcome: 'delayed',
          apply: (x) => { x.setWorldFlag('north.reply', 'delay'); x.budget('military', 0.004); x.opinion(x.run.roles['давление'], -5, true); } },
        { id: 'refuse', label: 'Отвергнуть требования', hint: 'Молодёжь + · риск войны растёт', outcome: 'refused',
          apply: (x) => { x.setWorldFlag('north.reply', 'refuse'); x.group('youth', 8); x.opinion(x.run.roles['давление'], -10, true); } },
      ],
      ai: (x) => (x.flag('united.front') === 1 ? 'refuse' : 'delay'),
    },
  },
  chronicle: { conceded: '{страна} уступил{страна:оконч} требованиям {давление:р} в Северном Китае.', delayed: '{страна} затягивает переговоры с {давление:т} о Северном Китае.', refused: '{страна} отверг{страна:оконч} требования {давление:р} в Северном Китае.' },
};

// ———————————————— Сианьский кризис ————————————————
const ccp = (x: StoryCtx) => civilWarOf(x, x.c.id)?.rebels;
export const XIAN: StoryDef = {
  id: 'ch.xian', title: 'Единый фронт', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, once: 'country', public: true, priority: true,
  chance: (x) => {
    const nea = x.s.countries.NEA;
    if (!ccp(x) || !nea?.exists || nea.overlord?.id !== x.c.id || x.flag('anti_japan', 'NEA') !== 1) return 0;
    return x.opinionOf('JPN') < 0 || x.worldFlag('north.reply') ? 0.1 : 0.05;
  },
  setup: (x) => { x.run.roles['повстанцы'] = ccp(x)!; x.run.roles['армия'] = 'NEA'; },
  first: 's1',
  stages: {
    s1: {
      doc: 'донесение', source: 'Донесение штаба «подавления бандитов» в Сиани', title: 'Северо-Восточная армия не воюет',
      text: 'На фронте в Шэньси — фактическое перемирие: Северо-Восточная армия (историческое лицо — её командующий Чжан Сюэлян; его действия в кампании — симуляция) не наступает на советский район и, по агентурным данным, ведёт тайные переговоры с коммунистами. Офицеры армии, изгнанной японцами из Маньчжурии, требуют прекратить гражданскую войну и воевать с Японией.',
      options: [
        { id: 'fly', label: 'Лететь в Сиань и потребовать наступления', hint: 'Личное давление на командиров · если армия не подчинится — кризис', next: (x) => ((x.s.countries.NEA?.overlord?.loyalty ?? 0) < 75 ? 's2' : 'offensive') },
        { id: 'replace', label: 'Сменить командование Северо-Восточной армии', hint: 'Армия обижена · возможен открытый мятеж', apply: (x) => { x.loyalty(-20, 'NEA'); }, next: (x) => ((x.s.countries.NEA?.overlord?.loyalty ?? 0) < 35 ? 's2' : 'offensive') },
        { id: 'front', label: 'Начать переговоры о едином фронте', hint: 'Гражданская война кончается · Япония враждебнее · правые в партии против', next: 'front' },
      ],
      ai: () => 'fly',
    },
    s2: {
      doc: 'телеграмма', source: '{издание:агент}', title: 'Сиань: глава правительства задержан своими генералами', urgent: true, delay: [10, 30],
      text: 'Сиань, {дата:кратко}. Командиры Северо-Восточной и Северо-Западной армий задержали главу правительства ({лицо:глава_правительства}) тчк требуют прекратить гражданскую войну и создать единый фронт против Японии тчк в Нанкине сторонники карательной экспедиции готовят бомбардировку Сиани тчк',
      onEnter: (x) => { x.stab(-6); },
      options: [
        { id: 'negotiate', label: 'Переговоры: единый фронт в обмен на освобождение', hint: 'Глава правительства свободен · гражданская война кончается · Япония враждебнее', next: 'front' },
        { id: 'punish', label: 'Карательная экспедиция против Сиани', hint: 'Война с Северо-Восточной армией · жизнь главы правительства под угрозой', outcome: 'punish',
          apply: (x) => { x.war(x.c.id, 'NEA', 'Подавление мятежа в Сиани'); x.legit(-8); x.later('captive', [20, 60]); } },
      ],
      ai: () => 'negotiate',
    },
    offensive: {
      doc: 'сводка', source: 'Сводка штаба', title: 'Наступление на советский район возобновлено', delay: [20, 40],
      text: 'Северо-Восточная армия подчинилась и перешла в наступление. Потери велики, продвижение медленное; командиры жалуются, что воюют «не с тем врагом».',
      onEnter: (x) => {
        x.loyalty(-8, 'NEA');
        const w = x.s.wars.find((ww) => ww.id === civilWarOf(x, x.c.id)?.war);
        if (w && x.s.countries.NEA?.exists) { const side = w.attackers.members.includes(x.c.id) ? 'att' : 'def'; joinWar(x.s, w, 'NEA', side); }
      },
      outcome: 'offensive',
    },
    front: {
      doc: 'доклад', source: 'Доклад: {лицо:глава_правительства}', title: 'Соглашение о едином фронте', delay: [10, 30],
      text: 'Достигнуто соглашение: гражданская война прекращается, советский район признаёт власть Национального правительства и становится автономным районом, его армия — частью вооружённых сил страны, но под своим командованием. Обе стороны обязуются воевать с Японией. В Токио соглашение называют «союзом с коммунистами».',
      onEnter: (x) => {
        const r = x.run.roles['повстанцы'];
        if (r) rebelsToAutonomy(x, r, x.c.id, 40, 'Пограничный район Шэньси — Ганьсу — Нинся');
        x.loyalty(10, 'NEA');
        x.group('youth', 10); x.group('specialists', 5); x.group('security', -4); x.legit(6);
        x.opinion('JPN', -15, true);
        x.setFlag('united.front', 1); x.setWorldFlag('china.united', 1);
      },
      outcome: 'front',
    },
  },
  later: {
    captive: (x) => {
      if (x.chance(0.7)) { x.news('Глава правительства освобождён', 'После переговоров при посредничестве иностранных советников главу правительства отпустили; карательная экспедиция остановлена.'); const w = x.s.wars.find((ww) => ww.status === 'active' && ww.defenders.members.includes('NEA') && ww.attackers.members.includes(x.c.id)); if (w) x.peace('NEA'); return; }
      x.setRuler('Ван Цзинвэй', 'Председатель Исполнительного юаня (исполняющий обязанности)', 1883);
      x.news('Новое руководство в Нанкине', 'Глава правительства остаётся в плену в Сиани; руководство Национальным правительством принял Ван Цзинвэй (историческое лицо; в кампании — симуляция).');
    },
  },
  chronicle: {
    front: 'В Китае заключено соглашение о едином фронте: гражданская война прекращена.',
    punish: 'Нанкин начал карательную экспедицию против Сиани.',
    offensive: 'Нанкин продолжает войну с советским районом в Шэньси.',
  },
};

// ———————————————— Мятеж южных генералов ————————————————
const SOUTHWEST = ['GDG', 'GXI'];
function rebelLord(x: StoryCtx): CountryId | undefined {
  const flagged = SOUTHWEST.filter((id) => x.flag('southwest', id) === 1);
  return weakestWarlord(x, flagged.length ? flagged : Object.values(x.s.countries).filter((k) => k.overlord?.id === x.c.id && k.overlord.kind === 'nominal').map((k) => k.id));
}
export const WARLORDS: StoryDef = {
  id: 'ch.warlords', title: 'Мятеж южных генералов', kind: 'chain', rubric: 'политика', doc: `${N}внутренняя-политика`, cooldown: 730, public: true,
  chance: (x) => {
    const id = rebelLord(x);
    const k = id ? x.s.countries[id] : undefined;
    if (!k?.overlord) return 0;
    return x.flag('southwest', k.id) === 1 && k.overlord.loyalty < 45 ? 0.1 : k.overlord.loyalty < 20 ? 0.03 : 0;
  },
  setup: (x) => {
    const id = rebelLord(x);
    if (!id) return false;
    x.run.roles['генералы'] = id;
    const other = SOUTHWEST.find((s) => s !== id && x.s.countries[s]?.exists && x.s.countries[s].overlord?.id === x.c.id);
    if (other) x.run.roles['союзник'] = other;
    x.set('дивизии', x.between(6, 20));
    x.set('цена', x.c.eco.gdp * 0.003);
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'телеграмма', source: '{издание:агент}', title: '{генералы}: «поход на север против Японии»', delay: [10, 40],
      text: (x) => `Генералы группировки «{генералы}» объявили «поход на север против Японии» и двинули {число:дивизии:дивизия} к границам соседней провинции.${x.run.roles['союзник'] ? ' Их поддерживает группировка «{союзник}».' : ''} В Нанкине уверены, что настоящая цель — не Япония, а власть в стране: юг боится, что Нанкин подчинит его, как подчинил другие провинции.`,
      options: [
        { id: 'buy', label: 'Перекупить командиров и лётчиков', hint: 'Около {деньги:цена} · армия мятежников может развалиться', outcome: 'absorbed',
          apply: (x) => { x.spend(0.003, 'military'); const id = x.run.roles['генералы']; if (x.chance(0.65)) { absorb(x, id, x.c.id); x.legit(5); return 'Командиры и лётчики перешли на сторону правительства; лидер мятежа бежал в Гонконг.'; } x.loyalty(-10, id); return 'Подкуп не удался: командиры остались верны своим генералам.'; },
          next: (x) => (x.s.countries[x.run.roles['генералы']]?.exists ? 's2' : null) },
        { id: 'autonomy', label: 'Переговоры: автономия в обмен на признание', hint: 'Мятеж окончен · юг сохраняет армию и налоги', outcome: 'autonomy', apply: (x) => { x.loyalty(15, x.run.roles['генералы']); if (x.run.roles['союзник']) x.loyalty(10, x.run.roles['союзник']); x.legit(-2); } },
        { id: 'promise', label: 'Обещать войну с Японией', hint: 'Генералы удовлетворены · Япония настороже', outcome: 'promise', apply: (x) => { x.loyalty(10, x.run.roles['генералы']); x.opinion('JPN', -6, true); x.group('youth', 5); } },
        { id: 'war', label: 'Двинуть войска против мятежников', hint: 'Междоусобная война · Япония выигрывает время', outcome: 'war', apply: (x) => { x.war(x.c.id, x.run.roles['генералы'], 'Подавление мятежа'); } },
      ],
      ai: () => 'buy',
    },
    s2: {
      doc: 'донесение', source: 'Донесение штаба', title: 'Мятежники стоят на границе провинции', delay: [20, 40],
      text: 'Армия мятежников не распалась. Их генералы предлагают переговоры, но требуют сохранить армию и доходы провинции.',
      options: [
        { id: 'autonomy', label: 'Признать автономию', hint: 'Мятеж окончен на условиях юга', outcome: 'autonomy', apply: (x) => { x.loyalty(15, x.run.roles['генералы']); x.legit(-3); } },
        { id: 'war', label: 'Война', hint: 'Междоусобица', outcome: 'war', apply: (x) => { x.war(x.c.id, x.run.roles['генералы'], 'Подавление мятежа'); } },
      ],
      ai: () => 'autonomy',
    },
  },
  chronicle: {
    absorbed: 'Мятеж южных генералов окончен: {генералы} перешл{генералы:оконч} под власть {страна:р}.',
    autonomy: '{страна} признал{страна:оконч} автономию группировки «{генералы}».',
    promise: '{страна} уладил{страна:оконч} мятеж южных генералов обещанием войны с Японией.',
    war: '{страна} воюет с мятежными генералами юга.',
  },
};

// ———————————————— 16. Колониальная война ————————————————
const COMMANDER: Record<string, string> = { ITA: 'маршал Пьетро Бадольо' };
function conquest(x: StoryCtx) {
  return x.s.wars.find((w) => w.status === 'active' && w.attackers.leader === x.c.id && !x.s.countries[w.defenders.leader]?.faction
    && (x.s.countries[w.defenders.leader]?.eco.gdp ?? 1e9) < x.gdp() * 0.15 && x.s.countries[w.defenders.leader]?.culture !== x.c.culture && !x.s.countries[w.defenders.leader]?.overlord);
}
export const COLONIAL_WAR: StoryDef = {
  id: 'ch.colonial_war', title: 'Колониальная война', kind: 'chain', rubric: 'колонии', doc: `${N}колонии`, cooldown: 1460, public: true,
  chance: (x) => (conquest(x) || conquered(x) ? 0.3 : 0),
  setup: (x) => {
    x.set('командующий', COMMANDER[x.c.id] ?? 'командующий экспедиционной армией');
    const w = conquest(x);
    if (w) { x.run.roles['жертва'] = w.defenders.leader; x.set('war', w.id); return; }
    // Война уже кончилась аннексией: сюжет начинается с сопротивления на занятой земле
    const u = conquered(x);
    if (!u) return false;
    x.run.roles['жертва'] = u; x.run.stage = 's2';
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'сводка', source: 'Сводка: {командующий}', title: 'Наступление на столицу {жертва:р}',
      text: 'Экспедиционная армия наступает вглубь страны. Армия {жертва:р} разбита в нескольких сражениях, но отходит в горы; дороги размыты, снабжение отстаёт. Командующий ({командующий}; историческое лицо — действия в кампании симуляция) просит решения: ускорить наступление ценой новых дивизий или искать мира.',
      options: [
        { id: 'push', label: 'Ускорить наступление: новые дивизии и авиация', hint: 'Война короче · расходы · −репутация · среди мирных жителей будут жертвы — их учтёт мировая печать', apply: (x) => { x.mobilize(0.04); x.spend(0.004, 'military'); x.armyShock(1.06, 1.03); x.reputation(-3); } },
        { id: 'steady', label: 'Наступать прежним темпом', hint: 'Дольше · дешевле' },
        { id: 'peace', label: 'Предложить мир: занятые земли — нам', hint: 'Война кончается · часть страны остаётся независимой · националисты недовольны', outcome: 'partial',
          apply: (x) => { const w = x.s.wars.find((ww) => ww.id === x.v('war')); const v = x.run.roles['жертва']; if (w && x.chance(0.5)) { makePeaceCede(x, w.id, v); return 'Мир подписан: занятые районы отходят к нам.'; } return 'Противник отверг мир: война продолжается.'; } },
      ],
      next: (x) => (x.s.wars.some((w) => w.id === x.v('war') && w.status === 'active') || !x.s.countries[x.run.roles['жертва']]?.exists ? 's2' : null),
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'push' : 'steady'),
    },
    s2: {
      doc: 'газета', source: '{издание:правит}', title: 'Колония провозглашена, но в горах сражаются', delay: [30, 60],
      when: (x) => !x.s.countries[x.run.roles['жертва']]?.exists, wait: 540,
      text: 'Столица {жертва:р} занята, государство объявлено частью империи. Но отряды сопротивления держатся в горах и нападают на колонны и посты; на дорогах нужны конвои. Губернатор просит решения: опереться на местную знать, объявить амнистию сдавшимся или проводить карательные операции.',
      onEnter: (x) => { x.legit(6); x.reputation(-6); x.unrest(0.12, land(x)); },
      options: [
        { id: 'notables', label: 'Опора на местную знать: косвенное управление', hint: 'Сопротивление слабеет медленно · расходы ниже', outcome: 'indirect', apply: (x) => { x.unrest(-0.08, land(x)); if (x.law('colonial') === 'direct') x.setLaw('colonial', 'indirect', 0.3); } },
        { id: 'amnesty', label: 'Амнистия сдавшимся', hint: 'Часть отрядов сдаётся · непримиримые остаются', outcome: 'amnesty', apply: (x) => { x.unrest(-0.06, land(x)); x.reputation(1); } },
        { id: 'force', label: 'Карательные операции против отрядов', hint: 'Подавление на время · жертвы среди мирных жителей · −репутация · новая волна сопротивления', outcome: 'force', apply: (x) => { x.unrest(-0.1, land(x)); x.reputation(-6); x.later('backlash', [120, 240]); } },
        { id: 'settle', label: 'Дороги и переселенцы из метрополии', hint: 'Большие расходы · местные земли отбирают · сопротивление растёт', outcome: 'settle', apply: (x) => { x.spend(0.004, 'colonial'); x.unrest(0.04, land(x)); } },
      ],
      ai: (x) => (x.c.regime === 'dem' ? 'notables' : 'force'),
    },
  },
  later: { backlash: (x) => { x.unrest(0.12, land(x)); x.news('Новая волна сопротивления в колонии', 'После карательных операций к отрядам в горах присоединились жители сожжённых деревень; нападения на посты участились.'); } },
  chronicle: {
    indirect: '{страна} управляет завоёванной {жертва:т} через местную знать; сопротивление продолжается.',
    amnesty: '{страна} объявил{страна:оконч} амнистию сдавшимся в завоёванной {жертва:п}.',
    force: '{страна} проводит карательные операции в завоёванной {жертва:п}; гибнут мирные жители.',
    settle: '{страна} начал{страна:оконч} переселение колонистов в {жертва:в}.',
    partial: 'Война {страна:р} с {жертва:т} окончена миром: часть страны отошла к {страна:д}.',
  },
};
/** Колония — земля государства, которого больше нет (аннексия), и там неспокойно. */
const conquered = (x: StoryCtx) => x.colonies().find((k) => x.s.countries[k.unit] && !x.s.countries[k.unit].exists && k.unrest > 0.1)?.unit;
const land = (x: StoryCtx) => x.colonies().filter((k) => k.unit === x.run.roles['жертва']).flatMap((k) => k.provinces);
/** Мир с уступкой занятых земель (через механику мира ядра). */
function makePeaceCede(x: StoryCtx, warId: string, loser: CountryId) {
  const w = x.s.wars.find((ww) => ww.id === warId);
  if (!w) return;
  const provinces = x.s.provinces.map((p, i) => (p.o === loser && p.c === x.c.id ? i : -1)).filter((i) => i >= 0);
  makePeace(x.s, w, x.c.id, loser, { kind: 'cede', winner: x.c.id, provinces });
}

// ———————————————— 15. Восстание в подмандатной территории ————————————————
const MANDATE_UNITS = ['PSE', 'ISR'];
const mandate = (x: StoryCtx) => x.colonies().filter((k) => MANDATE_UNITS.includes(k.unit)).flatMap((k) => k.provinces);
export const MANDATE: StoryDef = {
  id: 'ch.mandate', title: 'Восстание в подмандатной Палестине', kind: 'chain', rubric: 'колонии', doc: `${N}колонии`, cooldown: 1460, public: true,
  chance: (x) => (mandate(x).length && x.flag('mandate.tension') === 1 ? 0.12 : 0),
  setup: (x) => { x.set('бастуют', roundPeople(x.between(40000, 120000))); x.setFlag('mandate.tension', 0); },
  first: 's1',
  stages: {
    s1: {
      doc: 'телеграмма', source: 'Верховный комиссар · официально', title: 'Всеобщая забастовка в Палестине',
      text: 'Иерусалим, {дата:кратко}. Арабский высший комитет объявил всеобщую забастовку тчк требования прекратить иммиграцию евреев запретить продажу земли создать представительное правительство тчк бастуют около {число:бастуют:человек} тчк столкновения в Яффе есть убитые тчк еврейские общины просят защиты тчк',
      onEnter: (x) => x.unrest(0.1, mandate(x)),
      options: [
        { id: 'commission', label: 'Королевская комиссия: расследовать причины', hint: 'Забастовка может прекратиться · решение отложено', apply: (x) => { x.unrest(-0.04, mandate(x)); }, next: 's2' },
        { id: 'troops', label: 'Подкрепления и военное положение', hint: 'Расходы · забастовка подавлена на время · −репутация', apply: (x) => { x.spend(0.0006, 'colonial'); x.unrest(-0.06, mandate(x)); x.reputation(-2); }, next: 's2' },
        { id: 'limit', label: 'Ограничить иммиграцию', hint: 'Арабские общины + · беглецы от преследований в Европе остаются без убежища', apply: (x) => { x.unrest(-0.08, mandate(x)); x.reputation(-2); x.setFlag('mandate.quota', 1); }, next: 's2' },
      ],
      ai: () => 'commission',
    },
    s2: {
      doc: 'доклад', source: 'Доклад королевской комиссии', title: 'Комиссия предлагает раздел', delay: [150, 260],
      text: 'Комиссия заключает: мандат в нынешнем виде неосуществим, две общины не могут жить под одной властью. Она предлагает раздел — еврейское государство на побережье и в Галилее, арабское — в остальной части, объединённое с Трансиорданией, и британскую зону вокруг Иерусалима. Арабский комитет отвергает раздел; еврейские организации спорят о границах.',
      options: [
        { id: 'partition', label: 'Принять план раздела', hint: 'Восстание усилится · еврейские организации согласны с условиями · вопрос в Лиге', outcome: 'partition', apply: (x) => { x.unrest(0.12, mandate(x)); x.later('revolt', [60, 150]); x.reputation(1); } },
        { id: 'white', label: 'Отказаться от раздела: квоты и будущее самоуправление', hint: 'Арабские общины спокойнее · иммиграция ограничена · еврейские организации против', outcome: 'quota', apply: (x) => { x.unrest(-0.08, mandate(x)); x.setFlag('mandate.quota', 1); x.reputation(-2); } },
        { id: 'status', label: 'Сохранить мандат как есть', hint: 'Обе общины недовольны · восстание вероятно', outcome: 'status', apply: (x) => { x.unrest(0.06, mandate(x)); x.later('revolt', [90, 200]); } },
      ],
      ai: () => 'partition',
    },
  },
  later: { revolt: (x) => { x.unrest(0.1, mandate(x)); x.spend(0.0008, 'colonial'); x.news('Восстание в Палестине', 'Отряды повстанцев нападают на посты и дороги; войска проводят обыски в деревнях, общины вооружаются. Расходы на гарнизон растут.'); } },
  chronicle: {
    partition: 'Великобритания приняла план раздела Палестины; восстание продолжается.',
    quota: 'Великобритания отказалась от раздела Палестины и ограничила иммиграцию.',
    status: 'Великобритания сохраняет мандат в Палестине без изменений.',
  },
};

export const EAST_1936: StoryDef[] = [NORTH_CHINA, NORTH_CHINA_REPLY, XIAN, WARLORDS, COLONIAL_WAR, MANDATE];
