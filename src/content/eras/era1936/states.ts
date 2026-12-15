/**
 * Государства на 1 января 1936 г. (docs/eras/1936/WORLD.md).
 *
 * Население — оценки на начало 1936 г. по переписям и текущему учёту стран (1931–1937), округлены.
 * Выпуск на душу — порядок величин по базе Мэддисона (международные доллары Гири — Хамиса 1990 г.),
 * округлён; в игре пересчитывается в реальные доллары и показывается в долларах 1936 г. Армии —
 * численность в мирное время (тыс. чел.), оценка. Всё это помечается в игре как «оценка».
 *
 * Руководители — должности и имена на 1 января 1936 г. (факт; AGENTS.md, правило 8). Даты рождения
 * даны там, где они твёрдо установлены; иначе — null. Всё, что эти люди делают в кампании, — симуляция.
 */
import type { GeoDef, GovForm, MacroRegion, Regime } from '../types';
import { geoByCode as unitDef, CULTURE_GROUP as GROUP_2026, CULTURE_NAME as NAME_2026 } from '../modern2026/geo';

/** Справочник культур: общий с картой, дополнен народами, которых нет среди государств 2026 г. */
export const CULTURE_GROUP: Record<string, string> = { ...GROUP_2026, uyghur: 'turkic', tuvan: 'turkic' };
export const CULTURE_NAME: Record<string, string> = { ...NAME_2026, uyghur: 'уйгуры и другие тюркские народы', tuvan: 'тувинцы' };

/** Перевод: международный доллар 1990 г. → реальный доллар расчётной единицы ядра (цены 2020-х). */
export const GK_TO_REAL = 2.3;

/**
 * Облик государства: название, официальное название, титул руководителя. Формат сразу допускает
 * несколько вариантов — для будущей механики «Устройство и облик государства» (ROADMAP, «После
 * выпуска»): облик будет меняться только через процессы кампании. Флаги и гербы — позже, в досье
 * страны, с настройкой скрытия (AGENTS.md, решение 14).
 */
export interface Look {
  id: string;
  name: string;
  official: string;
  /** титул главы государства или правительства при этом облике */
  title?: string;
  /** когда облик существовал в истории (для справки) */
  note?: string;
}

export interface StateDef extends GeoDef {
  /** выпуск на душу, международные доллары 1990 г. (Мэддисон, порядок величин) */
  pcGK: number;
  /** полное официальное название на дату старта */
  official: string;
  /** варианты облика; первый — облик на дату старта */
  looks: Look[];
}

/** Исторически существовавшие другие облики (для будущей механики; сейчас не применяются). */
const OTHER_LOOKS: Record<string, Look[]> = {
  ESP: [{ id: 'kingdom', name: 'Испания', official: 'Королевство Испания', title: 'Король', note: 'монархия до апреля 1931 г.' }],
  GRC: [{ id: 'republic', name: 'Греция', official: 'Греческая Республика', title: 'Президент', note: 'республика 1924–1935 гг.' }],
  AUT: [{ id: 'republic', name: 'Австрия', official: 'Австрийская Республика', title: 'Федеральный канцлер', note: 'до мая 1934 г.' }],
  BGR: [{ id: 'parliamentary', name: 'Болгария', official: 'Царство Болгария', title: 'Председатель Совета министров', note: 'парламентское правление до 1934 г.' }],
};

