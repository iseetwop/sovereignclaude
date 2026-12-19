/**
 * Исторический каркас 1936 г.: внешняя политика (docs/eras/1936/STORIES.md, цепочки 17, 18, 21, 22 и сюжеты
 * перевооружения и нейтралитета). Державы связаны между собой: решение одной стороны запускает сюжет у другой,
 * а ответ передаётся через память кампании (флаги мира). ИИ проходит те же развилки, что и игрок.
 */
import type { StoryDef, StoryCtx } from '../../types';
import type { CountryId } from '../../../../core/types';
import { roundPeople, strengthRatio, greatPowers, civilWarOf, absorb } from './lib';
import { addOpinion } from '../../../../core/state';
import { opinion } from '../../../../core/systems/diplomacy';

const N = 'STORIES.md#';
const allies = (x: StoryCtx, id: CountryId) => x.s.treaties.filter((t) => t.status === 'in_force' && t.type === 'alliance' && t.parties.includes(id)).map((t) => t.parties.find((p) => p !== id)!).filter((p) => x.s.countries[p]?.exists);

// ———————————————— 17. Нарушение договорных ограничений ————————————————
const WAR_MINISTER: Record<string, string> = { DEU: 'военный министр Вернер фон Бломберг' };
function breachRoles(x: StoryCtx): boolean {
  const rivals = x.c.ai.rivals.filter((r) => x.neighbors().includes(r) && x.s.countries[r]?.exists);
  if (!rivals.length) return false;
  const n = rivals.sort((a, b) => strengthRatio(x, b, a))[0];
  x.run.roles['сосед'] = n;
  const g = x.s.treaties.find((t) => t.status === 'in_force' && t.type === 'guarantee' && t.parties[1] === n && x.s.countries[t.parties[0]]?.exists && t.parties[0] !== x.c.id);
  if (g) x.run.roles['гарант'] = g.parties[0];
  return true;
}
const response = (x: StoryCtx) => x.worldFlag(`demil.${x.c.id}`) as string | undefined;

export const TREATY_BREACH: StoryDef = {
  id: 'ch.treaty_breach', title: 'Демилитаризованная зона', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 180, public: true,
  chance: (x) => {
    if (x.flag('treaty.demil_zone') !== 1 || x.atWar() || x.c.eco.budget.military < 0.06) return 0;
    if (!x.isPlayer && x.c.ai.aggression < 0.4) return 0;
    const fra = x.c.ai.rivals.map((r) => x.s.countries[r]).find((r) => r?.exists && x.neighbors().includes(r.id));
    // Ратификация договора соседа с СССР — повод, на который сошлётся пропаганда
    return 0.05 + (fra && fra.stability < 65 ? 0.05 : 0) + (x.flag('treaty.pretext') === 1 ? 0.35 : 0);
  },
  setup: (x) => {
    if (!breachRoles(x)) return false;
    x.set('министр', WAR_MINISTER[x.c.id] ?? 'военный министр');
    x.set('батальоны', x.between(3, 19));
    x.setWorldFlag(`demil.${x.c.id}`, '');
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад: {министр}', title: 'Войти в демилитаризованную зону?',
      text: 'По договорам мы не вправе держать войска и строить укрепления в пограничной зоне на западе. Генштаб готов ввести {число:батальоны:батальон}. Разведка считает, что {сосед} без мобилизации не выступит, а на мобилизацию её правительство решится с трудом. Если же {сосед} выступит, наших сил для боя недостаточно — генералы просят права отойти.',
      options: [
        { id: 'offer', label: 'Ввести войска и предложить пакты о ненападении', hint: 'Мир видит «жест мира» · осуждение мягче · отход при сопротивлении', apply: (x) => { x.set('мягко', 1); breachStart(x); }, next: 's2' },
        { id: 'march', label: 'Ввести войска с приказом отойти при сопротивлении', hint: 'Если сосед мобилизуется — отход и унижение · если нет — зона наша', apply: (x) => breachStart(x), next: 's2' },
        { id: 'hold', label: 'Ввести войска и держаться при любом ответе', hint: 'Если сосед мобилизуется — риск войны', apply: (x) => { x.set('держаться', 1); breachStart(x); }, next: 's2' },
        { id: 'wait', label: 'Отложить', hint: 'Ничего не меняется · вопрос вернётся', outcome: 'postponed' },
      ],
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'offer' : 'wait'),
    },
    s2: {
      doc: 'сводка', source: 'Сводка генштаба', title: 'Войска в демилитаризованной зоне: ответ держав', delay: [10, 14],
      when: (x) => !!response(x) || x.stageAge() > 30, wait: 60,
      text: (x) => {
        const r = response(x);
        const g = x.run.roles['гарант'] ? ' {гарант} призывает к сдержанности.' : '';
        return r === 'mobilize' ? `Батальоны вошли в города зоны под колокольный звон. Но {сосед} объявил{сосед:оконч} мобилизацию и стягивает дивизии к границе.${g}`
          : r === 'sanctions' ? 'Батальоны вошли в зону. {сосед} не мобилизуется, но вводит торговые ограничения и требует созвать Совет Лиги Наций.'
          : r === 'accept' ? 'Батальоны вошли в зону. {сосед} ограничил{сосед:оконч_ся} заявлением, что «не примет переговоров под угрозой», — и принял случившееся.'
          : 'Батальоны вошли в зону. {сосед} протестует и обращается в Совет Лиги Наций и к гарантам договоров; войска с места не двигаются.';
      },
      next: (x) => (response(x) === 'mobilize' ? (x.num('держаться') ? 'standoff' : 'retreat') : 'done'),
    },
    retreat: {
      doc: 'хроника', title: 'Войска отведены из зоны',
      text: 'Под угрозой войны генералы выполнили приказ и отвели батальоны. Иностранная печать пишет о «первом поражении режима»; в армии винят политиков, в партии — генералов.',
      onEnter: (x) => { x.legit(-10); x.group('security', -12); x.reputation(2); x.setWorldFlag(`demil.${x.c.id}.retreat`, 1); x.opinion(x.role('сосед')!.id, -10, true); },
      outcome: 'retreat',
    },
    standoff: {
      doc: 'телеграмма', source: 'Сводка генштаба · срочно', title: 'Две армии у границы', urgent: true,
      text: 'Наши войска остаются в зоне, {сосед} отмобилизован{сосед:оконч}. Решение о войне — за {сосед:т}.',
      onEnter: (x) => { x.setWorldFlag(`demil.${x.c.id}.standoff`, 1); x.mobilize(0.08); },
      outcome: 'standoff',
    },
    done: {
      doc: 'газета', source: '{издание:правит}', title: 'Зона снова наша',
      text: (x) => `Ограничения договоров на западе больше не действуют: в пограничных городах стоят наши войска, генштаб готовит план укреплений. ${x.run.roles['гарант'] ? '{сосед} и {гарант} говорят' : '{сосед} говорит'} об «одностороннем нарушении», но не действует; союзники {сосед:р} спрашивают, стоит ли полагаться на её гарантии.`,
      onEnter: (x) => {
        const n = x.role('сосед')!.id;
        x.setFlag('treaty.demil_zone', 0); x.legit(8); x.group('security', 6); x.reputation(x.num('мягко') ? -3 : -6);
        x.opinion(n, -10, true);
        const g = x.role('гарант'); if (g) x.opinion(g.id, x.num('мягко') ? -2 : -6);
        for (const a of allies(x, n)) if (a !== x.c.id) addOp(x, a, n, -8);
        x.later('fortify', [200, 400]);
      },
      outcome: 'remilitarized',
    },
  },
  later: { fortify: (x) => { x.budget('infra', 0.002); x.news('Укрепления на западной границе', 'Начато строительство линии укреплений вдоль западной границы; на работы направлены десятки тысяч рабочих.'); } },
  chronicle: {
    remilitarized: '{страна} ввёл{страна:оконч} войска в демилитаризованную зону; договорные ограничения больше не действуют.',
    retreat: '{страна} отвёл{страна:оконч} войска из демилитаризованной зоны под угрозой мобилизации соседа.',
    standoff: 'Войска {страна:р} и {сосед:р} стоят друг против друга у границы демилитаризованной зоны.',
    postponed: '',
  },
};
/** Мнение третьей страны a о b (союзники перестают или начинают верить гарантиям). */
const addOp = (x: StoryCtx, a: CountryId, b: CountryId, d: number) => addOpinion(x.s, a, b, d);
function breachStart(x: StoryCtx) {
  const roles = { 'нарушитель': x.c.id, 'сосед': x.run.roles['сосед'], ...(x.run.roles['гарант'] ? { 'гарант': x.run.roles['гарант'] } : {}) };
  x.start('ch.treaty_response', x.run.roles['сосед'], roles);
  if (x.run.roles['гарант']) x.start('ch.treaty_response', x.run.roles['гарант'], roles);
}

