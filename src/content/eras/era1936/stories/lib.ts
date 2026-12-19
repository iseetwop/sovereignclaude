/**
 * Общие условия и справочники сюжетов 1936 г. Условия читают только состояние кампании —
 * никаких календарных дат (§2 оригинала; проверяет tests/stories.test.ts).
 */
import type { StoryCtx } from '../../types';
import type { Country } from '../../../../core/types';
import { prov } from '../../../../core/map/world';
import { militaryStrength } from '../../../../core/systems/military';

export const KEY = ['DEU', 'SOV', 'GBR', 'FRA', 'USA', 'ITA', 'JPN', 'CHN', 'POL', 'ESP'];

/** Парламентское правление: правительство зависит от палаты и свободных выборов. */
export const parliamentary = (c: Country) => c.laws.elections === 'free' && !!c.legislature && ['parl', 'constmon', 'pres'].includes(c.laws.constitution);
export const authoritarian = (c: Country) => c.regime === 'aut';
export const deficitShare = (c: Country) => (c.eco.expense - c.eco.revenue) / Math.max(1e-6, c.eco.expense);
/** Средняя радикальность влиятельных групп — мера поляризации общества. */
export const polarization = (c: Country) => c.groups.reduce((a, g) => a + g.influence * g.radical, 0);
export const repressive = (c: Country) => c.laws.police === 'repressive' || c.laws.police === 'mass';
/** Главный торговый порт (для стран с известным портом), иначе — крупнейший приморский город по данным карты. */
const PORTS: Record<string, string> = {
  DEU: 'Гамбург', FRA: 'Марсель', GBR: 'Ливерпуль', USA: 'Нью-Йорк', ITA: 'Генуя', SOV: 'Одесса', JPN: 'Иокогама', CHN: 'Шанхай',
  POL: 'Гдыня', ESP: 'Барселона', NLD: 'Роттердам', BEL: 'Антверпен', SWE: 'Гётеборг', NOR: 'Берген', DNK: 'Копенгаген', GRC: 'Пирей',
  TUR: 'Стамбул', ROU: 'Констанца', YUG: 'Сплит', BRA: 'Рио-де-Жанейро', ARG: 'Буэнос-Айрес', CAN: 'Монреаль', AUS: 'Сидней', PRT: 'Лиссабон',
  FIN: 'Хельсинки', EST: 'Таллин', LVA: 'Рига', LTU: 'Клайпеда', BGR: 'Варна', MEX: 'Веракрус', CHL: 'Вальпараисо', EGY: 'Александрия',
};
const LANDLOCKED = new Set(['CSK', 'AUT', 'HUN', 'CHE', 'BOL', 'PRY', 'AFG', 'MNG', 'TUV', 'TIB', 'LUX', 'ETH', 'NEA', 'SHX', 'XJG']);
export const mainPort = (x: StoryCtx): string | undefined => (LANDLOCKED.has(x.c.id) ? undefined : PORTS[x.c.id] ?? x.port());
export const hasPort = (x: StoryCtx) => !!mainPort(x);
export const navy = (c: Country) => c.mil.navy;

/** Есть ли где-то в мире репрессии или гражданская война (источник беженцев). */
export function refugeeSource(x: StoryCtx): string | undefined {
  const list = Object.values(x.s.countries).filter((k) => k.exists && !k.faction && k.id !== x.c.id && (
    k.laws.police === 'mass' || k.laws.minorities === 'discrimination' || x.s.wars.some((w) => w.status === 'active' && (w.attackers.members.concat(w.defenders.members)).some((m) => x.s.countries[m]?.faction?.of === k.id))
  ));
  return list.length ? x.pick(list).id : undefined;
}

/** Вымышленные персонажи эпохи (пометка «персонаж вымышленный» — в источнике документа). */
const NAMES: Record<string, string[]> = {
  DEU: ['Курт Вебер', 'Ханс Мюллер', 'Эрих Фогель', 'Пауль Шрёдер'],
  FRA: ['Жан Лемер', 'Пьер Бодуэн', 'Луи Марешаль', 'Анри Дюкло'],
  GBR: ['Артур Беннет', 'Джордж Хейворд', 'Томас Уэлдон', 'Генри Колфилд'],
  USA: ['Чарльз Холт', 'Джеймс Брэдли', 'Уолтер Кинг', 'Фрэнк Морроу'],
  ITA: ['Марио Рицци', 'Карло Бенетти', 'Альдо Ферраро', 'Джино Сальви'],
  SOV: ['Иван Громов', 'Пётр Сафонов', 'Алексей Воронин', 'Николай Ладыгин'],
  JPN: ['Кэндзи Ямада', 'Хироси Итō', 'Сабуро Мори', 'Тадаси Огава'],
  CHN: ['Ли Вэньхуа', 'Чжан Минда', 'Ван Цзюнь', 'Чэнь Гохуэй'],
  POL: ['Ян Ковальский', 'Анджей Вишневский', 'Тадеуш Новак', 'Збигнев Лис'],
  ESP: ['Хосе Ортега', 'Мануэль Риверо', 'Антонио Соса', 'Луис Пардо'],
  '*': ['Карл Ланге', 'Виктор Стан', 'Антон Мирек', 'Николай Петров'],
};
export const fictional = (x: StoryCtx, code?: string) => x.pick(NAMES[code ?? x.c.id] ?? NAMES['*']);

