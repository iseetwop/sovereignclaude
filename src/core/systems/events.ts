/**
 * Причинные события: вероятность каждого зависит от состояния страны (§5 оригинала — мир не случаен,
 * а реагирует). Для игрока событие — решение с вариантами; для ИИ — выбор по его характеру.
 * Также: мировая конъюнктура (нефть, цикл) и восстания.
 */
import type { Country, CountryId, Decision, GameState, NewsRubric, ProvinceId } from '../types';
import { geoByCode, WORLD } from '../content';
import { CULTURE_NAME } from '../content';
import { prov, provinceNames } from '../map/world';
import { rand, chance, weighted } from '../rng';
import {
  clamp, nextId, news, chronicle, isPlayer, lastEvent, ownedProvs, warsOf, addOpinion, living, ctrlProvs, setControl,
} from '../state';
import { spend, earn, borrowMarket, marketAccess, gdpPerCapita, declareDefault, BUDGET_LINES } from './economy';
import { bumpGroup, computeInfluence } from './politics';
import { applyLosses } from './population';
import { declareWar } from './war';
import { opinion, neighbors } from './diplomacy';
import { money, people, pct } from '../format';
import { militaryQualityCap } from './military';
import { URGENT_EVENTS } from '../urgency';
import type { GroupId } from '../content';

const group = (c: Country, id: string) => c.groups.find((g) => g.id === id)!;
const SEISMIC = new Set(['japan', 'anat', 'iran', 'andes', 'mesoam', 'seasia', 'cauc', 'levant', 'casia', 'oce']);
const STORMS = new Set(['carib', 'mesoam', 'seasia', 'sasia', 'china', 'eafr', 'japan', 'oce', 'korea']);
const DROUGHT = new Set(['wafr', 'eafr', 'sasia', 'arab', 'maghreb', 'safr', 'oce', 'iran', 'casia', 'mesoam', 'levant', 'egypt']);

interface Opt { id: string; label: string; hint: string; apply: (s: GameState, c: Country, d: any) => string }
interface EventDef {
  id: string;
  rubric: NewsRubric;
  cooldown: number;
  chance: (s: GameState, c: Country) => number;
  prepare?: (s: GameState, c: Country) => any | null;
  onFire?: (s: GameState, c: Country, d: any) => void;
  title: (s: GameState, c: Country, d: any) => string;
  text: (s: GameState, c: Country, d: any) => string;
  options: (s: GameState, c: Country, d: any) => Opt[];
  fallback: string;
  ai: (s: GameState, c: Country, d: any) => string;
  /** важность для мировой ленты, если событие у другой страны */
  worldNews?: number;
}

function pickProvince(s: GameState, c: Country, filter?: (p: ProvinceId) => boolean): ProvinceId | null {
  const list = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id && (!filter || filter(p)));
  if (!list.length) return null;
  return weighted(s, list.map((p) => [p, Math.sqrt(s.provinces[p].pop + 1)] as [ProvinceId, number]));
}
const pname = (p: ProvinceId) => provinceNames()[p];
const gdpShare = (c: Country, share: number, min = 0.002) => Math.max(min, c.eco.gdp * share);