export const TREATY_RESPONSE: StoryDef = {
  id: 'ch.treaty_response', title: 'Ответ на нарушение договора', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 30, public: true,
  chance: () => 0,
  first: 's1',
  stages: {
    s1: {
      doc: 'телеграмма', source: '{издание:агент}', title: 'Войска {нарушитель:р} вошли в демилитаризованную зону', delay: [1, 3], urgent: true,
      text: (x) => (x.c.id === x.run.roles['гарант']
        ? 'Утром войска {нарушитель:р} вошли в демилитаризованную зону. Правительство {сосед:р} просит гарантов договора подтвердить обязательства. Одновременно {нарушитель} предлагает новые пакты о ненападении «на двадцать пять лет».'
        : `Утром войска {нарушитель:р} вошли в демилитаризованную зону у нашей границы. Генштаб докладывает: без мобилизации выбить их невозможно, а мобилизация стоит денег и поставит страну на грань войны.${x.run.roles['гарант'] ? ' Гарант договора ({гарант}) призывает к сдержанности.' : ''}`),
      options: [
        { id: 'mobilize', label: 'Общая мобилизация и ультиматум', hint: 'Нарушитель может отступить или не отступить · расходы · риск войны', when: (x) => x.c.id !== x.run.roles['гарант'],
          apply: (x) => { x.mobilize(0.12); x.spend(0.003, 'military'); x.stab(-3); x.opinion(x.role('нарушитель')!.id, -15, true); setResp(x, 'mobilize', true); }, next: 's2' },
        { id: 'league', label: 'Протест в Совете Лиги Наций и у гарантов', hint: 'Осуждение без последствий · союзники разочарованы', when: (x) => x.c.id !== x.run.roles['гарант'], outcome: 'protest',
          apply: (x) => { x.reputation(1); x.opinion(x.role('нарушитель')!.id, -8, true); setResp(x, 'protest'); for (const a of allies(x, x.c.id)) addOp(x, a, x.c.id, -5); } },
        { id: 'sanctions', label: 'Торговые ограничения', hint: 'Потери торговли у обеих сторон', when: (x) => x.c.id !== x.run.roles['гарант'], outcome: 'sanctions',
          apply: (x) => { x.sanction(x.role('нарушитель')!.id, true); setResp(x, 'sanctions'); } },
        { id: 'accept', label: 'Принять как совершившийся факт', hint: 'Союзники перестают верить нашим гарантиям', when: (x) => x.c.id !== x.run.roles['гарант'], outcome: 'accepted',
          apply: (x) => { setResp(x, 'accept'); for (const a of allies(x, x.c.id)) addOp(x, a, x.c.id, -10); } },
        { id: 'support', label: 'Подтвердить гарантии и поддержать соседа', hint: 'Сосед смелее · отношения с нарушителем −15', when: (x) => x.c.id === x.run.roles['гарант'], outcome: 'support',
          apply: (x) => { x.opinion(x.role('нарушитель')!.id, -15, true); x.opinion(x.role('сосед')!.id, 10, true); x.setWorldFlag(`demil.${x.run.roles['нарушитель']}.guarantor`, 'support'); } },
        { id: 'mediate', label: 'Осудить, но не действовать: переговоры', hint: 'Сосед разочарован · нарушитель доволен', when: (x) => x.c.id === x.run.roles['гарант'], outcome: 'mediate',
          apply: (x) => { x.opinion(x.role('сосед')!.id, -5, true); x.opinion(x.role('нарушитель')!.id, -3); x.setWorldFlag(`demil.${x.run.roles['нарушитель']}.guarantor`, 'mediate'); } },
      ],
      ai: (x) => {
        if (x.c.id === x.run.roles['гарант']) return x.c.ai.caution > 0.4 ? 'mediate' : 'support';
        const r = strengthRatio(x, x.c.id, x.run.roles['нарушитель']);
        return r > 1.6 && x.c.stability > 62 ? 'mobilize' : x.c.ai.caution > 0.6 ? 'accept' : 'league';
      },
    },
    s2: {
      doc: 'сводка', source: 'Сводка генштаба', title: (x) => (x.worldFlag(`demil.${x.run.roles['нарушитель']}.retreat`) ? '{нарушитель} отвёл{нарушитель:оконч} войска' : 'Войска {нарушитель:р} не уходят'),
      when: (x) => !!x.worldFlag(`demil.${x.run.roles['нарушитель']}.retreat`) || !!x.worldFlag(`demil.${x.run.roles['нарушитель']}.standoff`), wait: 45,
      text: (x) => (x.worldFlag(`demil.${x.run.roles['нарушитель']}.retreat`)
        ? 'Мобилизация подействовала: батальоны {нарушитель:р} покинули зону. Наши союзники убедились, что гарантии чего-то стоят.'
        : 'Мобилизация не подействовала: войска {нарушитель:р} остаются в зоне и окапываются. Генштаб готов наступать, но предупреждает о потерях; гарант договора против войны.'),
      onEnter: (x) => { if (x.worldFlag(`demil.${x.run.roles['нарушитель']}.retreat`)) { x.legit(6); x.reputation(4); for (const a of allies(x, x.c.id)) addOp(x, a, x.c.id, 8); } },
      options: [
        { id: 'attack', label: 'Наступать: восстановить зону силой', hint: 'Война · союзники и гарант могут не поддержать', when: (x) => !!x.worldFlag(`demil.${x.run.roles['нарушитель']}.standoff`), outcome: 'war',
          apply: (x) => { x.war(x.c.id, x.run.roles['нарушитель'], 'Восстановление демилитаризованной зоны'); } },
        { id: 'stand', label: 'Держать армию на границе и вести переговоры', hint: 'Расходы на мобилизацию · давление на нарушителя', when: (x) => !!x.worldFlag(`demil.${x.run.roles['нарушитель']}.standoff`), outcome: 'standoff',
          apply: (x) => { x.spend(0.003, 'military'); x.opinion(x.run.roles['нарушитель'], -5, true); } },
        { id: 'demob', label: 'Демобилизация', hint: 'Нарушитель торжествует · союзники разочарованы', when: (x) => !!x.worldFlag(`demil.${x.run.roles['нарушитель']}.standoff`), outcome: 'accepted',
          apply: (x) => { x.mobilize(-0.12); x.legit(-4); for (const a of allies(x, x.c.id)) addOp(x, a, x.c.id, -10); } },
      ],
      outcome: 'victory',
      ai: (x) => (strengthRatio(x, x.c.id, x.run.roles['нарушитель']) > 2 ? 'attack' : 'demob'),
    },
  },
  chronicle: {
    victory: '{страна} мобилизацией заставил{страна:оконч} {нарушитель:в} отвести войска из демилитаризованной зоны.',
    war: '{страна} начал{страна:оконч} войну, чтобы восстановить демилитаризованную зону.',
    protest: '{страна} ограничил{страна:оконч_ся} протестом в Лиге Наций после ввода войск {нарушитель:р} в демилитаризованную зону.',
    accepted: '{страна} принял{страна:оконч} ввод войск {нарушитель:р} в демилитаризованную зону.',
    sanctions: '{страна} ввёл{страна:оконч} торговые ограничения против {нарушитель:р}.',
    support: '{страна} подтвердил{страна:оконч} гарантии {сосед:д}.',
    mediate: '{страна} призвал{страна:оконч} к переговорам после ввода войск {нарушитель:р} в демилитаризованную зону.',
  },
};
function setResp(x: StoryCtx, r: string, force = false) {
  const k = `demil.${x.run.roles['нарушитель']}`;
  if (force || !x.worldFlag(k)) x.setWorldFlag(k, r);
}