type Row = [string, string, string, MacroRegion, number, number, GovForm, Regime, number, string, string, string];
// code, краткое название, официальное название, регион, население (млн), выпуск на душу (GK$), форма правления, режим, армия (тыс.), столица, культура, религия
const ROWS: Row[] = [
  // ——— Европа ———
  ['GBR', 'Великобритания', 'Соединённое Королевство Великобритании и Северной Ирландии', 'weur', 47.1, 5800, 'constmon', 'dem', 380, 'Лондон', 'anglo', 'protestant'],
  ['FRA', 'Франция', 'Французская Республика', 'weur', 41.9, 4400, 'parl', 'dem', 620, 'Париж', 'french', 'catholic'],
  ['DEU', 'Германия', 'Германский рейх', 'weur', 67.4, 4450, 'onepart', 'aut', 550, 'Берлин', 'german', 'protestant'],
  ['ITA', 'Италия', 'Королевство Италия', 'seur', 42.9, 3000, 'onepart', 'aut', 900, 'Рим', 'italian', 'catholic'],
  ['SOV', 'СССР', 'Союз Советских Социалистических Республик', 'eeur', 163, 2100, 'onepart', 'aut', 1300, 'Москва', 'russian', 'orthodox'],
  ['POL', 'Польша', 'Польская Республика', 'ceur', 33.8, 1600, 'pres', 'hyb', 280, 'Варшава', 'polish', 'catholic'],
  ['ESP', 'Испания', 'Испанская Республика', 'seur', 24.7, 2650, 'parl', 'dem', 150, 'Мадрид', 'spanish', 'catholic'],
  ['PRT', 'Португалия', 'Португальская Республика', 'seur', 7.2, 1650, 'onepart', 'aut', 50, 'Лиссабон', 'portuguese', 'catholic'],
  ['BEL', 'Бельгия', 'Королевство Бельгия', 'weur', 8.3, 4600, 'constmon', 'dem', 70, 'Брюссель', 'belgian', 'catholic'],
  ['NLD', 'Нидерланды', 'Королевство Нидерландов', 'weur', 8.5, 4900, 'constmon', 'dem', 40, 'Амстердам', 'dutch', 'protestant'],
  ['LUX', 'Люксембург', 'Великое Герцогство Люксембург', 'weur', 0.3, 6000, 'constmon', 'dem', 0.4, 'Люксембург', 'german', 'catholic'],
  ['CHE', 'Швейцария', 'Швейцарская Конфедерация', 'weur', 4.17, 6100, 'parl', 'dem', 20, 'Берн', 'swiss', 'protestant'],
  ['AUT', 'Австрия', 'Федеративное государство Австрия', 'weur', 6.75, 2900, 'onepart', 'aut', 35, 'Вена', 'german', 'catholic'],
  ['CSK', 'Чехословакия', 'Чехословацкая Республика', 'ceur', 15.2, 2800, 'parl', 'dem', 150, 'Прага', 'czech', 'catholic'],
  ['HUN', 'Венгрия', 'Королевство Венгрия', 'ceur', 9.0, 2600, 'constmon', 'hyb', 60, 'Будапешт', 'hungarian', 'catholic'],
  ['ROU', 'Румыния', 'Королевство Румыния', 'ceur', 19.0, 1250, 'constmon', 'hyb', 200, 'Бухарест', 'romanian', 'orthodox'],
  ['YUG', 'Югославия', 'Королевство Югославия', 'ceur', 15.2, 1200, 'constmon', 'hyb', 140, 'Белград', 'south_slav', 'orthodox'],
  ['BGR', 'Болгария', 'Царство Болгария', 'ceur', 6.2, 1550, 'absmon', 'aut', 30, 'София', 'bulgarian', 'orthodox'],
  ['GRC', 'Греция', 'Королевство Греция', 'seur', 6.9, 2150, 'constmon', 'hyb', 70, 'Афины', 'greek', 'orthodox'],
  ['ALB', 'Албания', 'Королевство Албания', 'ceur', 1.05, 800, 'absmon', 'aut', 12, 'Тирана', 'albanian', 'sunni'],
  ['TUR', 'Турция', 'Турецкая Республика', 'anat', 16.4, 1600, 'onepart', 'aut', 140, 'Анкара', 'turkish', 'sunni'],
  ['DNK', 'Дания', 'Королевство Дания', 'neur', 3.7, 5500, 'constmon', 'dem', 10, 'Копенгаген', 'scandinavian', 'protestant'],
  ['ISL', 'Исландия', 'Королевство Исландия (в личной унии с Данией)', 'neur', 0.115, 3800, 'constmon', 'dem', 0.05, 'Рейкьявик', 'scandinavian', 'protestant'],
  ['NOR', 'Норвегия', 'Королевство Норвегия', 'neur', 2.9, 4300, 'constmon', 'dem', 15, 'Осло', 'scandinavian', 'protestant'],
  ['SWE', 'Швеция', 'Королевство Швеция', 'neur', 6.25, 4800, 'constmon', 'dem', 30, 'Стокгольм', 'scandinavian', 'protestant'],
  ['FIN', 'Финляндия', 'Финляндская Республика', 'neur', 3.8, 3300, 'pres', 'dem', 30, 'Хельсинки', 'finnic', 'protestant'],
  ['EST', 'Эстония', 'Эстонская Республика', 'neur', 1.13, 2600, 'pres', 'aut', 15, 'Таллин', 'finnic', 'protestant'],
  ['LVA', 'Латвия', 'Латвийская Республика', 'neur', 1.95, 2900, 'pres', 'aut', 20, 'Рига', 'baltic', 'protestant'],
  ['LTU', 'Литва', 'Литовская Республика', 'neur', 2.5, 1800, 'pres', 'aut', 20, 'Каунас', 'baltic', 'catholic'],
  ['DNZ', 'Данциг', 'Вольный город Данциг (под защитой Лиги Наций)', 'ceur', 0.41, 3500, 'parl', 'hyb', 0.5, 'Данциг', 'german', 'protestant'],
  ['IRL', 'Ирландия', 'Ирландское Свободное государство', 'weur', 2.97, 2900, 'parl', 'dem', 7, 'Дублин', 'irish', 'catholic'],
  // ——— Америка ———
  ['USA', 'США', 'Соединённые Штаты Америки', 'nam', 128.1, 6200, 'pres', 'dem', 310, 'Вашингтон', 'american', 'protestant'],
  ['CAN', 'Канада', 'Доминион Канада', 'nam', 11.0, 4400, 'constmon', 'dem', 10, 'Оттава', 'anglo', 'protestant'],
  ['MEX', 'Мексика', 'Мексиканские Соединённые Штаты', 'mesoam', 18.5, 1650, 'onepart', 'hyb', 55, 'Мехико', 'mexican', 'catholic'],
  ['GTM', 'Гватемала', 'Республика Гватемала', 'mesoam', 2.2, 2100, 'pres', 'aut', 6, 'Гватемала', 'mesoamerican', 'catholic'],
  ['HND', 'Гондурас', 'Республика Гондурас', 'mesoam', 0.98, 1300, 'pres', 'aut', 3, 'Тегусигальпа', 'mesoamerican', 'catholic'],
  ['SLV', 'Сальвадор', 'Республика Эль-Сальвадор', 'mesoam', 1.6, 1100, 'pres', 'aut', 5, 'Сан-Сальвадор', 'mesoamerican', 'catholic'],
  ['NIC', 'Никарагуа', 'Республика Никарагуа', 'mesoam', 0.95, 1200, 'pres', 'hyb', 3, 'Манагуа', 'mesoamerican', 'catholic'],
  ['CRI', 'Коста-Рика', 'Республика Коста-Рика', 'mesoam', 0.58, 1800, 'pres', 'dem', 1, 'Сан-Хосе', 'mesoamerican', 'catholic'],
  ['PAN', 'Панама', 'Республика Панама', 'mesoam', 0.55, 1800, 'pres', 'hyb', 0.5, 'Панама', 'mesoamerican', 'catholic'],
  ['CUB', 'Куба', 'Республика Куба', 'carib', 4.2, 1700, 'pres', 'hyb', 15, 'Гавана', 'caribbean', 'catholic'],
  ['HTI', 'Гаити', 'Республика Гаити', 'carib', 2.6, 700, 'pres', 'aut', 3, 'Порт-о-Пренс', 'haitian', 'catholic'],
  ['DOM', 'Доминиканская Республика', 'Доминиканская Республика', 'carib', 1.5, 1000, 'pres', 'aut', 4, 'Санто-Доминго', 'caribbean', 'catholic'],
  ['COL', 'Колумбия', 'Республика Колумбия', 'andes', 8.7, 1750, 'pres', 'dem', 10, 'Богота', 'hispanic', 'catholic'],
  ['VEN', 'Венесуэла', 'Соединённые Штаты Венесуэлы', 'andes', 3.4, 2900, 'pres', 'hyb', 8, 'Каракас', 'hispanic', 'catholic'],
  ['ECU', 'Эквадор', 'Республика Эквадор', 'andes', 2.5, 1200, 'pres', 'aut', 6, 'Кито', 'andean', 'catholic'],
  ['PER', 'Перу', 'Перуанская Республика', 'andes', 6.5, 1800, 'pres', 'aut', 15, 'Лима', 'andean', 'catholic'],
  ['BOL', 'Боливия', 'Республика Боливия', 'andes', 3.0, 1000, 'pres', 'hyb', 15, 'Ла-Пас', 'andean', 'catholic'],
  ['PRY', 'Парагвай', 'Республика Парагвай', 'soam', 0.95, 1250, 'pres', 'hyb', 10, 'Асунсьон', 'hispanic', 'catholic'],
  ['BRA', 'Бразилия', 'Соединённые Штаты Бразилии', 'soam', 40.0, 1200, 'pres', 'hyb', 75, 'Рио-де-Жанейро', 'brazilian', 'catholic'],
  ['URY', 'Уругвай', 'Восточная Республика Уругвай', 'soam', 2.0, 4400, 'pres', 'hyb', 8, 'Монтевидео', 'hispanic', 'catholic'],
  ['ARG', 'Аргентина', 'Аргентинская Республика', 'soam', 12.9, 4300, 'pres', 'hyb', 40, 'Буэнос-Айрес', 'hispanic', 'catholic'],
  ['CHL', 'Чили', 'Республика Чили', 'soam', 4.6, 3300, 'pres', 'dem', 20, 'Сантьяго', 'hispanic', 'catholic'],
  // ——— Азия ———
  ['JPN', 'Япония', 'Японская империя', 'japan', 69.3, 2250, 'constmon', 'hyb', 400, 'Токио', 'japanese', 'buddhist'],
  ['CHN', 'Китай (Нанкин)', 'Китайская Республика — Национальное правительство', 'china', 245, 600, 'onepart', 'aut', 700, 'Нанкин', 'chinese', 'buddhist'],
  ['SHX', 'Шаньси', 'Шаньсийская группировка (Шаньси и Суйюань)', 'china', 13, 520, 'junta', 'aut', 150, 'Тайюань', 'chinese', 'buddhist'],
  ['GXI', 'Гуанси', 'Гуансийская группировка', 'china', 13, 480, 'junta', 'aut', 100, 'Наньнин', 'chinese', 'buddhist'],
  ['GDG', 'Гуандун', 'Гуандунская группировка', 'china', 32, 650, 'junta', 'aut', 150, 'Кантон', 'chinese', 'buddhist'],
  ['YUN', 'Юньнань', 'Юньнаньская группировка', 'china', 12, 450, 'junta', 'aut', 50, 'Куньмин', 'chinese', 'buddhist'],
  ['SCH', 'Сычуань', 'Сычуаньская группировка (Сычуань и Сикан)', 'china', 50, 480, 'junta', 'aut', 200, 'Чэнду', 'chinese', 'buddhist'],
  ['NEA', 'Северо-Восточная армия', 'Северо-Восточная армия (Шэньси и восток Ганьсу)', 'china', 12, 450, 'junta', 'aut', 180, 'Сиань', 'chinese', 'buddhist'],
  ['MAC', 'Нинся и Цинхай', 'Северо-западные мусульманские группировки (род Ма)', 'china', 4.2, 420, 'junta', 'aut', 60, 'Синин', 'chinese', 'sunni'],
  ['HBC', 'Хэбэй-Чахар', 'Хэбэй-Чахарский политический совет', 'china', 30, 640, 'junta', 'aut', 100, 'Бэйпин', 'chinese', 'buddhist'],
  ['EHB', 'Восточный Хэбэй', 'Восточнохэбэйский автономный совет', 'china', 5, 600, 'junta', 'aut', 5, '', 'chinese', 'buddhist'],
  ['XJG', 'Синьцзян', 'Провинция Синьцзян', 'china', 4.0, 420, 'junta', 'aut', 30, 'Дихуа', 'uyghur', 'sunni'],
  ['TIB', 'Тибет', 'Тибет', 'china', 1.1, 350, 'theocracy', 'aut', 10, 'Лхаса', 'tibetan', 'buddhist'],
  ['CCP', 'Советский район КПК', 'Северо-западное бюро Китайской Советской Республики', 'china', 0.6, 350, 'onepart', 'aut', 20, '', 'chinese', 'buddhist'],
  ['MAN', 'Маньчжоу-го', 'Маньчжурская империя (Маньчжоу-го)', 'china', 33, 850, 'absmon', 'aut', 100, 'Синьцзин', 'chinese', 'buddhist'],
  ['MNG', 'Монголия', 'Монгольская Народная Республика', 'mongolia', 0.75, 450, 'onepart', 'aut', 15, 'Улан-Батор', 'mongol', 'buddhist'],
  ['TUV', 'Тува', 'Тувинская Народная Республика', 'mongolia', 0.065, 350, 'onepart', 'aut', 1, 'Кызыл', 'tuvan', 'buddhist'],
  ['SIA', 'Сиам', 'Королевство Сиам', 'seasia', 13.7, 850, 'constmon', 'hyb', 30, 'Бангкок', 'thai', 'buddhist'],
  ['AFG', 'Афганистан', 'Королевство Афганистан', 'casia', 10, 600, 'absmon', 'aut', 60, 'Кабул', 'afghan', 'sunni'],
  ['IRN', 'Иран', 'Шаханшахское государство Иран', 'iran', 15, 1050, 'absmon', 'aut', 120, 'Тегеран', 'persian', 'shia'],
  ['IRQ', 'Ирак', 'Королевство Ирак', 'levant', 3.6, 1050, 'constmon', 'hyb', 20, 'Багдад', 'levant_arab', 'shia'],
  ['SAU', 'Саудовская Аравия', 'Королевство Саудовская Аравия', 'arab', 3.0, 700, 'absmon', 'aut', 20, 'Эр-Рияд', 'gulf_arab', 'sunni'],
  ['YEM', 'Йемен', 'Мутаваккилийское королевство Йемен', 'arab', 3.0, 450, 'theocracy', 'aut', 20, 'Сана', 'gulf_arab', 'shia'],
  ['NPL', 'Непал', 'Королевство Непал', 'sasia', 5.5, 500, 'absmon', 'aut', 30, 'Катманду', 'nepali', 'hindu'],
  // ——— Африка ———
  ['ETH', 'Эфиопия', 'Эфиопская империя', 'eafr', 10, 350, 'absmon', 'aut', 250, 'Аддис-Абеба', 'habesha', 'orthodox'],
  ['LBR', 'Либерия', 'Республика Либерия', 'wafr', 1.5, 600, 'onepart', 'hyb', 1, 'Монровия', 'west_african', 'protestant'],
  ['EGY', 'Египет', 'Королевство Египет', 'egypt', 15.9, 950, 'constmon', 'hyb', 15, 'Каир', 'egyptian', 'sunni'],
  ['ZAF', 'Южно-Африканский Союз', 'Южно-Африканский Союз', 'safr', 9.6, 2300, 'constmon', 'hyb', 20, 'Претория', 'south_african', 'protestant'],
  // ——— Океания ———
  ['AUS', 'Австралия', 'Австралийский Союз', 'oce', 6.8, 5600, 'constmon', 'dem', 30, 'Канберра', 'anglo', 'protestant'],
  ['NZL', 'Новая Зеландия', 'Доминион Новая Зеландия', 'oce', 1.57, 5600, 'constmon', 'dem', 5, 'Веллингтон', 'anglo', 'protestant'],
];