/** Крупный банк страны (вымышленный). */
const BANKS: Record<string, string> = {
  FRA: 'Национальный учётный банк', GBR: 'Банк «Мидленд и Колонии»', DEU: 'Рейнский кредитный банк', USA: 'Банк «Континентал Траст»',
  ITA: 'Банк «Лациум»', ESP: 'Иберийский банк', POL: 'Земельный банк', AUT: 'Венский кредитный банк', CSK: 'Пражский торговый банк',
};
export const bank = (x: StoryCtx) => BANKS[x.c.id] ?? 'Национальный банк';

/** Правящая партия (реальные партии 1936 г. — SYSTEMS.md, §2) и главные силы слева и справа. */
export const PARTIES: Record<string, { ruling: string; left: string; right: string }> = {
  FRA: { ruling: 'Радикальная партия', left: 'Народный фронт', right: 'Национальный фронт' },
  GBR: { ruling: 'Консервативная партия', left: 'Лейбористская партия', right: 'Британский союз фашистов' },
  ESP: { ruling: 'Радикальная партия', left: 'Народный фронт', right: 'Испанская конфедерация автономных правых' },
  USA: { ruling: 'Демократическая партия', left: 'Социалистическая партия', right: 'Республиканская партия' },
  BEL: { ruling: 'Католическая партия', left: 'Рабочая партия', right: 'Рексисты' },
  NLD: { ruling: 'Антиреволюционная партия', left: 'Социал-демократическая рабочая партия', right: 'Национал-социалистическое движение' },
  CSK: { ruling: 'Аграрная партия', left: 'Социал-демократы', right: 'Судетско-немецкая партия' },
  SWE: { ruling: 'Социал-демократическая партия', left: 'Коммунистическая партия', right: 'Правая партия' },
  POL: { ruling: 'Беспартийный блок сотрудничества с правительством', left: 'Польская социалистическая партия', right: 'Национальная партия' },
  JPN: { ruling: 'Минсэйто', left: 'Социальная массовая партия', right: 'Сэйюкай' },
};
export const party = (c: Country, side: 'ruling' | 'left' | 'right') => PARTIES[c.id]?.[side] ?? (side === 'ruling' ? 'правящая партия' : side === 'left' ? 'левые партии' : 'правые партии');

/**
 * Возможные главы правительства, если кабинет падёт (реальные политики, активные в 1936 г.).
 * Их назначение в кампании — симуляция (правило 8).
 */
export const CANDIDATES: Record<string, { name: string; side: 'left' | 'center' | 'right' }[]> = {
  FRA: [{ name: 'Альбер Сарро', side: 'center' }, { name: 'Камиль Шотан', side: 'center' }, { name: 'Эдуар Даладье', side: 'center' }, { name: 'Леон Блюм', side: 'left' }, { name: 'Пьер-Этьен Фланден', side: 'right' }],
  GBR: [{ name: 'Невилл Чемберлен', side: 'right' }, { name: 'Энтони Иден', side: 'center' }, { name: 'Клемент Эттли', side: 'left' }],
  ESP: [{ name: 'Мануэль Асанья', side: 'left' }, { name: 'Сантьяго Касарес Кирога', side: 'left' }, { name: 'Франсиско Ларго Кабальеро', side: 'left' }, { name: 'Хосе Мария Хиль-Роблес', side: 'right' }, { name: 'Алехандро Леррус', side: 'center' }],
  BEL: [{ name: 'Поль-Анри Спаак', side: 'left' }, { name: 'Поль ван Зеланд', side: 'center' }],
  CSK: [{ name: 'Милан Годжа', side: 'center' }],
  JPN: [{ name: 'Коки Хирота', side: 'center' }, { name: 'Сэндзюро Хаяси', side: 'right' }, { name: 'Фумимаро Коноэ', side: 'center' }],
  POL: [{ name: 'Фелициан Славой-Складковский', side: 'right' }, { name: 'Мариан Зындрам-Костялковский', side: 'center' }],
};
/** Кандидат в главы правительства; `first` — чаще первый в списке (самый вероятный по раскладу 1936 г.). */
export function newPremier(x: StoryCtx, side: 'left' | 'center' | 'right' | 'any' = 'any', first = false): string {
  const list = (CANDIDATES[x.c.id] ?? []).filter((p) => p.name !== x.c.ruler.name && (side === 'any' || p.side === side));
  if (!list.length) return '';
  return first && x.chance(0.75) ? list[0].name : x.pick(list).name;
}