// ———————————————— 18. Давление на малую страну ————————————————
function pressureTarget(x: StoryCtx): CountryId | undefined {
  const me = x.c;
  const list = x.neighbors().map((n) => x.s.countries[n]).filter((t) => t && t.exists && !t.faction && !t.overlord && t.eco.gdp < me.eco.gdp * 0.3 && strengthRatio(x, t.id, me.id) < 0.5)
    .filter((t) => t.culture === me.culture || me.ai.claims.some((p) => x.s.provinces[p].o === t.id));
  const flagged = (id: string) => ['german.pressure', 'nazi.senate', 'memel.trial'].some((f) => x.flag(f, id) === 1);
  list.sort((a, b) => Number(flagged(b.id)) - Number(flagged(a.id)) || a.eco.gdp - b.eco.gdp);
  return list[0]?.id;
}
function protectorOf(x: StoryCtx, target: CountryId): CountryId | undefined {
  return greatPowers(x).filter((p) => p !== x.c.id && x.opinionOf(p) < 30).sort((a, b) => (relOp(x, target, b) - relOp(x, target, a)))[0];
}
const relOp = (x: StoryCtx, a: CountryId, b: CountryId) => opinion(x.s, a, b);
/** Защитит ли покровитель: не воюет, относится к агрессору плохо и достаточно силён. */
export const protects = (x: StoryCtx, protector: CountryId | undefined, aggressor: CountryId) => {
  const p = protector ? x.s.countries[protector] : undefined;
  if (!p?.exists) return false;
  const busy = x.s.wars.some((w) => w.status === 'active' && w.attackers.members.concat(w.defenders.members).includes(p.id));
  return !busy && relOp(x, p.id, aggressor) < 10 && strengthRatio(x, p.id, aggressor) > 0.6;
};