const STATES = new Map<string, StateDef>();
for (const [code, name, official, region, pop, pcGK, gov, regime, mil, capital, culture, religion] of ROWS) {
  STATES.set(code, {
    key: '', code, name, official, region, pop, pcGK, gov, regime, mil, capital: capital || undefined, culture, religion,
    gdp: (pop * 1e6 * pcGK * GK_TO_REAL) / 1e9,
    looks: [{ id: 'start', name, official }, ...(OTHER_LOOKS[code] ?? [])],
  });
}

export const stateByCode = (code: string): StateDef | undefined => STATES.get(code);
export const allStates = (): StateDef[] => [...STATES.values()];
/** Порт эпохи: государства 1936 г. (единицы карты описаны отдельно — `unitName`). */
export const geoByCode = (code: string): GeoDef | undefined => STATES.get(code);
export const allGeo = (): GeoDef[] => [...STATES.values()];

// ---------------------------------------------------------------------------
// Имена единиц карты в 1936 г. (для провинций без города и области)

const UNIT_NAMES: Record<string, string> = {
  PAK: 'Северо-Западная Индия', BGD: 'Бенгалия', MMR: 'Бирма', LKA: 'Цейлон', ISR: 'Палестина', PSE: 'Палестина', JOR: 'Трансиордания',
  IDN: 'Нидерландская Индия', MYS: 'Малайя', VNM: 'Индокитай', COD: 'Бельгийское Конго', ZMB: 'Северная Родезия', ZWE: 'Южная Родезия',
  MWI: 'Ньясаленд', GHA: 'Золотой Берег', TZA: 'Танганьика', BWA: 'Бечуаналенд', LSO: 'Басутоленд', NAM: 'Юго-Западная Африка',
  BFA: 'Верхняя Вольта', BEN: 'Дагомея', MLI: 'Французский Судан', CAF: 'Убанги-Шари', COG: 'Среднее Конго', ESH: 'Испанская Сахара',
  GNQ: 'Испанская Гвинея', GNB: 'Португальская Гвинея', TLS: 'Португальский Тимор', SSD: 'Южный Судан', DJI: 'Французское Сомали',
  THA: 'Сиам', KAZ: 'Казахстан', KGZ: 'Киргизия', TKM: 'Туркмения', MDA: 'Бессарабия', BLR: 'Белоруссия', CZE: 'Чехия', SVK: 'Словакия',
  MKD: 'Македония', XKX: 'Косово', BIH: 'Босния', MNE: 'Черногория', KOR: 'Корея', PRK: 'Корея', PNG: 'Новая Гвинея', VUT: 'Новые Гебриды',
  ARE: 'Договорный Оман', GUY: 'Британская Гвиана', BLZ: 'Британский Гондурас', RWA: 'Руанда-Урунди', BDI: 'Руанда-Урунди',
  GIN: 'Французская Гвинея', CIV: 'Берег Слоновой Кости', TWN: 'Тайвань', MNG: 'Монголия', RUS: 'Россия', SRB: 'Сербия', SVN: 'Словения',
  HRV: 'Хорватия', IRN: 'Иран', SLB: 'Соломоновы острова', KIR: 'острова Гилберта', FSM: 'Каролинские острова', MHL: 'Маршалловы острова',
  PLW: 'Палау', MNP: 'Марианские острова', CMR: 'Камерун', TCD: 'Чад', SUR: 'Суринам', NRU: 'Науру', TUN: 'Тунис', SYR: 'Сирия',
};
export const unitName = (code: string): string => UNIT_NAMES[code] ?? unitDef(code)?.name ?? code;
/** Население единицы карты на 2020-е годы (млн) — основа для распределения населения по провинциям. */
export const unitPop2026 = (code: string): number => unitDef(code)?.pop ?? 0;