/**
 * Связная область страны вокруг провинции, дальней от столицы: так мятеж или автономия занимает
 * сплошной край, а не разрозненные провинции. Доля — от населения метрополии.
 */
export function regionAway(x: StoryCtx, share: number, country?: string): number[] {
  const own = x.provinces(country);
  const set = new Set(own);
  const cap = x.s.countries[country ?? x.c.id].capital;
  const cp = prov(cap);
  const far = own.filter((p) => p !== cap).sort((a, b) => dist(prov(b), cp) - dist(prov(a), cp));
  if (!far.length) return [];
  const total = own.reduce((a, p) => a + x.s.provinces[p].pop, 0);
  const out: number[] = [];
  const seen = new Set<number>([cap]);
  const queue = [far[Math.floor(x.rand() * Math.min(3, far.length))]];
  let pop = 0;
  while (queue.length && pop < total * share) {
    const p = queue.shift()!;
    if (seen.has(p)) continue;
    seen.add(p);
    out.push(p);
    pop += x.s.provinces[p].pop;
    for (const n of prov(p).nb) if (set.has(n) && !seen.has(n)) queue.push(n);
  }
  return out;
}
const dist = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180));

/** Сила армий двух стран (отношение a к b), по механике ядра. */
export const strengthRatio = (x: StoryCtx, a: string, b: string) => militaryStrength(x.s, a) / Math.max(1e-6, militaryStrength(x.s, b));

/** Великие державы (по выпуску): участники мировых сюжетов. */
export const greatPowers = (x: StoryCtx) => ['GBR', 'FRA', 'DEU', 'ITA', 'SOV', 'USA', 'JPN'].filter((id) => x.s.countries[id]?.exists && !x.s.countries[id].faction);

/** Идёт ли гражданская война в стране (против повстанцев ядра). */
export function civilWarOf(x: StoryCtx, country: string): { war: string; rebels: string } | undefined {
  for (const w of x.s.wars) {
    if (w.status !== 'active') continue;
    const side = w.attackers.members.concat(w.defenders.members);
    if (!side.includes(country)) continue;
    const r = side.find((m) => x.s.countries[m]?.faction?.of === country);
    if (r) return { war: w.id, rebels: r };
  }
  return undefined;
}

/** Число людей с округлением, чтобы в тексте не было ложной точности. */
export const roundPeople = (n: number) => (n > 10000 ? Math.round(n / 1000) * 1000 : n > 1000 ? Math.round(n / 100) * 100 : Math.max(1, Math.round(n)));

/** Самая слабая по лояльности группировка из номинально подчинённых Нанкину. */
export function weakestWarlord(x: StoryCtx, list: string[]): string | undefined {
  const cands = list.filter((id) => x.s.countries[id]?.exists && x.s.countries[id].overlord?.id === x.c.id);
  return cands.sort((a, b) => (x.s.countries[a].overlord!.loyalty - x.s.countries[b].overlord!.loyalty))[0];
}

/**
 * Поглощение государства: его земли (с колониями) переходят к другому, войска распускаются.
 * Используется только как исход сюжета, к которому привело состояние кампании.
 */
export function absorb(x: StoryCtx, id: string, to: string) {
  const s = x.s;
  const k = s.countries[id];
  if (!k?.exists) return;
  for (let p = 0; p < s.provinces.length; p++) {
    const ps = s.provinces[p];
    if (ps.o === id) { ps.o = to; ps.c = to; ps.integ = 0.2; }
    else if (ps.c === id) ps.c = ps.o;
  }
  s.mapRev++;
  for (const a of Object.values(s.armies)) if (a.owner === id) delete s.armies[a.id];
  for (const o of s.organizations) o.members = o.members.filter((m) => m !== id);
  k.organizations = [];
  k.exists = false;
  x.news(`${k.name} прекращает существование`, `Территория государства перешла под власть страны ${s.countries[to].name}.`, true);
}