export const PRESSURE: StoryDef = {
  id: 'ch.pressure', title: 'Давление на соседа', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 365, public: true,
  chance: (x) => {
    if (x.c.regime !== 'aut' || x.atWar() || (!x.isPlayer && x.c.ai.aggression < 0.45)) return 0;
    const t = pressureTarget(x);
    if (!t) return 0;
    return ['german.pressure', 'nazi.senate', 'memel.trial'].some((f) => x.flag(f, t) === 1) ? 0.12 : 0.03;
  },
  setup: (x) => {
    const t = pressureTarget(x);
    if (!t) return false;
    x.run.roles['цель'] = t;
    const p = protectorOf(x, t); if (p) x.run.roles['покровитель'] = p;
    x.set('повод', x.s.countries[t].culture === x.c.culture ? 'притесняет наших соотечественников и запрещает их партию' : 'удерживает земли, населённые нашими соотечественниками');
    x.setWorldFlag(`pressure.${t}`, '');
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:правит}', title: 'Кампания в печати против {цель:р}',
      text: 'Газеты и радио каждый день пишут, что {цель} {повод}. Сторонники нашего курса в {цель:п} ждут поддержки; их организации запрещены, лидеры в тюрьме. Министерство иностранных дел готовит два варианта: прямые требования или «соглашение о дружбе».',
      options: [
        { id: 'agreement', label: 'Предложить соглашение: признать независимость в обмен на «согласованный курс»', hint: 'Мягче · сторонники выходят из тюрем · влияние растёт постепенно', apply: (x) => { x.set('вид', 'соглашение'); x.start('ch.pressure_reply', x.run.roles['цель'], { ...x.run.roles, 'агрессор': x.c.id }, { 'вид': 'соглашение' }); }, next: 's2' },
        { id: 'demands', label: 'Предъявить требования: амнистия и наши люди в правительстве', hint: 'Жёстко · может вызвать сопротивление и вмешательство держав', apply: (x) => { x.set('вид', 'требования'); x.start('ch.pressure_reply', x.run.roles['цель'], { ...x.run.roles, 'агрессор': x.c.id }, { 'вид': 'требования' }); }, next: 's2' },
        { id: 'drop', label: 'Свернуть кампанию', hint: 'Отношения улучшаются · сторонники разочарованы', outcome: 'dropped', apply: (x) => { x.opinion(x.run.roles['цель'], 5, true); } },
      ],
      ai: (x) => (x.flag('pressure.yielded', x.run.roles['цель']) ? 'demands' : 'agreement'),
    },
    s2: {
      doc: 'донесение', source: 'Донесение посольства', title: (x) => (reply(x) === 'accept' ? '{цель} уступает' : reply(x) === 'protector' ? '{цель} под защитой {покровитель:р}' : '{цель} отвергает требования'), delay: [14, 30],
      when: (x) => !!reply(x) || x.stageAge() > 45, wait: 90,
      text: (x) => (reply(x) === 'accept'
        ? 'Правительство {цель:р} приняло наши условия: сторонники нашего курса выходят из тюрем, двое получают министерские посты. Посольство докладывает: независимость {цель:р} теперь держится на нашей доброй воле.'
        : reply(x) === 'protector'
          ? '{покровитель} заявил{покровитель:оконч}, что независимость {цель:р} — «жизненный интерес»; к границе выдвинуты дивизии.'
          : 'Правительство {цель:р} отвергло наши условия и обратилось за поддержкой. Сторонники нашего курса устраивают демонстрации; полиция их разгоняет.'),
      options: [
        { id: 'union', label: 'Объединение: ультиматум и «плебисцит»', hint: 'Государство поглощено · мир возмущён · держатели гарантий решают, воевать ли', when: (x) => reply(x) === 'accept' && Number(x.flag('pressure.yielded', x.run.roles['цель']) ?? 0) >= 2 && !protects(x, x.run.roles['покровитель'], x.c.id), outcome: 'union',
          apply: (x) => { const t = x.run.roles['цель']; absorb(x, t, x.c.id); x.reputation(-12); x.legit(8); for (const p of greatPowers(x)) if (p !== x.c.id) x.opinion(p, -12); return `${x.s.countries[t].name} поглощена: войска вошли без боя, «плебисцит» назначен задним числом.`; } },
        { id: 'consolidate', label: 'Закрепить влияние', hint: 'Отношения + · подготовка следующего шага', when: (x) => reply(x) === 'accept', outcome: 'influence', apply: (x) => { x.opinion(x.run.roles['цель'], 6, true); } },
        { id: 'escalate', label: 'Усилить давление: пограничные инциденты', hint: 'Отношения −15 · волнения у соседа · держава-покровитель настороже', when: (x) => reply(x) !== 'accept', outcome: 'escalated',
          apply: (x) => { const t = x.run.roles['цель']; x.opinion(t, -15, true); for (const p of x.provinces(t).slice(0, 3)) x.s.provinces[p].unrest = Math.min(1, x.s.provinces[p].unrest + 0.08); x.reputation(-3); } },
        { id: 'back', label: 'Отступить на время', hint: 'Престиж страдает', when: (x) => reply(x) !== 'accept', outcome: 'backed', apply: (x) => { x.legit(-3); } },
      ],
      ai: (x) => (reply(x) === 'accept' ? (Number(x.flag('pressure.yielded', x.run.roles['цель']) ?? 0) >= 2 && x.c.ai.aggression > 0.55 ? 'union' : 'consolidate') : reply(x) === 'protector' ? 'back' : 'escalate'),
    },
  },
  chronicle: {
    union: '{страна} поглотил{страна:оконч} {цель:в}.',
    influence: '{цель} принял{цель:оконч} условия {страна:р}: сторонники её курса вошли в правительство.',
    escalated: '{страна} усилил{страна:оконч} давление на {цель:в}: на границе инциденты.',
    backed: '{страна} отступил{страна:оконч}: {цель} под защитой.',
    dropped: '',
  },
};
const reply = (x: StoryCtx) => x.worldFlag(`pressure.${x.run.roles['цель']}`) as string | undefined;