// ---------------------------------------------------------------------------
// Руководители на 1 января 1936 г.

export interface LeaderDef { name: string; title: string; born: [number, number, number] | null; since: [number, number, number] }

export const LEADERS: Record<string, LeaderDef> = {
  DEU: { name: 'Адольф Гитлер', title: 'Фюрер и рейхсканцлер', born: [1889, 4, 20], since: [1933, 1, 30] },
  SOV: { name: 'Иосиф Сталин', title: 'Генеральный секретарь ЦК ВКП(б)', born: [1878, 12, 18], since: [1922, 4, 3] },
  GBR: { name: 'Стэнли Болдуин', title: 'Премьер-министр', born: [1867, 8, 3], since: [1935, 6, 7] },
  FRA: { name: 'Пьер Лаваль', title: 'Председатель Совета министров', born: [1883, 6, 28], since: [1935, 6, 7] },
  USA: { name: 'Франклин Делано Рузвельт', title: 'Президент', born: [1882, 1, 30], since: [1933, 3, 4] },
  ITA: { name: 'Бенито Муссолини', title: 'Глава правительства (дуче)', born: [1883, 7, 29], since: [1922, 10, 31] },
  JPN: { name: 'Кэйсукэ Окада', title: 'Премьер-министр', born: [1868, 1, 20], since: [1934, 7, 8] },
  CHN: { name: 'Чан Кайши', title: 'Председатель Исполнительного юаня и Военного совета', born: [1887, 10, 31], since: [1935, 12, 7] },
  POL: { name: 'Игнаций Мосцицкий', title: 'Президент', born: [1867, 12, 1], since: [1926, 6, 4] },
  ESP: { name: 'Мануэль Портела Вальядарес', title: 'Председатель Совета министров', born: [1867, 1, 31], since: [1935, 12, 14] },
  ETH: { name: 'Хайле Селассие I', title: 'Император', born: [1892, 7, 23], since: [1930, 11, 2] },
  AUT: { name: 'Курт Шушниг', title: 'Федеральный канцлер', born: [1897, 12, 14], since: [1934, 7, 29] },
  CSK: { name: 'Эдвард Бенеш', title: 'Президент', born: [1884, 5, 28], since: [1935, 12, 18] },
  HUN: { name: 'Миклош Хорти', title: 'Регент', born: [1868, 6, 18], since: [1920, 3, 1] },
  ROU: { name: 'Кароль II', title: 'Король', born: [1893, 10, 15], since: [1930, 6, 8] },
  YUG: { name: 'Милан Стоядинович', title: 'Председатель правительства', born: [1888, 8, 4], since: [1935, 6, 24] },
  BGR: { name: 'Борис III', title: 'Царь', born: [1894, 1, 30], since: [1918, 10, 3] },
  GRC: { name: 'Константинос Демерцис', title: 'Председатель правительства', born: null, since: [1935, 11, 30] },
  ALB: { name: 'Зогу I', title: 'Король', born: [1895, 10, 8], since: [1928, 9, 1] },
  TUR: { name: 'Мустафа Кемаль Ататюрк', title: 'Президент', born: null, since: [1923, 10, 29] },
  PRT: { name: 'Антониу ди Оливейра Салазар', title: 'Председатель Совета министров', born: [1889, 4, 28], since: [1932, 7, 5] },
  BEL: { name: 'Поль ван Зеланд', title: 'Премьер-министр', born: [1893, 11, 11], since: [1935, 3, 25] },
  NLD: { name: 'Хендрикус Колейн', title: 'Председатель Совета министров', born: [1869, 6, 22], since: [1933, 5, 26] },
  CHE: { name: 'Альберт Мейер', title: 'Президент Конфедерации', born: [1870, 3, 13], since: [1936, 1, 1] },
  DNK: { name: 'Торвальд Стаунинг', title: 'Премьер-министр', born: [1873, 10, 26], since: [1929, 4, 30] },
  NOR: { name: 'Юхан Нюгорсволль', title: 'Премьер-министр', born: [1879, 3, 6], since: [1935, 3, 20] },
  SWE: { name: 'Пер Альбин Ханссон', title: 'Премьер-министр', born: [1885, 10, 28], since: [1932, 9, 24] },
  FIN: { name: 'Пер Эвинд Свинхувуд', title: 'Президент', born: [1861, 12, 15], since: [1931, 3, 2] },
  EST: { name: 'Константин Пятс', title: 'Премьер-министр в должности государственного старейшины', born: [1874, 2, 23], since: [1934, 3, 12] },
  LVA: { name: 'Карлис Улманис', title: 'Премьер-министр', born: [1877, 9, 4], since: [1934, 5, 15] },
  LTU: { name: 'Антанас Сметона', title: 'Президент', born: [1874, 8, 10], since: [1926, 12, 19] },
  IRL: { name: 'Имон де Валера', title: 'Председатель Исполнительного совета', born: [1882, 10, 14], since: [1932, 3, 9] },
  ISL: { name: 'Херманн Йонассон', title: 'Премьер-министр', born: [1896, 12, 25], since: [1934, 7, 28] },
  LUX: { name: 'Жозеф Беш', title: 'Премьер-министр', born: [1887, 2, 12], since: [1926, 11, 5] },
  DNZ: { name: 'Артур Грайзер', title: 'Президент Сената', born: [1897, 1, 22], since: [1934, 11, 28] },
  CAN: { name: 'Уильям Лайон Макензи Кинг', title: 'Премьер-министр', born: [1874, 12, 17], since: [1935, 10, 23] },
  AUS: { name: 'Джозеф Лайонс', title: 'Премьер-министр', born: [1879, 9, 15], since: [1932, 1, 6] },
  NZL: { name: 'Майкл Джозеф Сэвидж', title: 'Премьер-министр', born: [1872, 3, 23], since: [1935, 12, 6] },
  ZAF: { name: 'Джеймс Барри Мунник Герцог', title: 'Премьер-министр', born: [1866, 4, 3], since: [1924, 6, 30] },
  MEX: { name: 'Ласаро Карденас', title: 'Президент', born: [1895, 5, 21], since: [1934, 12, 1] },
  BRA: { name: 'Жетулио Варгас', title: 'Президент', born: [1882, 4, 19], since: [1930, 11, 3] },
  ARG: { name: 'Агустин Педро Хусто', title: 'Президент', born: [1876, 2, 26], since: [1932, 2, 20] },
  CHL: { name: 'Артуро Алессандри', title: 'Президент', born: [1868, 12, 20], since: [1932, 12, 24] },
  COL: { name: 'Альфонсо Лопес Пумарехо', title: 'Президент', born: [1886, 1, 31], since: [1934, 8, 7] },
  PER: { name: 'Оскар Бенавидес', title: 'Президент', born: [1876, 3, 15], since: [1933, 4, 30] },
  VEN: { name: 'Элеасар Лопес Контрерас', title: 'Временный президент', born: [1883, 5, 5], since: [1935, 12, 18] },
  CUB: { name: 'Хосе Агрипино Барнет', title: 'Временный президент', born: null, since: [1935, 12, 13] },
  URY: { name: 'Габриэль Терра', title: 'Президент', born: [1873, 8, 1], since: [1931, 3, 1] },
  BOL: { name: 'Хосе Луис Техада Сорсано', title: 'Президент', born: [1882, 1, 12], since: [1934, 11, 28] },
  PRY: { name: 'Эусебио Аяла', title: 'Президент', born: [1875, 8, 14], since: [1932, 8, 15] },
  ECU: { name: 'Федерико Паэс', title: 'Верховный глава', born: null, since: [1935, 9, 26] },
  GTM: { name: 'Хорхе Убико', title: 'Президент', born: [1878, 11, 10], since: [1931, 2, 14] },
  HND: { name: 'Тибурсио Кариас Андино', title: 'Президент', born: [1876, 3, 15], since: [1933, 2, 1] },
  SLV: { name: 'Максимилиано Эрнандес Мартинес', title: 'Президент', born: [1882, 10, 21], since: [1935, 3, 1] },
  NIC: { name: 'Хуан Баутиста Сакаса', title: 'Президент', born: [1874, 12, 21], since: [1933, 1, 1] },
  CRI: { name: 'Рикардо Хименес Ореамуно', title: 'Президент', born: [1859, 2, 6], since: [1932, 5, 8] },
  PAN: { name: 'Армодио Ариас Мадрид', title: 'Президент', born: [1886, 7, 3], since: [1932, 10, 1] },
  HTI: { name: 'Стенио Венсан', title: 'Президент', born: [1874, 2, 22], since: [1930, 11, 18] },
  DOM: { name: 'Рафаэль Трухильо', title: 'Президент', born: [1891, 10, 24], since: [1930, 8, 16] },
  SIA: { name: 'Пхахон Пхонпхаюхасена', title: 'Премьер-министр', born: [1887, 3, 29], since: [1933, 6, 21] },
  IRN: { name: 'Реза Пехлеви', title: 'Шах', born: [1878, 3, 15], since: [1925, 12, 15] },
  AFG: { name: 'Мохаммед Захир-шах', title: 'Король', born: [1914, 10, 15], since: [1933, 11, 8] },
  IRQ: { name: 'Гази I', title: 'Король', born: [1912, 3, 21], since: [1933, 9, 8] },
  SAU: { name: 'Абдул-Азиз ибн Сауд', title: 'Король', born: null, since: [1932, 9, 23] },
  YEM: { name: 'Яхья Мухаммад Хамид ад-Дин', title: 'Имам и король', born: null, since: [1918, 11, 1] },
  NPL: { name: 'Джуддха Шамшер Рана', title: 'Премьер-министр (махараджа)', born: [1875, 4, 19], since: [1932, 9, 1] },
  EGY: { name: 'Фуад I', title: 'Король', born: [1868, 3, 26], since: [1922, 3, 15] },
  LBR: { name: 'Эдвин Баркли', title: 'Президент', born: [1882, 1, 3], since: [1930, 12, 3] },
  MNG: { name: 'Пэлжидийн Гэндэн', title: 'Председатель Совета министров', born: null, since: [1932, 7, 2] },
  TUV: { name: 'Салчак Тока', title: 'Генеральный секретарь Тувинской народно-революционной партии', born: null, since: [1932, 1, 1] },
  MAN: { name: 'Пу И', title: 'Император (под контролем Японии)', born: [1906, 2, 7], since: [1934, 3, 1] },
  SHX: { name: 'Янь Сишань', title: 'Глава Шаньсийской группировки', born: [1883, 10, 8], since: [1930, 1, 1] },
  GXI: { name: 'Ли Цзунжэнь', title: 'Глава Гуансийской группировки (с Бай Чунси)', born: [1891, 8, 13], since: [1931, 1, 1] },
  GDG: { name: 'Чэнь Цзитан', title: 'Командующий войсками Гуандуна', born: [1890, 1, 23], since: [1931, 1, 1] },
  YUN: { name: 'Лун Юнь', title: 'Председатель правительства Юньнани', born: [1884, 11, 27], since: [1927, 1, 1] },
  SCH: { name: 'Лю Сян', title: 'Председатель правительства Сычуани', born: null, since: [1935, 2, 1] },
  NEA: { name: 'Чжан Сюэлян', title: 'Командующий Северо-Восточной армией', born: [1901, 6, 3], since: [1928, 6, 4] },
  MAC: { name: 'Ма Хункуй', title: 'Председатель правительства Нинся', born: [1892, 3, 14], since: [1933, 1, 1] },
  HBC: { name: 'Сун Чжэюань', title: 'Председатель Хэбэй-Чахарского политического совета', born: [1885, 10, 30], since: [1935, 12, 18] },
  EHB: { name: 'Инь Жугэн', title: 'Председатель Восточнохэбэйского совета (под контролем Японии)', born: null, since: [1935, 11, 25] },
  XJG: { name: 'Шэн Шицай', title: 'Военный губернатор Синьцзяна', born: [1897, 12, 3], since: [1933, 4, 12] },
  TIB: { name: 'Ретинг Ринпоче', title: 'Регент Тибета', born: null, since: [1934, 1, 1] },
  CCP: { name: 'Мао Цзэдун', title: 'Председатель правительства Советского района', born: [1893, 12, 26], since: [1935, 10, 19] },
};