export const EVENTS: EventDef[] = [
  {
    id: 'strike', rubric: 'national', cooldown: 240, worldNews: 0,
    chance: (s, c) => { const a = group(c, 'workers').approval; return a < 40 ? ((40 - a) / 40) * 0.09 : 0; },
    onFire: (s, c) => { c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.003; },
    title: (s, c) => 'Волна забастовок',
    text: (s, c) => `Профсоюзы останавливают предприятия: требуют индексации зарплат и гарантий занятости. Одобрение работников — ${Math.round(group(c, 'workers').approval)}.`,
    options: (s, c) => [
      { id: 'concede', label: 'Пойти на уступки', hint: `Выплаты ≈ ${money(gdpShare(c, 0.002))}; работники довольны, бизнес недоволен`, apply: (s, c) => { spend(c, 'social', gdpShare(c, 0.002)); bumpGroup(c, 'workers', 12); bumpGroup(c, 'business', -4); return 'Требования частично удовлетворены.'; } },
      { id: 'police', label: 'Разогнать пикеты', hint: 'Порядок восстановлен силой; рабочие и специалисты возмущены', apply: (s, c) => { bumpGroup(c, 'workers', -10); bumpGroup(c, 'specialists', -4); bumpGroup(c, 'security', 3); group(c, 'workers').radical = clamp(group(c, 'workers').radical - 0.1, 0, 1); c.legitimacy = clamp(c.legitimacy - 2, 0, 100); return 'Забастовки подавлены.'; } },
      { id: 'wait', label: 'Выжидать', hint: 'Производство простаивает дольше', apply: (s, c) => { c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.004; bumpGroup(c, 'workers', -3); return 'Забастовки затухают сами, экономика потеряла темп.'; } },
    ],
    fallback: 'wait',
    ai: (s, c) => (c.regime === 'aut' ? 'police' : c.eco.treasury > c.eco.expense / 12 ? 'concede' : 'wait'),
  },
  {
    id: 'protests', rubric: 'national', cooldown: 300, worldNews: 1,
    chance: (s, c) => { const a = (group(c, 'youth').approval + group(c, 'specialists').approval) / 2; return a < 38 && c.stability < 55 ? ((38 - a) / 38) * 0.08 : 0; },
    title: () => 'Массовые протесты',
    text: (s, c) => `На улицы крупных городов вышли десятки тысяч человек — прежде всего молодёжь и специалисты. Стабильность — ${Math.round(c.stability)}.`,
    options: (s, c) => [
      { id: 'dialogue', label: 'Начать диалог', hint: 'Круглый стол с лидерами протеста: легитимность растёт, чиновники недовольны', apply: (s, c) => { c.legitimacy = clamp(c.legitimacy + 3, 0, 100); bumpGroup(c, 'youth', 8); bumpGroup(c, 'specialists', 8); bumpGroup(c, 'officials', -5); return 'Начаты переговоры с протестующими.'; } },
      { id: 'crackdown', label: 'Жёстко подавить', hint: 'Краткосрочный порядок ценой легитимности и осуждения за рубежом', apply: (s, c) => { bumpGroup(c, 'youth', -12); bumpGroup(c, 'specialists', -12); bumpGroup(c, 'security', 4); c.flags.stabShock = (c.flags.stabShock ?? 0) + 4; c.legitimacy = clamp(c.legitimacy - (c.laws.press === 'free' ? 8 : 3), 0, 100); for (const x of living(s)) if (x.regime === 'dem' && x.id !== c.id) addOpinion(s, x.id, c.id, -6, 'crackdown', 720); return 'Протесты подавлены.'; } },
      { id: 'resign', label: 'Отправить правительство в отставку', hint: 'Новое правительство получает кредит доверия; аппарат недоволен', apply: (s, c) => { c.legitimacy = clamp(c.legitimacy + 6, 0, 100); c.flags.honeymoon = (c.flags.honeymoon ?? 0) + 5; for (const g of c.groups) bumpGroup(c, g.id as GroupId, 4); bumpGroup(c, 'officials', -8); return 'Сформирован новый кабинет.'; } },
    ],
    fallback: 'dialogue',
    ai: (s, c) => (c.regime === 'aut' ? 'crackdown' : c.regime === 'hyb' ? (rand(s) < 0.5 ? 'crackdown' : 'dialogue') : 'resign'),
  },
  {
    id: 'coup_plot', rubric: 'national', cooldown: 720, worldNews: 1,
    chance: (s, c) => { const a = group(c, 'security').approval; return c.regime !== 'dem' && a < 32 ? ((32 - a) / 32) * 0.06 : 0; },
    title: () => 'Заговор в армии',
    text: (s, c) => `Спецслужбы докладывают о заговоре среди высших офицеров. Одобрение силовых структур — ${Math.round(group(c, 'security').approval)}.`,
    options: (s, c) => [
      { id: 'purge', label: 'Провести чистку', hint: 'Аресты генералов: заговор сорван, боеспособность армии снижается', apply: (s, c) => { bumpGroup(c, 'security', -6); group(c, 'security').radical = clamp(group(c, 'security').radical - 0.3, 0, 1); for (const a of Object.values(s.armies)) if (a.owner === c.id) a.equip = Math.max(0.2, a.equip * 0.95); c.stability = clamp(c.stability - 3, 0, 100); return 'Чистка проведена.'; } },
      { id: 'appease', label: 'Умиротворить военных', hint: 'Оборонный бюджет +0,5% ВВП, премии и звания', apply: (s, c) => { c.eco.budget.military += 0.005; bumpGroup(c, 'security', 15); return 'Военные получили щедрые прибавки.'; } },
      { id: 'ignore', label: 'Не реагировать', hint: 'Риск переворота около 50%', apply: (s, c) => (rand(s) < 0.5 ? coup(s, c) : 'Заговорщики не решились выступить.') },
    ],
    fallback: 'ignore',
    ai: (s, c) => (c.eco.treasury > c.eco.expense / 12 ? 'appease' : 'purge'),
  },
  {
    id: 'scandal', rubric: 'national', cooldown: 360, worldNews: 0,
    chance: (s, c) => (c.regime === 'aut' ? 0 : c.laws.corruption === 'lax' ? 0.03 : c.laws.corruption === 'standard' ? 0.012 : 0.003),
    title: () => 'Коррупционный скандал',
    text: (s, c) => 'Журналисты опубликовали материалы о хищениях в крупном государственном контракте. Фигурируют высокопоставленные чиновники.',
    options: (s, c) => [
      { id: 'investigate', label: 'Независимое расследование', hint: 'Легитимность растёт, аппарат недоволен', apply: (s, c) => { c.legitimacy = clamp(c.legitimacy + 3, 0, 100); bumpGroup(c, 'officials', -8); bumpGroup(c, 'specialists', 5); return 'Возбуждены уголовные дела.'; } },
      { id: 'cover', label: 'Замять дело', hint: c.laws.press === 'free' ? 'При свободной прессе это не пройдёт незамеченным' : 'Подконтрольные СМИ промолчат', apply: (s, c) => { const free = c.laws.press === 'free'; c.legitimacy = clamp(c.legitimacy - (free ? 6 : 1), 0, 100); if (free) bumpGroup(c, 'specialists', -6); bumpGroup(c, 'officials', 3); return 'Дело замято.'; } },
    ],
    fallback: 'cover',
    ai: (s, c) => (c.regime === 'dem' ? 'investigate' : 'cover'),
  },
  {
    id: 'earthquake', rubric: 'national', cooldown: 720, worldNews: 1,
    chance: (s, c) => { const r = geoByCode(c.id)?.region; return r && SEISMIC.has(r) ? 0.003 * Math.sqrt(ownedProvs(s, c.id).length) : 0; },
    prepare: (s, c) => { const p = pickProvince(s, c); return p === null ? null : { prov: p, deaths: Math.round(s.provinces[p].pop * (0.0002 + rand(s) * 0.0015)) }; },
    onFire: (s, c, d) => { s.provinces[d.prov].dmg = Math.min(0.8, s.provinces[d.prov].dmg + 0.25); applyLosses(s, c, d.prov, d.deaths); },
    title: (s, c, d) => `Землетрясение: ${pname(d.prov)}`,
    text: (s, c, d) => `Мощные подземные толчки разрушили жилые кварталы и дороги. Погибли около ${people(d.deaths)}; выпуск провинции упал.`,
    options: (s, c, d) => [
      { id: 'full', label: 'Масштабная помощь', hint: `≈ ${money(gdpShare(c, 0.0015))}: восстановление быстрее, люди благодарны`, apply: (s, c, d) => { spend(c, 'relief', gdpShare(c, 0.0015)); s.provinces[d.prov].dmg = Math.max(0, s.provinces[d.prov].dmg - 0.12); for (const g of ['workers', 'rural', 'pensioners'] as GroupId[]) bumpGroup(c, g, 4); return 'Развёрнута масштабная помощь.'; } },
      { id: 'min', label: 'Минимальная помощь', hint: 'Экономия денег; пострадавшие недовольны', apply: (s, c, d) => { spend(c, 'relief', gdpShare(c, 0.0003, 0.001)); for (const g of ['workers', 'rural'] as GroupId[]) bumpGroup(c, g, -5); return 'Выделена минимальная помощь.'; } },
      { id: 'intl', label: 'Попросить международную помощь', hint: 'Помощь придёт от дружественных стран; удар по престижу', apply: (s, c) => intlAid(s, c, 0.001) },
    ],
    fallback: 'min',
    ai: (s, c) => (gdpPerCapita(c) < 5000 ? 'intl' : 'full'),
  },
  {
    id: 'storm', rubric: 'national', cooldown: 365, worldNews: 0,
    chance: (s, c) => { const r = geoByCode(c.id)?.region; return r && STORMS.has(r) ? 0.004 * Math.sqrt(ownedProvs(s, c.id).filter((p) => prov(p).coast).length) : 0; },
    prepare: (s, c) => { const p = pickProvince(s, c, (x) => !!prov(x).coast); return p === null ? null : { prov: p, deaths: Math.round(s.provinces[p].pop * (0.00005 + rand(s) * 0.0003)) }; },
    onFire: (s, c, d) => { s.provinces[d.prov].dmg = Math.min(0.8, s.provinces[d.prov].dmg + 0.15); applyLosses(s, c, d.prov, d.deaths); },
    title: (s, c, d) => `Ураган и наводнение: ${pname(d.prov)}`,
    text: (s, c, d) => `Шторм и паводок затопили прибрежные районы. Жертвы — около ${people(d.deaths)}, повреждены порты и дороги.`,
    options: (s, c, d) => [
      { id: 'full', label: 'Восстановить за счёт бюджета', hint: `≈ ${money(gdpShare(c, 0.001))}`, apply: (s, c, d) => { spend(c, 'relief', gdpShare(c, 0.001)); s.provinces[d.prov].dmg = Math.max(0, s.provinces[d.prov].dmg - 0.08); bumpGroup(c, 'workers', 3); bumpGroup(c, 'rural', 3); return 'Начато восстановление.'; } },
      { id: 'min', label: 'Обойтись местными силами', hint: 'Восстановление затянется', apply: (s, c) => { bumpGroup(c, 'rural', -4); return 'Помощь ограничена.'; } },
    ],
    fallback: 'min',
    ai: (s, c) => (c.eco.treasury > c.eco.expense / 24 ? 'full' : 'min'),
  },
  {
    id: 'drought', rubric: 'national', cooldown: 540, worldNews: 1,
    chance: (s, c) => { const r = geoByCode(c.id)?.region; return r && DROUGHT.has(r) ? 0.006 : 0; },
    onFire: (s, c) => { c.flags.drought = 8; bumpGroup(c, 'rural', -8); },
    title: () => 'Засуха и неурожай',
    text: (s, c) => `Жара и отсутствие дождей погубили урожай. Цены на продовольствие растут, в сельских районах нехватка еды.`,
    options: (s, c) => [
      { id: 'import', label: 'Закупить продовольствие за рубежом', hint: `≈ ${money(gdpShare(c, 0.002))}; голод предотвращён`, apply: (s, c) => { spend(c, 'relief', gdpShare(c, 0.002)); c.flags.drought = 3; bumpGroup(c, 'rural', 5); return 'Организованы закупки зерна.'; } },
      { id: 'ration', label: 'Ввести нормирование', hint: 'Дёшево, но недовольство растёт', apply: (s, c) => { c.flags.drought = 6; c.flags.stabShock = (c.flags.stabShock ?? 0) - 3; bumpGroup(c, 'workers', -4); return 'Введены карточки.'; } },
      { id: 'intl', label: 'Обратиться за гуманитарной помощью', hint: 'Помощь от дружественных стран', apply: (s, c) => { c.flags.drought = 4; return intlAid(s, c, 0.0015); } },
    ],
    fallback: 'ration',
    ai: (s, c) => (gdpPerCapita(c) < 4000 ? 'intl' : 'import'),
  },
  {
    id: 'epidemic', rubric: 'national', cooldown: 900, worldNews: 1,
    chance: (s, c) => 0.0012 + (1 - c.demo.health) * 0.0025,
    prepare: (s, c) => ({ deaths: Math.round(c.demo.total * (0.0001 + rand(s) * 0.0004) * (1.6 - c.demo.health)) }),
    onFire: (s, c, d) => { c.flags.epidemic = 6; c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.004; applyLosses(s, c, c.capital, Math.round(d.deaths * 0.3)); },
    title: () => 'Вспышка эпидемии',
    text: (s, c, d) => `Новая инфекция быстро распространяется. Медики прогнозируют до ${people(d.deaths)} погибших без жёстких мер. Индекс здоровья — ${pct(c.demo.health, 0)}.`,
    options: (s, c, d) => [
      { id: 'lockdown', label: 'Жёсткий карантин', hint: 'Жертв меньше, экономика теряет около 1,5% роста', apply: (s, c, d) => { c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.012; c.flags.epidemic = 3; applyLosses(s, c, c.capital, Math.round(d.deaths * 0.2)); bumpGroup(c, 'business', -6); bumpGroup(c, 'youth', -5); bumpGroup(c, 'pensioners', 4); return 'Введён карантин.'; } },
      { id: 'targeted', label: 'Точечные меры и вакцинация', hint: `≈ ${money(gdpShare(c, 0.001))} на здравоохранение`, apply: (s, c, d) => { spend(c, 'health', gdpShare(c, 0.001)); applyLosses(s, c, c.capital, Math.round(d.deaths * 0.4)); return 'Развёрнута массовая вакцинация.'; } },
      { id: 'open', label: 'Не ограничивать жизнь', hint: 'Экономика работает, но жертв больше', apply: (s, c, d) => { applyLosses(s, c, c.capital, d.deaths); bumpGroup(c, 'pensioners', -10); bumpGroup(c, 'business', 4); return 'Ограничения не вводились.'; } },
    ],
    fallback: 'targeted',
    ai: (s, c) => (c.regime === 'aut' ? 'lockdown' : gdpPerCapita(c) > 15000 ? 'targeted' : 'open'),
  },
  {
    id: 'terror', rubric: 'national', cooldown: 365, worldNews: 1,
    chance: (s, c) => (1 - c.stability / 100) * 0.006 + (warsOf(s, c.id).length ? 0.006 : 0),
    prepare: (s, c) => ({ prov: c.capital, deaths: Math.round(10 + rand(s) * 120) }),
    onFire: (s, c, d) => { c.flags.stabShock = (c.flags.stabShock ?? 0) - 2; },
    title: (s, c, d) => `Теракт: ${pname(d.prov)}`,
    text: (s, c, d) => `Взрыв в людном месте унёс жизни ${d.deaths} человек. Общество требует ответа.`,
    options: (s, c) => [
      { id: 'security', label: 'Расширить полномочия силовиков', hint: 'Силовики довольны, сторонники свобод — нет', apply: (s, c) => { bumpGroup(c, 'security', 6); bumpGroup(c, 'specialists', -4); bumpGroup(c, 'youth', -3); c.flags.stabShock = (c.flags.stabShock ?? 0) + 3; return 'Усилен режим безопасности.'; } },
      { id: 'measured', label: 'Сдержанный ответ', hint: 'Общество ценит спокойствие власти', apply: (s, c) => { c.legitimacy = clamp(c.legitimacy + 2, 0, 100); return 'Власти призвали к единству.'; } },
    ],
    fallback: 'measured',
    ai: (s, c) => (c.regime === 'dem' ? 'measured' : 'security'),
  },
  {
    id: 'refugees', rubric: 'national', cooldown: 540, worldNews: 0,
    chance: (s, c) => { for (const n of neighbors(s, c.id)) if (warsOf(s, n).length && !warsOf(s, c.id).length) return 0.04; return 0; },
    prepare: (s, c) => { const src = [...neighbors(s, c.id)].find((n) => warsOf(s, n).length); return src ? { from: src, n: Math.round((s.countries[src]?.demo.total ?? 1e6) * 0.004) } : null; },
    title: (s, c, d) => `Беженцы из страны ${s.countries[d.from].name}`,
    text: (s, c, d) => `К границе подошли около ${people(d.n)}, бегущих от войны.`,
    options: (s, c, d) => [
      { id: 'accept', label: 'Принять беженцев', hint: `≈ ${money(gdpShare(c, 0.0005))} на размещение; рост населения, недовольство части граждан`, apply: (s, c, d) => { spend(c, 'social', gdpShare(c, 0.0005)); c.flags.refugees = (c.flags.refugees ?? 0) + (d.n / Math.max(1, c.demo.total)) * 12 / 5; addOpinion(s, d.from, c.id, 10); c.reputation = clamp(c.reputation + 2, 0, 100); bumpGroup(c, 'workers', -3); bumpGroup(c, 'rural', -3); return 'Границы открыты для беженцев.'; } },
      { id: 'close', label: 'Закрыть границу', hint: 'Без расходов; репутация страдает', apply: (s, c, d) => { addOpinion(s, d.from, c.id, -5); c.reputation = clamp(c.reputation - 2, 0, 100); bumpGroup(c, 'security', 3); return 'Граница закрыта.'; } },
    ],
    fallback: 'close',
    ai: (s, c) => (c.regime === 'dem' && gdpPerCapita(c) > 15000 ? 'accept' : 'close'),
  },
  {
    id: 'cyber', rubric: 'national', cooldown: 365, worldNews: 0,
    chance: (s, c) => (c.ai.rivals.length ? 0.006 : 0),
    prepare: (s, c) => ({ rival: c.ai.rivals[Math.floor(rand(s) * c.ai.rivals.length)] }),
    onFire: (s, c) => { c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.002; },
    title: () => 'Кибератака на инфраструктуру',
    text: (s, c, d) => `Хакеры парализовали банки и энергосети. Следы указывают на страну ${s.countries[d.rival]?.name ?? 'неизвестного противника'} (данные разведки — оценка).`,
    options: (s, c, d) => [
      { id: 'defend', label: 'Укрепить киберзащиту', hint: `≈ ${money(gdpShare(c, 0.0004))}`, apply: (s, c) => { spend(c, 'admin', gdpShare(c, 0.0004)); return 'Выделены средства на киберзащиту.'; } },
      { id: 'blame', label: 'Публично обвинить противника', hint: 'Отношения ухудшатся, силовики довольны', apply: (s, c, d) => { if (s.countries[d.rival]) { addOpinion(s, c.id, d.rival, -8); addOpinion(s, d.rival, c.id, -10); } bumpGroup(c, 'security', 4); return 'Обвинения прозвучали с высокой трибуны.'; } },
    ],
    fallback: 'defend',
    ai: (s, c) => (rand(s) < 0.5 ? 'defend' : 'blame'),
  },
  {
    id: 'fin_crisis', rubric: 'economic', cooldown: 1100, worldNews: 2,
    chance: (s, c) => { const dr = c.eco.debt / Math.max(1e-6, c.eco.gdp); return (dr > 0.9 && c.eco.marketRate > 0.07) || c.eco.inflation > 0.35 ? 0.03 : 0; },
    onFire: (s, c) => { c.flags.growthShock = (c.flags.growthShock ?? 0) - 0.02; bumpGroup(c, 'business', -6); },
    title: () => 'Финансовый кризис',
    text: (s, c) => `Инвесторы бегут из страны: доходность облигаций ${pct(c.eco.marketRate, 1)}, долг ${pct(c.eco.debt / c.eco.gdp, 0)} ВВП, инфляция ${pct(c.eco.inflation, 0)}. Банки просят поддержки.`,
    options: (s, c) => [
      { id: 'imf', label: `Стабилизационный заём (${WORLD.crisisLender})`, hint: `Кредит ≈ ${money(gdpShare(c, 0.04))} под 3%; условие — сокращение соцрасходов на 10%`, apply: (s, c) => { const amt = gdpShare(c, 0.04); c.eco.loans.push({ id: nextId(s, 'l'), lender: WORLD.crisisLender, principal: amt, rate: 0.03, start: s.clock.day, maturity: s.clock.day + 5 * 365, amortize: amt / 60 }); c.eco.debt += amt; earn(c, 'misc', 0); c.eco.treasury += amt; c.eco.acc.fin += amt; c.eco.budget.social *= 0.9; c.eco.budget.admin *= 0.95; bumpGroup(c, 'pensioners', -8); bumpGroup(c, 'workers', -6); return `Подписано соглашение о займе: ${WORLD.crisisLender}.`; } },
      { id: 'austerity', label: 'Жёсткая экономия', hint: 'Все гражданские статьи −8%', apply: (s, c) => { for (const l of BUDGET_LINES) if (l !== 'military') c.eco.budget[l] *= 0.92; for (const g of c.groups) bumpGroup(c, g.id as GroupId, -4); return 'Объявлена программа экономии.'; } },
      { id: 'print', label: 'Поддержать банки эмиссией', hint: 'Кризис смягчён, инфляция вырастет', apply: (s, c) => { c.eco.printing += gdpShare(c, 0.002); return 'ЦБ запускает печатный станок.'; } },
    ],
    fallback: 'austerity',
    ai: (s, c) => (gdpPerCapita(c) < 15000 ? 'imf' : 'austerity'),
  },
  {
    id: 'boom', rubric: 'economic', cooldown: 720, worldNews: 0,
    chance: (s, c) => (c.stability > 60 && c.eco.growth > c.eco.potential ? 0.01 : 0),
    onFire: (s, c) => { c.flags.growthShock = (c.flags.growthShock ?? 0) + 0.005; bumpGroup(c, 'business', 5); },
    title: () => 'Инвестиционный бум', text: () => 'Иностранные и местные инвесторы наращивают вложения: открываются новые производства.',
    options: () => [], fallback: '', ai: () => '',
  },
  {
    id: 'harvest', rubric: 'economic', cooldown: 720, worldNews: 0,
    chance: (s, c) => (group(c, 'rural').share > 0.12 ? 0.008 : 0),
    onFire: (s, c) => { c.demo.food = Math.min(1.2, c.demo.food + 0.05); bumpGroup(c, 'rural', 5); },
    title: () => 'Рекордный урожай', text: () => 'Аграрии собрали рекордный урожай; цены на продовольствие снижаются.',
    options: () => [], fallback: '', ai: () => '',
  },
  {
    id: 'breakthrough', rubric: 'national', cooldown: 540, worldNews: 0,
    chance: (s, c) => (c.eco.budget.research > 0.012 && c.tech.programs.some((p) => p.status === 'active') ? 0.02 : 0),
    onFire: (s, c) => { const p = c.tech.programs.find((x) => x.status === 'active'); if (p) p.progress = Math.min(0.99, p.progress + 0.08); },
    title: () => 'Научный прорыв', text: () => 'Учёные добились важного результата: одна из государственных программ продвинулась быстрее плана.',
    options: () => [], fallback: '', ai: () => '',
  },
  {
    id: 'incident', rubric: 'world', cooldown: 300, worldNews: 0,
    chance: (s, c) => (c.ai.rivals.length ? 0.008 : 0),
    prepare: (s, c) => ({ rival: c.ai.rivals[Math.floor(rand(s) * c.ai.rivals.length)] }),
    onFire: (s, c, d) => { if (s.countries[d.rival]) { addOpinion(s, c.id, d.rival, -6, 'incident', 365); addOpinion(s, d.rival, c.id, -6, 'incident', 365); } },
    title: (s, c, d) => `Инцидент на границе со страной ${s.countries[d.rival]?.name}`,
    text: () => 'Перехват самолёта у границы и взаимные обвинения в провокации.',
    options: (s, c, d) => [
      { id: 'protest', label: 'Выразить протест', hint: 'Дипломатическая нота без последствий', apply: () => 'Вручена нота протеста.' },
      { id: 'deescalate', label: 'Деэскалация', hint: 'Отношения улучшатся, силовики недовольны', apply: (s, c, d) => { if (s.countries[d.rival]) addOpinion(s, d.rival, c.id, 6); bumpGroup(c, 'security', -2); return 'Стороны договорились о мерах доверия.'; } },
      { id: 'harden', label: 'Жёсткий ответ', hint: 'Силовики довольны, отношения ухудшаются', apply: (s, c, d) => { if (s.countries[d.rival]) addOpinion(s, d.rival, c.id, -10); bumpGroup(c, 'security', 3); return 'Объявлены ответные меры.'; } },
    ],
    fallback: 'protest',
    ai: (s, c) => (c.ai.aggression > 0.4 ? 'harden' : 'protest'),
  },
];