export const PRESSURE_REPLY: StoryDef = {
  id: 'ch.pressure_reply', title: 'Требования соседа', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 30, public: true,
  chance: () => 0,
  first: 's1',
  stages: {
    s1: {
      doc: 'нота', source: 'Нота правительства {агрессор:р}', title: (x) => (x.v('вид') === 'соглашение' ? '{агрессор} предлагает «соглашение о дружбе»' : 'Требования {агрессор:р}'), delay: [2, 6], deadline: 20,
      text: (x) => (x.v('вид') === 'соглашение'
        ? '{агрессор} готов признать нашу независимость и не вмешиваться во внутренние дела, если мы амнистируем его сторонников, допустим их в правительство и будем «согласовывать» внешнюю политику с {агрессор:т}. {покровитель} пока молчит.'
        : '{агрессор} требует освободить его сторонников, отменить запрет их организаций и ввести их лидеров в правительство. Тон ноты — угрожающий; на границе передвижения войск.'),
      options: [
        { id: 'accept', label: (x: StoryCtx) => (x.v('вид') === 'соглашение' ? 'Подписать соглашение' : 'Принять требования'), hint: 'Давление спадает · сторонники соседа в правительстве · следующий шаг будет труднее отвергнуть', outcome: 'accepted',
          apply: (x) => { x.setWorldFlag(`pressure.${x.c.id}`, 'accept'); x.setFlag('pressure.yielded', Number(x.flag('pressure.yielded') ?? 0) + 1); if (x.law('amnesty_policy') === 'mass') x.setLaw('amnesty_policy', 'selective', 1); x.group('security', -5); x.legit(-4); x.opinion(x.run.roles['агрессор'], 8, true); } },
        { id: 'protector', label: 'Просить защиты у {покровитель:р}', hint: 'Если держава вступится — давление остановлено', when: (x) => !!x.run.roles['покровитель'], outcome: 'protector',
          apply: (x) => { const ok = protects(x, x.run.roles['покровитель'], x.run.roles['агрессор']); x.setWorldFlag(`pressure.${x.c.id}`, ok ? 'protector' : 'resist'); if (ok) { x.opinion(x.run.roles['покровитель'], 8, true); return `${x.role('покровитель')!.name} обещает защиту.`; } return `${x.role('покровитель')!.name} отвечает уклончиво: занята своими делами.`; } },
        { id: 'league', label: 'Обратиться в Лигу Наций', hint: 'Сочувствие без помощи', outcome: 'league', apply: (x) => { x.setWorldFlag(`pressure.${x.c.id}`, 'resist'); x.reputation(2); } },
        { id: 'resist', label: 'Отвергнуть и усилить армию', hint: 'Расходы на оборону · сосед раздражён', outcome: 'resist', apply: (x) => { x.setWorldFlag(`pressure.${x.c.id}`, 'resist'); x.budget('military', 0.006); x.stab(2); } },
      ],
      ai: (x) => (protects(x, x.run.roles['покровитель'], x.run.roles['агрессор']) ? 'protector' : x.c.ai.caution > 0.5 ? 'accept' : 'resist'),
    },
  },
  chronicle: {
    accepted: '{страна} принял{страна:оконч} условия {агрессор:р}.',
    protector: '{страна} обратил{страна:оконч_ся} за защитой к {покровитель:д}.',
    league: '{страна} обратил{страна:оконч_ся} в Лигу Наций из-за давления {агрессор:р}.',
    resist: '{страна} отверг{страна:оконч} требования {агрессор:р}.',
  },
};

// ———————————————— 21. Вмешательство в чужую гражданскую войну ————————————————
/** Какую сторону поддерживает режим: левые — правительство «левой» страны, правые диктатуры — мятежников против левых. */
function sympathy(x: StoryCtx): 'gov' | 'rebels' | 'none' {
  const war = x.role('страна_войны');
  if (!war) return 'none';
  const leftGov = x.flag('left.won', war.id) === 1 || war.laws.property === 'state';
  if (x.law('property') === 'state') return leftGov ? 'gov' : 'rebels';
  if (x.c.regime === 'aut' && x.law('constitution') === 'onepart') return leftGov ? 'rebels' : 'gov';
  return 'none';
}
function helpSide(x: StoryCtx, side: 'gov' | 'rebels', k: number) {
  const id = side === 'gov' ? x.run.roles['страна_войны'] : x.run.roles['мятежники'];
  for (const a of Object.values(x.s.armies)) if (a.owner === id) { a.equip = Math.min(1.3, a.equip * (1 + 0.06 * k)); a.ready = Math.min(1, a.ready + 0.03 * k); }
  x.opinion(id, 15 * k, true);
  const other = side === 'gov' ? x.run.roles['мятежники'] : x.run.roles['страна_войны'];
  x.opinion(other, -15 * k, true);
}