// ---------------------------------------------------------------------------
// Принадлежность территорий на 1 января 1936 г.

/** Владелец единицы карты по умолчанию: [государство, колония?]. Единицы без записи — независимые государства с тем же кодом. */
const UNIT_OWNER: Record<string, [string, boolean]> = {};
const own = (owner: string, colony: boolean, codes: string) => { for (const c of codes.split(' ')) UNIT_OWNER[c] = [owner, colony]; };
own('SOV', false, 'RUS UKR BLR KAZ UZB TKM KGZ TJK GEO ARM AZE');
own('CSK', false, 'CZE SVK');
own('YUG', false, 'SRB HRV SVN BIH MNE MKD XKX');
own('ROU', false, 'MDA');
own('SIA', false, 'THA');
own('DNK', false, 'FRO');
own('GBR', true, 'IND PAK BGD MMR LKA MDV BTN MYS SGP BRN HKG KEN UGA TZA NGA GHA SLE GMB ZMB ZWE MWI SDN SSD BWA LSO SWZ MUS SYC SHN ISR PSE JOR CYP MLT KWT BHR QAT ARE OMN JAM TTO BHS BRB BLZ GUY BMU VGB AIA CYM TCA MSR KNA ATG DMA LCA VCT GRD FLK FJI SLB KIR TON PCN VUT');
own('FRA', true, 'DZA TUN MAR MRT SEN MLI GIN CIV BFA NER BEN TGO CMR GAB COG CAF TCD MDG COM DJI SYR LBN VNM LAO KHM NCL PYF WLF SPM BLM MAF');
own('ITA', true, 'LBY ERI SOM');
own('NLD', true, 'IDN SUR CUW ABW SXM');
own('BEL', true, 'COD RWA BDI');
own('PRT', true, 'AGO MOZ GNB CPV STP TLS MAC');
own('ESP', true, 'ESH GNQ');
own('JPN', true, 'KOR PRK TWN PLW FSM MHL MNP');
own('USA', true, 'PHL PRI VIR GUM ASM');
own('AUS', true, 'PNG NFK NRU');
own('NZL', true, 'WSM COK NIU');
own('ZAF', true, 'NAM');
own('DNK', true, 'GRL');