const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<string, EventDef>;

function intlAid(s: GameState, c: Country, share: number): string {
  const donors = living(s).filter((x) => x.id !== c.id && !x.faction && x.eco.gdp > 300 && opinion(s, x.id, c.id) > 0).sort((a, b) => opinion(s, b.id, c.id) - opinion(s, a.id, c.id)).slice(0, 3);
  if (!donors.length) return 'Никто не откликнулся на просьбу о помощи.';
  const amt = Math.max(0.01, c.eco.gdp * share);
  for (const d of donors) { spend(d, 'aid', amt / donors.length); }
  earn(c, 'aid', amt);
  c.legitimacy = clamp(c.legitimacy - 1, 0, 100);
  return `Помощь (${money(amt)}) предоставили: ${donors.map((d) => d.name).join(', ')}.`;
}

/** Военный переворот: власть переходит к хунте; игрок продолжает руководить государством. */
export function coup(s: GameState, c: Country): string {
  c.laws.constitution = 'junta';
  c.laws.elections = 'none';
  c.laws.press = 'state';
  c.laws.police = 'repressive';
  c.lawImpl.constitution = 1; c.lawImpl.elections = 1;
  c.gov = 'junta';
  c.regime = 'aut';
  c.ruler.title = 'Председатель военного совета';
  c.ruler.since = s.clock.day;
  c.legitimacy = clamp(c.legitimacy - 20, 0, 100);
  c.flags.stabShock = (c.flags.stabShock ?? 0) - 12;
  c.nextElection = null;
  computeInfluence(c);
  c.legislature = null;
  for (const x of living(s)) if (x.regime === 'dem' && x.id !== c.id) addOpinion(s, x.id, c.id, -20, 'coup', 1825);
  news(s, 'world', `${c.name}: военный переворот`, 'Армия взяла власть. Конституция приостановлена, создан военный совет.', { scope: c.id, importance: isPlayer(s, c.id) ? 3 : 2 });
  chronicle(s, `Военный переворот: ${c.name}`, 'coup', c.id);
  return isPlayer(s, c.id) ? 'Переворот совершён. Вы продолжаете руководить государством как глава военного совета.' : 'Переворот совершён.';
}