/** Гражданская война, начавшаяся в кампании (сюжет «Поляризация»), в крупной чужой стране. */
const civilWarAbroad = (x: StoryCtx) => Object.values(x.s.countries).find((k) => k.exists && !k.faction && k.id !== x.c.id && k.demo.total > 5e6 && x.flag('civilwar', k.id) === 1 && civilWarOf(x, k.id));

export const INTERVENTION: StoryDef = {
  id: 'ch.intervention', title: 'Чужая гражданская война', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 365, public: true,
  chance: (x) => {
    if (!greatPowers(x).includes(x.c.id)) return 0;
    return civilWarAbroad(x) ? 0.2 : 0;
  },
  setup: (x) => {
    if (!x.run.roles['страна_войны']) {
      const war = civilWarAbroad(x);
      if (!war) return false;
      x.run.roles['страна_войны'] = war.id; x.run.roles['мятежники'] = civilWarOf(x, war.id)!.rebels;
    }
    x.set('самолёты', x.between(20, 90)); x.set('добровольцы', roundPeople(x.between(3000, 16000)));
  },
  first: 's1',
  stages: {
    s1: {
      doc: 'донесение', source: 'Донесение разведки', title: 'Гражданская война в {страна_войны:п}: обе стороны просят оружия', delay: [5, 20],
      text: 'Правительство {страна_войны:р} просит продать самолёты и орудия, мятежники — прислать транспортные самолёты и «добровольцев». Иностранная печать пишет, что исход войны решат поставки извне. Лондон и Париж предлагают всем державам соглашение о невмешательстве: эмбарго на оружие обеим сторонам.',
      options: [
        { id: 'gov', label: 'Помогать правительству: оружие и советники', hint: 'Правительство сильнее · мятежники и их покровители враждебны · расходы', apply: (x) => { x.spend(0.0015, 'military'); helpSide(x, 'gov', 1); x.set('сторона', 'gov'); }, next: 's2' },
        { id: 'rebels', label: 'Помогать мятежникам: самолёты и «добровольцы»', hint: 'Мятежники сильнее · опыт боёв для армии · демократии осуждают', apply: (x) => { x.spend(0.0015, 'military'); helpSide(x, 'rebels', 1); x.set('сторона', 'rebels'); x.reputation(-2); }, next: 's2' },
        { id: 'committee', label: 'Соглашение о невмешательстве', hint: 'Эмбарго на оружие обеим сторонам · репутация + · исход решат другие', outcome: 'committee', apply: (x) => { x.reputation(2); x.setWorldFlag('nonintervention', Number(x.worldFlag('nonintervention') ?? 0) + 1); } },
        { id: 'nothing', label: 'Не участвовать', hint: 'Ничего не меняется', outcome: 'nothing' },
      ],
      ai: (x) => { const s = sympathy(x); return s === 'gov' ? 'gov' : s === 'rebels' ? 'rebels' : x.c.regime === 'dem' && x.member('league') ? 'committee' : 'nothing'; },
    },
    s2: {
      doc: 'сводка', source: 'Сводка военного атташе', title: 'Наши поставки в {страна_войны:п}', delay: [60, 120],
      text: 'Переброшены {число:самолёты:самолёт} и около {число:добровольцы:человек} — лётчики, танкисты, инструкторы. Часть грузов перехвачена флотами держав, соблюдающих невмешательство. Атташе пишет: техника показала слабые места, которых не видно на учениях; без новых поставок «наша» сторона начнёт проигрывать.',
      when: (x) => !!civilWarOf(x, x.run.roles['страна_войны']), wait: 30,
      options: [
        { id: 'more', label: 'Увеличить помощь: регулярные части', hint: 'Сторона сильнее · больше потерь и расходов · отношения с другими державами −', outcome: 'escalated', apply: (x) => { x.spend(0.003, 'military'); helpSide(x, x.v('сторона') as 'gov' | 'rebels', 2); x.reputation(-3); x.later('lessons', [90, 180]); } },
        { id: 'keep', label: 'Держать поставки на прежнем уровне', hint: 'Расходы · опыт боёв для армии', outcome: 'sustained', apply: (x) => { x.spend(0.0015, 'military'); helpSide(x, x.v('сторона') as 'gov' | 'rebels', 1); x.later('lessons', [90, 180]); } },
        { id: 'withdraw', label: 'Отозвать добровольцев', hint: 'Сторона ослабнет · отношения с ней хуже', outcome: 'withdrawn', apply: (x) => { x.opinion(x.v('сторона') === 'gov' ? x.run.roles['страна_войны'] : x.run.roles['мятежники'], -10, true); } },
      ],
      ai: (x) => (x.c.ai.aggression > 0.5 ? 'more' : 'keep'),
    },
  },
  later: { lessons: (x) => { x.armyShock(1.03, 1.02); x.news('Опыт чужой войны', 'Военные вернулись с опытом боёв: штабы пересматривают уставы, конструкторы — танки и самолёты.'); } },
  chronicle: {
    escalated: '{страна} отправил{страна:оконч} в {страна_войны:в} регулярные части.',
    sustained: '{страна} продолжает поставки в {страна_войны:в}.',
    withdrawn: '{страна} отозвал{страна:оконч} добровольцев из {страна_войны:р}.',
    committee: '{страна} присоединил{страна:оконч_ся} к соглашению о невмешательстве в войну в {страна_войны:п}.',
    nothing: '',
  },
};