interface Rule {
  units: string[];
  test: (lat: number, lon: number) => boolean;
  owner: string;
  colony?: boolean;
  /** население провинции на дату старта отличается от сегодняшнего по составу */
  culture?: string;
  religion?: string;
  controller?: string;
  note: string;
}
const box = (lat0: number, lat1: number, lon0: number, lon1: number) => (lat: number, lon: number) => lat >= lat0 && lat <= lat1 && lon >= lon0 && lon <= lon1;
const R = (units: string, owner: string, test: Rule['test'], note: string, extra: Partial<Rule> = {}): Rule => ({ units: units.split(' '), owner, test, note, ...extra });

/**
 * Правила границ: первое подходящее правило назначает владельца провинции. Проверка — по центру
 * провинции; провинции крупные (сотни километров), поэтому граница проходит по ближайшему краю.
 */
export const BORDER_RULES: Rule[] = [
  // Германия: Восточная Пруссия, Померания, Силезия, Бранденбург восточнее Одера
  R('RUS', 'DEU', box(54.2, 55.4, 19.5, 22.9), 'Восточная Пруссия', { culture: 'german', religion: 'protestant' }),
  R('POL', 'DNZ', box(54.2, 54.5, 18.3, 18.9), 'Вольный город Данциг', { culture: 'german', religion: 'protestant' }),
  R('POL', 'DEU', (lat, lon) => (lat > 53.8 && lon < 17.5) || (lat > 53.2 && lon < 15.6) || box(53.8, 54.3, 20.0, 22.0)(lat, lon) || (lon < 16.0 && lat > 51.5 && lat < 52.5) || (lon < 17.0 && lat < 51.4 && lat > 50.6) || box(52.8, 53.2, 16.0, 16.9)(lat, lon), 'Померания, Пруссия, Силезия, Бранденбург', { culture: 'german', religion: 'protestant' }),
  // Литва: Клайпедский край (входит в Литву с 1923 г.) — по умолчанию; Вильно и Каунас в одной провинции — Литве
  // Польша: западные Белоруссия и Украина (Рижский договор 1921 г.)
  R('BLR', 'POL', (lat, lon) => lon < 27.6 && !(lat > 53.0 && lat < 53.6 && lon > 27.4), 'Западная Белоруссия', { culture: 'belarusian' }),
  R('UKR', 'POL', (lat, lon) => (lat > 48.6 && lon < 27.3 && lat < 52.5 && lon > 22.0 && !(lat < 48.3)) && !(lat < 48.3), 'Западная Украина (Галиция и Волынь)', { culture: 'ukrainian', religion: 'catholic' }),
  // Чехословакия: Подкарпатская Русь
  R('UKR', 'CSK', box(47.8, 48.4, 22.1, 23.6), 'Подкарпатская Русь', { culture: 'ukrainian' }),
  // Румыния: Буковина, Бессарабия с Буджаком, Южная Добруджа
  R('UKR', 'ROU', (lat, lon) => box(47.7, 48.2, 25.0, 26.0)(lat, lon) || box(45.5, 46.4, 28.5, 30.5)(lat, lon), 'Буковина, Буджак', { culture: 'romanian', religion: 'orthodox' }),
  R('BGR', 'ROU', box(43.5, 44.2, 26.8, 28.8), 'Южная Добруджа', { culture: 'bulgarian' }),
  // Финляндия: Петсамо, Салла, Карельский перешеек, Северное Приладожье
  R('RUS', 'FIN', (lat, lon) => box(68.2, 70.0, 28.0, 31.5)(lat, lon) && lon < 31.2 || box(60.5, 62.2, 28.5, 31.0)(lat, lon), 'Петсамо, Салла, Карельский перешеек', { culture: 'finnic', religion: 'protestant' }),
  // Тува
  R('RUS', 'TUV', box(50.5, 53.0, 89.0, 99.5), 'Тувинская Народная Республика', { culture: 'tuvan', religion: 'buddhist' }),
  // Япония: Карафуто (колония) и Курилы
  R('RUS', 'JPN', box(45.5, 50.0, 141.0, 144.5), 'Карафуто (Южный Сахалин)', { colony: true, culture: 'japanese', religion: 'buddhist' }),
  R('RUS', 'JPN', box(43.0, 51.0, 145.0, 157.0), 'Курильские острова', { culture: 'japanese', religion: 'buddhist' }),
  // Италия: Юлийская Крайна, Истрия и Фиуме, Додеканес
  R('SVN HRV', 'ITA', (lat, lon) => (lat > 45.0 && lat < 46.1 && lon < 14.3), 'Юлийская Крайна, Истрия, Фиуме', { culture: 'south_slav' }),
  R('GRC', 'ITA', box(35.8, 36.6, 27.0, 28.5), 'Додеканес', { colony: true, culture: 'greek' }),
  // Испания: зона протектората в Марокко
  R('MAR', 'ESP', (lat, lon) => lat > 34.8 && lon < -3.0, 'Испанский протекторат в Марокко', { colony: true }),
  R('MAR', 'ESP', (lat) => lat < 27.7, 'Испанская Сахара (полоса Тарфая и Рио-де-Оро)', { colony: true }),
  // Великобритания: Британское Сомали, Аден, Ньюфаундленд и Лабрадор
  R('SOM', 'GBR', (lat, lon) => lat > 9.0 && lon < 47.0, 'Британское Сомали', { colony: true }),
  R('YEM', 'GBR', (lat, lon) => lon > 45.5, 'Аденский протекторат', { colony: true }),
  R('CAN', 'GBR', (lat, lon) => (box(46.5, 51.8, -59.6, -52.0)(lat, lon) && !(lat > 51.3 && lon < -57.0)) || box(52.0, 60.5, -64.5, -55.0)(lat, lon), 'Ньюфаундленд (под управлением британской комиссии)', { colony: true }),
  // Франция: Французская Гвиана в единице карты Франции
  R('FRA', 'FRA', (lat) => lat < 20, 'Французская Гвиана', { colony: true }),
  R('NLD', 'NLD', (lat) => lat < 30, 'Нидерландские Антилы', { colony: true }),
  // Китай: Квантунская область, Маньчжоу-го, группировки
  R('CHN', 'JPN', box(38.5, 39.2, 120.8, 122.2), 'Квантунская арендованная область', { colony: true }),
  R('CHN', 'MAN', (lat, lon) => (lon > 119.5 && lat > 40.0) || box(41.5, 44.5, 116.8, 119.5)(lat, lon) || (lat > 46.5 && lon > 115), 'Маньчжоу-го (с Жэхэ и Хулун-Буиром)'),
  R('CHN', 'EHB', box(40.0, 40.7, 118.5, 119.5), 'Восточный Хэбэй'),
  R('CHN', 'HBC', (lat, lon) => box(38.5, 42.0, 113.8, 119.5)(lat, lon) || box(36.5, 38.5, 113.8, 116.6)(lat, lon) || box(43.0, 46.0, 112.0, 118.0)(lat, lon), 'Хэбэй и Чахар'),
  R('CHN', 'XJG', (lat, lon) => (lon < 96.0 && lat > 37.0) || (lon < 90.5 && lat > 35.4) || box(41.5, 42.5, 94.0, 96.5)(lat, lon), 'Синьцзян', { culture: 'uyghur', religion: 'sunni' }),
  R('CHN', 'MAC', (lat, lon) => box(33.3, 33.4, 98.0, 98.5)(lat, lon), 'Юйшу (Цинхай)', { religion: 'sunni' }),
  R('CHN', 'TIB', (lat, lon) => (lat < 35.2 && lon < 98.8 && lat > 27.0) || box(29.4, 29.7, 98.5, 98.9)(lat, lon), 'Тибет', { culture: 'tibetan', religion: 'buddhist' }),
  R('CHN', 'CCP', box(36.6, 38.2, 108.0, 110.2), 'Советский район КПК (север Шэньси)'),
  R('CHN', 'SHX', (lat, lon) => box(36.5, 41.0, 110.4, 114.0)(lat, lon) && !(lat < 35.5) || box(39.0, 42.0, 106.0, 112.5)(lat, lon), 'Шаньси и Суйюань'),
  R('CHN', 'MAC', (lat, lon) => box(37.0, 42.0, 98.0, 107.5)(lat, lon) || box(33.3, 38.0, 96.0, 102.0)(lat, lon) || box(34.5, 36.0, 102.0, 103.5)(lat, lon) || box(35.0, 37.0, 92.0, 97.5)(lat, lon), 'Нинся, Цинхай, коридор Хэси', { religion: 'sunni' }),
  R('CHN', 'NEA', (lat, lon) => box(33.0, 36.5, 103.5, 111.0)(lat, lon) && !(lon > 110.5 && lat > 34.0) || box(36.0, 36.5, 103.0, 104.0)(lat, lon), 'Шэньси и восток Ганьсу'),
  R('CHN', 'SCH', (lat, lon) => box(27.5, 34.0, 97.5, 108.5)(lat, lon) && !(lat < 28.9 && lon > 106.5), 'Сычуань и Сикан'),
  R('CHN', 'YUN', (lat, lon) => box(21.0, 27.7, 97.0, 104.3)(lat, lon), 'Юньнань'),
  R('CHN', 'GXI', (lat, lon) => box(21.5, 26.0, 104.5, 111.3)(lat, lon) && !(lat > 25.0 && lon < 106.5), 'Гуанси'),
  R('CHN', 'GDG', (lat, lon) => (box(18.0, 25.0, 109.5, 117.5)(lat, lon) && !(lon > 116.8 && lat > 24.0)) || box(18.0, 20.5, 108.5, 111.5)(lat, lon), 'Гуандун и Хайнань'),
  R('TWN', 'CHN', box(24.3, 24.6, 118.0, 118.6), 'Острова Цзиньмэнь (Фуцзянь)'),
  // Йемен: всё, что не отошло Адену, — королевство
];