// ---------------------------------------------------------------------------
/** Ежемесячная проверка событий страны. */
export function monthlyEvents(s: GameState, c: Country) {
  if (c.faction) return;
  for (const ev of EVENTS) {
    if (WORLD.eventsOff.includes(ev.id)) continue;
    const key = `${ev.id}:${c.id}`;
    if (s.clock.day - lastEvent(s, key) < ev.cooldown) continue;
    const p = ev.chance(s, c);
    if (p <= 0 || !chance(s, p)) continue;
    const data = ev.prepare ? ev.prepare(s, c) : {};
    if (data === null) continue;
    s.events[key] = s.clock.day;
    ev.onFire?.(s, c, data);
    const opts = ev.options(s, c, data);
    const title = ev.title(s, c, data), text = ev.text(s, c, data);
    if (isPlayer(s, c.id)) {
      if (!opts.length || (s.player.delegation.autoDecisions && !URGENT_EVENTS.has(ev.id))) {
        let result = '';
        if (opts.length) { const pickId = ev.ai(s, c, data) || ev.fallback; result = ' ' + (opts.find((o) => o.id === pickId) ?? opts[0]).apply(s, c, data); }
        news(s, ev.rubric === 'world' ? 'national' : ev.rubric, title, text + result, { scope: c.id, importance: opts.length ? 2 : 1 });
      } else {
        const d: Decision = {
          id: nextId(s, 'd'), country: c.id, kind: `event:${ev.id}`, title, text,
          options: opts.map((o) => ({ id: o.id, label: o.label, hint: o.hint })),
          created: s.clock.day, deadline: s.clock.day + 21, fallback: ev.fallback, data, certainty: ev.id === 'cyber' ? 'estimate' : 'fact',
        };
        s.pending.push(d);
        news(s, ev.rubric === 'world' ? 'national' : ev.rubric, title, text, { scope: c.id, importance: 2 });
      }
    } else {
      let result = '';
      if (opts.length) {
        const pickId = ev.ai(s, c, data) || ev.fallback;
        result = (opts.find((o) => o.id === pickId) ?? opts[0]).apply(s, c, data);
      }
      const imp = c.eco.gdp < 30 ? 0 : (ev.worldNews ?? 0) + (c.eco.gdp > 1500 ? 1 : 0);
      if (imp > 0) news(s, 'world', `${c.name}: ${title.charAt(0).toLowerCase()}${title.slice(1)}`, `${text} ${result}`.trim(), { scope: c.id, importance: Math.min(2, imp), delay: 0 });
    }
  }
  checkRevolt(s, c);
}