// ———————————————— 22. Морская гонка ————————————————
const NAVAL_RIVAL: Record<string, string> = { GBR: 'JPN', USA: 'JPN', JPN: 'USA', FRA: 'ITA', ITA: 'FRA', DEU: 'GBR' };
export const NAVAL_RACE: StoryDef = {
  id: 'ch.naval_race', title: 'Морские договоры', kind: 'chain', rubric: 'армия', doc: `${N}внешняя-политика`, cooldown: 1460, public: true,
  chance: (x) => (x.worldFlag('naval.treaties') === 1 && x.c.mil.navy > 40 ? 0.12 : x.worldFlag('naval.free') === 1 && x.c.mil.navy > 15 ? 0.04 : 0),
  setup: (x) => { const r = NAVAL_RIVAL[x.c.id]; if (!r || !x.s.countries[r]?.exists) return false; x.run.roles['соперник'] = r; },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад: {должность:морской_министр}', title: 'Морская конференция',
      text: (x) => (x.flag('naval.denounced') === 1
        ? 'На морской конференции в Лондоне наша делегация требует равенства тоннажа с крупнейшими флотами. Англичане и американцы отказывают. Без договора мы свободны строить, сколько позволит казна, — но и они тоже.'
        : x.worldFlag('naval.free') === 1
          ? 'Договорные пределы больше не действуют: {соперник} закладывает линкоры сверх прежних квот. Адмиралы просят ответной программы.'
          : 'На морской конференции в Лондоне делегации обсуждают продление договоров. Япония требует равенства тоннажа и грозит уйти. Без договоров начнётся гонка, а {соперник} уже готовит новые закладки.'),
      options: [
        { id: 'leave', label: 'Выйти из конференции и строить без ограничений', hint: 'Флот растёт быстрее · расходы · соперники ответят', when: (x) => x.flag('naval.denounced') === 1, outcome: 'race',
          apply: (x) => { x.setWorldFlag('naval.free', 1); x.setWorldFlag('naval.treaties', 0); x.budget('military', 0.006); x.opinion(x.run.roles['соперник'], -8, true); } },
        { id: 'parity', label: 'Остаться при равенстве тоннажа', hint: 'Требуется согласие соперников · вероятнее всего отказ', when: (x) => x.flag('naval.denounced') === 1, outcome: 'stayed', apply: (x) => { x.setFlag('naval.denounced', 0); x.reputation(2); } },
        { id: 'quality', label: 'Подписать договор об ограничении размеров кораблей', hint: 'Без квот тоннажа · гонка медленнее', when: (x) => x.flag('naval.denounced') !== 1 && x.worldFlag('naval.free') !== 1, outcome: 'treaty', apply: (x) => { x.reputation(2); x.opinion(x.run.roles['соперник'], 2); } },
        { id: 'match', label: 'Ответная программа: новые линкоры и авианосцы', hint: 'Расходы · флот растёт · верфям нужны рабочие', when: (x) => x.flag('naval.denounced') !== 1, outcome: 'race', apply: (x) => { x.budget('military', 0.005); x.group('workers', 2); x.setFlag('naval.race', 1); } },
        { id: 'restraint', label: 'Не втягиваться в гонку', hint: 'Экономия · адмиралы недовольны · соперник получает перевес', when: (x) => x.flag('naval.denounced') !== 1, outcome: 'restraint', apply: (x) => { x.group('security', -5); } },
      ],
      ai: (x) => (x.flag('naval.denounced') === 1 ? 'leave' : x.worldFlag('naval.free') === 1 ? (x.c.ai.caution > 0.5 && x.c.eco.debt > x.gdp() ? 'restraint' : 'match') : 'quality'),
    },
  },
  chronicle: {
    race: '{страна} начал{страна:оконч} строить флот без договорных ограничений.',
    treaty: '{страна} подписал{страна:оконч} новый морской договор об ограничении размеров кораблей.',
    stayed: '{страна} остал{страна:оконч_ся} в системе морских договоров.',
    restraint: '{страна} отказал{страна:оконч_ся} от гонки морских вооружений.',
  },
};