/** Колониальное население на начало 1936 г. по единицам карты (млн, оценка по переписям 1930-х годов). */
export const UNIT_POP_1936: Record<string, number> = {
  IND: 285, PAK: 28, BGD: 41, MMR: 15.5, LKA: 5.8, MDV: 0.08, BTN: 0.3, MYS: 4.5, SGP: 0.6, BRN: 0.03, HKG: 1.0, MAC: 0.15,
  IDN: 66, PHL: 15, VNM: 18.5, LAO: 1.0, KHM: 3.0, TLS: 0.45, PNG: 1.2, KOR: 13, PRK: 9, TWN: 5.3,
  SDN: 5.0, SSD: 1.2, LBY: 0.85, ERI: 0.6, SOM: 1.35, DJI: 0.05, DZA: 7.2, TUN: 2.6, MAR: 7.0, ESH: 0.03, MRT: 0.4, SEN: 1.7,
  MLI: 3.5, GIN: 2.1, CIV: 3.9, BFA: 3.0, NER: 2.0, BEN: 1.3, TGO: 0.8, GHA: 3.7, NGA: 20, SLE: 1.8, GMB: 0.2, GNB: 0.35,
  CPV: 0.15, CMR: 3.0, GNQ: 0.17, GAB: 0.4, COG: 0.7, CAF: 1.1, TCD: 1.4, COD: 10, RWA: 1.8, BDI: 1.8, AGO: 3.3, MOZ: 4.2,
  ZMB: 1.4, ZWE: 1.3, MWI: 1.6, TZA: 5.1, KEN: 3.3, UGA: 3.6, BWA: 0.27, LSO: 0.56, SWZ: 0.16, NAM: 0.35, MDG: 3.8, COM: 0.13,
  MUS: 0.4, SYC: 0.03, STP: 0.06, SHN: 0.004, ISR: 0.9, PSE: 0.4, JOR: 0.3, SYR: 2.6, LBN: 0.85, CYP: 0.37, MLT: 0.26,
  KWT: 0.06, BHR: 0.1, QAT: 0.02, ARE: 0.08, OMN: 0.5, JAM: 1.1, TTO: 0.45, BHS: 0.07, BRB: 0.19, BLZ: 0.055, GUY: 0.33,
  SUR: 0.16, PRI: 1.7, VIR: 0.02, CUW: 0.1, ABW: 0.03, GRL: 0.017, FLK: 0.002, BMU: 0.03, FJI: 0.2, NCL: 0.055, PYF: 0.04,
  WSM: 0.055, TON: 0.033, SLB: 0.094, VUT: 0.05, KIR: 0.03, FSM: 0.06, PLW: 0.02, MHL: 0.01, MNP: 0.04, GUM: 0.022, ASM: 0.012,
};