/** Применить выбор игрока по событию. */
export function resolveEventDecision(s: GameState, d: Decision, optionId: string): string {
  const id = d.kind.replace(/^event:/, '');
  const ev = EVENT[id];
  const c = s.countries[d.country];
  if (!ev || !c) return '';
  const opts = ev.options(s, c, d.data);
  const opt = opts.find((o) => o.id === optionId) ?? opts.find((o) => o.id === d.fallback) ?? opts[0];
  return opt ? opt.apply(s, c, d.data) : '';
}

// ---------------------------------------------------------------------------
/** Восстания: провинции с высоким недовольством могут подняться против власти. */
function checkRevolt(s: GameState, c: Country) {
  const hot = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id && s.provinces[p].unrest > 0.6);
  if (!hot.length) return;
  const key = `revolt:${c.id}`;
  if (s.clock.day - lastEvent(s, key) < 365) return;
  const avg = hot.reduce((a, p) => a + s.provinces[p].unrest, 0) / hot.length;
  if (!chance(s, (avg - 0.55) * 0.8)) return;
  s.events[key] = s.clock.day;
  // Восстание охватывает соседние беспокойные провинции той же культуры
  const seed = hot.sort((a, b) => s.provinces[b].unrest - s.provinces[a].unrest)[0];
  const culture = s.provinces[seed].culture;
  const area = new Set<ProvinceId>([seed]);
  for (const n of prov(seed).nb) if (s.provinces[n].o === c.id && s.provinces[n].c === c.id && s.provinces[n].unrest > 0.5 && n !== c.capital) area.add(n);
  const separatist = culture !== c.culture;
  createFaction(s, c, [...area], separatist ? 'separatists' : 'rebels', separatist ? `Сепаратисты (${CULTURE_NAME[culture] ?? culture})` : `Повстанцы (${c.name})`);
}