// ———————————————— Перевооружение или бюджет ————————————————
function threat(x: StoryCtx): CountryId | undefined {
  return Object.values(x.s.countries).filter((k) => k.exists && !k.faction && k.id !== x.c.id && k.eco.budget.military > Math.max(0.06, x.c.eco.budget.military * 1.8) && k.eco.gdp > x.gdp() * 0.4
    && (x.c.ai.rivals.includes(k.id) || k.ai.rivals.includes(x.c.id) || x.opinionOf(k.id) < -10 || (k.regime === 'aut' && k.eco.gdp > x.gdp() * 0.8)))
    .sort((a, b) => b.eco.gdp * b.eco.budget.military - a.eco.gdp * a.eco.budget.military)[0]?.id;
}
export const REARMAMENT: StoryDef = {
  id: 'ch.rearmament', title: 'Перевооружение', kind: 'chain', rubric: 'армия', doc: `${N}внешняя-политика`, cooldown: 1095,
  chance: (x) => (x.c.regime !== 'dem' || !threat(x) ? 0 : x.flag('rearm.debate') === 1 ? 0.2 : 0.04),
  setup: (x) => { x.run.roles['угроза'] = threat(x)!; x.set('их_доля', x.role('угроза')!.eco.budget.military); x.set('наша_доля', x.c.eco.budget.military); x.setFlag('rearm.debate', 0); },
  first: 's1',
  stages: {
    s1: {
      doc: 'доклад', source: 'Доклад комитета обороны', title: 'Штабы просят пятилетнюю программу', delay: [20, 60],
      text: '{угроза} тратит на вооружение {процент:их_доля} своего выпуска, мы — {процент:наша_доля}. Штабы считают, что через три-четыре года её авиация превзойдёт нашу. Казначейство предупреждает: большая программа — это займы или новые налоги; профсоюзы и пацифисты против «гонки вооружений».',
      options: [
        { id: 'big', label: 'Большая программа: авиация, флот, армия', hint: 'Военный бюджет +1,2% ВВП · займы или налоги · заводы получают заказы', apply: (x) => { x.budget('military', 0.012); x.group('business', 4); x.group('workers', 2); x.group('youth', -3); x.later('cost', [300, 420]); }, next: 's2' },
        { id: 'air', label: 'Приоритет — авиация и противовоздушная оборона', hint: 'Военный бюджет +0,6% ВВП · главная угроза — с воздуха', apply: (x) => { x.budget('military', 0.006); }, next: 's2' },
        { id: 'treaties', label: 'Опора на договоры и Лигу Наций', hint: 'Без расходов · военные недовольны · отставание растёт', outcome: 'diplomacy', apply: (x) => { x.group('security', -6); x.setWorldFlag('appeasement', Number(x.worldFlag('appeasement') ?? 0) + 1); } },
      ],
      ai: (x) => (x.c.ai.caution > 0.5 ? 'air' : 'big'),
    },
    s2: {
      doc: 'газета', source: '{издание:делов}', title: 'Верфям и заводам не хватает рабочих', delay: [120, 240],
      text: 'Военные заказы упёрлись в нехватку квалифицированных рабочих: станочников и клепальщиков переманивают друг у друга, зарплаты растут. Профсоюзы готовы допустить к работе неквалифицированных, если правительство даст гарантии на будущее.',
      options: [
        { id: 'unions', label: 'Договориться с профсоюзами', hint: 'Рабочие + · программа идёт быстрее', outcome: 'agreement', apply: (x) => { x.group('workers', 4); x.growth(0.002); } },
        { id: 'conscription', label: 'Ввести выборочный призыв', hint: 'Армия растёт · молодёжь недовольна', outcome: 'conscription', apply: (x) => { if (x.law('conscription') === 'volunteer') x.setLaw('conscription', 'selective', 0.3); x.group('youth', -6); } },
        { id: 'stretch', label: 'Растянуть программу', hint: 'Дешевле · отставание сохраняется', outcome: 'stretched', apply: (x) => { x.budget('military', -0.003); } },
      ],
      ai: () => 'unions',
    },
  },
  later: { cost: (x) => { x.inflation(0.004); x.news('Цена перевооружения', 'Казначейство просит новый заём на оборону; оппозиция требует налога на военные прибыли.'); } },
  chronicle: {
    agreement: '{страна} начал{страна:оконч} большую программу перевооружения.',
    conscription: 'В {страна:п} введён выборочный призыв.',
    stretched: '{страна} растягивает программу перевооружения.',
    diplomacy: '{страна} отказал{страна:оконч_ся} от большой программы вооружений, полагаясь на договоры.',
  },
};

// ———————————————— Нейтралитет ————————————————
function foreignWar(x: StoryCtx) {
  return x.s.wars.find((w) => w.status === 'active' && !w.attackers.members.concat(w.defenders.members).includes(x.c.id) && !x.s.countries[w.attackers.leader]?.faction && (x.s.countries[w.attackers.leader]?.eco.gdp ?? 0) > 50);
}
export const NEUTRALITY: StoryDef = {
  id: 'ch.neutrality', title: 'Закон о нейтралитете', kind: 'chain', rubric: 'внешняя', doc: `${N}внешняя-политика`, cooldown: 365, public: true,
  chance: (x) => (x.flag('neutrality') === 1 && foreignWar(x) ? 0.25 : 0),
  setup: (x) => { const w = foreignWar(x); if (!w) return false; x.run.roles['агрессор'] = w.attackers.leader; x.run.roles['жертва'] = w.defenders.leader; },
  first: 's1',
  stages: {
    s1: {
      doc: 'газета', source: '{издание:правит}', title: 'Конгресс обсуждает закон о нейтралитете', delay: [10, 40],
      text: 'Срок закона о нейтралитете истекает. Изоляционисты требуют запретить не только продажу оружия, но и займы воюющим странам — «чтобы банкиры снова не втянули нас в чужую войну». Сторонники помощи жертвам агрессии ({жертва}) хотят дать президенту право различать агрессора и жертву.',
      options: [
        { id: 'strict', label: 'Строгий нейтралитет: эмбарго на оружие и займы всем', hint: 'Изоляционисты довольны · жертва агрессии без оружия', outcome: 'strict', apply: (x) => { x.group('rural', 4); x.opinion(x.run.roles['жертва'], -5); x.setFlag('neutrality', 1); } },
        { id: 'cash', label: '«Плати и вези»: только за наличные и на чужих судах', hint: 'Торговля идёт · выгодно морским державам', outcome: 'cash', apply: (x) => { x.group('business', 4); x.growth(0.001); x.opinion(x.run.roles['жертва'], 3); } },
        { id: 'discretion', label: 'Право президента назвать агрессора', hint: 'Жертве помогают · агрессор враждебен · изоляционисты против', outcome: 'discretion', apply: (x) => { x.opinion(x.run.roles['агрессор'], -12, true); x.opinion(x.run.roles['жертва'], 10, true); x.group('rural', -4); x.setFlag('neutrality', 0); } },
      ],
      ai: () => 'strict',
    },
  },
  chronicle: {
    strict: '{страна} продлил{страна:оконч} закон о нейтралитете: эмбарго на оружие и займы воюющим.',
    cash: '{страна} перешл{страна:оконч} к торговле с воюющими «за наличные».',
    discretion: '{страна} дал{страна:оконч} президенту право назвать агрессора.',
  },
};

export const FOREIGN_1936: StoryDef[] = [TREATY_BREACH, TREATY_RESPONSE, PRESSURE, PRESSURE_REPLY, INTERVENTION, NAVAL_RACE, REARMAMENT, NEUTRALITY];