/** Выпуск на душу в колониях (международные доллары 1990 г., порядок величин по Мэддисону). */
export const COLONY_PC_REGION: Partial<Record<MacroRegion, number>> = {
  sasia: 650, seasia: 950, korea: 1300, china: 1500, japan: 1400, maghreb: 1200, egypt: 700, levant: 1300, arab: 700,
  wafr: 600, eafr: 500, cafr: 450, safr: 750, carib: 1200, soam: 1100, mesoam: 1000, nam: 1500, oce: 700, seur: 1500, anat: 1100, neur: 900,
};
export const COLONY_PC_UNIT: Record<string, number> = {
  MYS: 1600, SGP: 1800, PRI: 1400, LKA: 900, PHL: 1450, TWN: 1400, HKG: 1700, DZA: 1400, ISR: 1800, PSE: 1100, JOR: 600, LBY: 800,
  ZWE: 900, ZMB: 700, NAM: 900, COD: 500, IDN: 1000, VNM: 800, KOR: 1300, PRK: 1300,
};

export interface Assigned { owner: string; colony: boolean; culture?: string; religion?: string; controller?: string; note?: string }

/** Владелец провинции на 1 января 1936 г. */
export function assignProvince(unit: string, lat: number, lon: number): Assigned | null {
  for (const r of BORDER_RULES) {
    if (r.units.includes(unit) && r.test(lat, lon)) return { owner: r.owner, colony: !!r.colony, culture: r.culture, religion: r.religion, controller: r.controller, note: r.note };
  }
  const d = UNIT_OWNER[unit];
  if (d) return { owner: d[0], colony: d[1] };
  return STATES.has(unit) ? { owner: unit, colony: false } : null;
}

/** Единицы карты, у которых нет владельца в 1936 г. (для проверки полноты данных). */
export function unmappedUnits(units: string[]): string[] {
  return units.filter((u) => !UNIT_OWNER[u] && !STATES.has(u) && !BORDER_RULES.some((r) => r.units.includes(u) && r.owner));
}