/** Создать повстанческое движение как самостоятельную сторону войны. */
export function createFaction(s: GameState, owner: Country, provs: ProvinceId[], kind: 'rebels' | 'separatists', name: string, opts: { menShare?: number; silent?: boolean } = {}): Country | null {
  if (!provs.length) return null;
  const id = `${owner.id}~${(s.seq + 1).toString(36)}`;
  s.seq++;
  const clone: Country = JSON.parse(JSON.stringify(owner));
  const pop = provs.reduce((a, p) => a + s.provinces[p].pop, 0);
  Object.assign(clone, {
    id, name, color: '#6b6560', capital: provs[0], exists: true, recognized: false, faction: { of: owner.id, kind },
    gov: 'junta', regime: 'aut', legislature: null, organizations: [], trade: {}, flags: {}, nextElection: null, reputation: 30,
    stability: 50, legitimacy: 30, nuclear: false,
  });
  clone.ruler = { name: '', title: 'Командующий', born: null, since: s.clock.day, skill: 0.4 + rand(s) * 0.3, heir: null };
  // clone — глубокая копия, поэтому вложенные объекты (налоги и пр.) не разделяются с государством
  clone.eco = { ...clone.eco, gdp: 0, treasury: 0.01, debt: 0, loans: [], ledger: [], arrears: 0, printing: 0, printed12: 0, defaults: 0, reserves: 0, acc: { rev: {}, exp: {}, fin: 0, principal: 0 }, monthStart: 0.01, revenue: 0, expense: 0 };
  clone.eco.budget = { admin: 0.01, military: 0.12, infra: 0, education: 0, health: 0.005, social: 0, research: 0, court: 0.005 };
  clone.expect = { budget: { ...clone.eco.budget }, tax: { ...clone.eco.tax } };
  clone.demo = { ...clone.demo, total: pop };
  clone.ai = { ...clone.ai, aggression: 0.8, rivals: [owner.id], claims: [...provs], target: owner.id, plan: null, phase: (owner.ai.phase % 28) + 1 };
  clone.tech = { known: { ...owner.tech.known }, programs: [] };
  clone.mil = { manpower: pop * 0.01, navy: 0, navyReady: 0, mobilization: 0.5, exhaustion: 0, upkeep: 0 };
  s.countries[id] = clone;
  for (const p of provs) setControl(s, p, id);
  const qCap = Math.max(0.3, militaryQualityCap(owner) * 0.6);
  const share = opts.menShare ?? 0.004;
  for (const p of provs) {
    const men = Math.round(clamp(s.provinces[p].pop * share, 2000, 60000));
    const aid = nextId(s, 'a');
    s.armies[aid] = {
      id: aid, owner: id, name: `Отряды ${pname(p)}`, prov: p, path: [], move: 0, men, ready: 0.8, morale: 0.8, supply: 1, equip: qCap,
      training: 0.5, wounded: 0, siege: 0, status: 'idle', commander: { name: '', skill: 0.3 + rand(s) * 0.4 }, stance: 'advance',
    };
  }
  clone.eco.gdp = provs.reduce((a, p) => a + (s.provinces[p].pop * s.provinces[p].pc) / 1e9 * 0.5, 0);
  const war = declareWar(s, id, owner.id, kind === 'separatists' ? 'Отделение' : 'Свержение власти', { silentAllies: true });
  if (typeof war !== 'string') war.name = `${kind === 'separatists' ? 'Сепаратистский мятеж' : 'Гражданская война'}: ${owner.name}`;
  if (!opts.silent) {
    news(s, isPlayer(s, owner.id) ? 'national' : 'world', `${owner.name}: вооружённое восстание`, `${name} подняли мятеж и взяли под контроль провинций: ${provs.length} (${provs.slice(0, 3).map(pname).join(', ')}${provs.length > 3 ? '…' : ''}).`, { scope: owner.id, importance: isPlayer(s, owner.id) ? 3 : 1 });
    chronicle(s, `${owner.name}: восстание (${name})`, 'revolt', owner.id);
  }
  return clone;
}

// ---------------------------------------------------------------------------
/** Мировая конъюнктура: нефть и деловой цикл (ежемесячно). */
export function monthlyWorld(s: GameState) {
  const w = s.world;
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rand(s); return (u - 3) / Math.sqrt(0.5); };
  const prevCycle = w.cycle;
  w.cycle = clamp(w.cycle * 0.93 + gauss() * 0.07, -1, 1);
  // Война в Персидском заливе поднимает цены
  const gulfWar = ['IRN', 'SAU', 'IRQ', 'KWT', 'ARE', 'QAT'].some((x) => s.countries[x] && warsOf(s, x).some((war) => war.attackers.members.concat(war.defenders.members).some((m) => ['IRN', 'SAU', 'IRQ', 'KWT', 'ARE', 'QAT', 'USA', 'ISR'].includes(m) && m !== x)));
  const target = 1 + w.cycle * 0.15 + (gulfWar ? 0.5 : 0);
  w.oil = clamp(w.oil * Math.exp(gauss() * 0.04) + (target - w.oil) * 0.08, 0.35, 3);
  if (chance(s, 0.006)) {
    const up = rand(s) < 0.5;
    w.oil = clamp(w.oil * (up ? 1.4 : 0.65), 0.35, 3);
    news(s, 'economic', up ? 'Нефтяной шок: цены взлетели' : 'Обвал цен на нефть', up ? 'Перебои в поставках подняли цены на нефть на 40%. Импортёры несут потери, экспортёры богатеют.' : 'Перепроизводство обрушило цены на нефть на треть. Бюджеты экспортёров под ударом.', { importance: 2 });
  }
  w.inflation = clamp(WORLD.inflationTarget + (w.oil - 1) * 0.01 + w.cycle * 0.005, -0.01, 0.12);
  if (prevCycle > -0.45 && w.cycle <= -0.45) news(s, 'economic', 'Мировая экономика входит в рецессию', 'Спрос падает, торговля сокращается; страны с открытой экономикой пострадают сильнее.', { importance: 2 });
  if (prevCycle < 0.45 && w.cycle >= 0.45) news(s, 'economic', 'Мировой экономический подъём', 'Спрос и торговля растут, кредит дешевеет.', { importance: 1 });
}

export const eventName = (id: string) => EVENT[id]?.id ?? id;
export type { CountryId };
