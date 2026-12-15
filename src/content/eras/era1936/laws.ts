/**
 * Законы эпохи 1936 г. (docs/eras/1936/SYSTEMS.md, §3). Идентификаторы политик и вариантов,
 * которые знает ядро (форма правления, выборы, печать, суды, полиция, хозяйство, валюта, торговля),
 * сохранены; содержание, варианты и цены — эпохи.
 *
 * Правило 14 AGENTS.md: репрессии и дискриминационные законы есть в игре как государственная
 * политика с реалистичной ценой. Описания называют преступления преступлениями; последствия
 * (потеря кадров, эмиграция, страх, ослабление управления, международное осуждение) видны до
 * утверждения закона. Масштаб ограничен: игра не моделирует массовое уничтожение людей.
 *
 * Отношение групп: −2 (резко против) … +2 (горячо за).
 */
import type { Policy, LawOption } from '../types';
export type { Policy, LawOption, LawEffects } from '../types';

export const POLICIES: Policy[] = [
  {
    id: 'constitution', name: 'Форма правления', category: 'state', constitutional: true, months: 18, load: 8,
    options: [
      { id: 'constmon', name: 'Конституционная монархия', desc: 'Монарх царствует, правительство отвечает перед парламентом.', effects: { stability: 3 }, stances: { clergy: 0.5, business: 0.3, youth: -0.3 } },
      { id: 'absmon', name: 'Монархия с личной властью монарха', desc: 'Монарх правит сам или через назначенных министров; парламент совещательный или распущен.', effects: { stability: 2, growth: -0.002 }, stances: { clergy: 0.5, security: 0.5, business: 0.3, specialists: -1.5, workers: -1, youth: -1 } },
      { id: 'pres', name: 'Президентская республика', desc: 'Сильный президент и подотчётное ему правительство.', effects: {}, stances: { officials: 0.5, security: 0.3 } },
      { id: 'parl', name: 'Парламентская республика', desc: 'Правительство формирует парламентское большинство; кабинеты часто меняются.', effects: { legitimacy: 2, stability: -1 }, stances: { specialists: 1, workers: 0.5, officials: -0.5, security: -0.5 } },
      { id: 'onepart', name: 'Однопартийное государство', desc: 'Правящая партия сращивается с государством; другие партии запрещены, их сторонников преследуют. Сюда же относится советская система.', effects: { collection: 0.04, growth: -0.002, repression: 0.3 }, stances: { officials: 1.5, security: 0.5, specialists: -1.5, business: -0.5, clergy: -0.5 } },
      { id: 'junta', name: 'Военная диктатура', desc: 'Власть у военных; конституция приостановлена, противников режима преследуют.', effects: { repression: 0.5, legitimacy: -10, growth: -0.005, rate: 0.01 }, stances: { security: 2, specialists: -2, youth: -1.5, workers: -1, business: -0.5 } },
      { id: 'theocracy', name: 'Духовная власть', desc: 'Высшая власть у духовного главы; законы основаны на религиозных нормах.', effects: { repression: 0.2, growth: -0.004, stability: 2 }, stances: { clergy: 2, specialists: -2, youth: -1, business: -0.5 } },
    ],
  },
  {
    id: 'elections', name: 'Выборы', category: 'state', constitutional: true, months: 6, load: 3,
    options: [
      { id: 'free', name: 'Свободные выборы', desc: 'Конкурентные выборы с непредсказуемым исходом. Высокая легитимность, но власть может смениться.', effects: { legitimacy: 8, stability: -2 }, stances: { specialists: 1.5, workers: 1, youth: 1, officials: -0.5, security: -0.5 } },
      { id: 'managed', name: 'Ограниченные выборы', desc: 'Выборы проводятся, но цензы, давление на оппозицию и подтасовки предрешают исход.', effects: { legitimacy: 0, stability: 2 }, stances: { officials: 1, business: 0.3, specialists: -1, workers: -0.5 } },
      { id: 'none', name: 'Без выборов или плебисциты', desc: 'Власть не сменяется через выборы; голосования, если есть, — плебисциты без выбора.', effects: { legitimacy: -3 }, stances: { security: 0.5, officials: 0.5, specialists: -2, workers: -1, youth: -1 } },
    ],
  },
  {
    id: 'suffrage', name: 'Избирательное право', category: 'state', constitutional: true, months: 6, load: 2,
    options: [
      { id: 'universal', name: 'Всеобщее', desc: 'Голосуют мужчины и женщины с совершеннолетия.', effects: { legitimacy: 3 }, stances: { workers: 1, specialists: 1, youth: 1, clergy: -0.5 } },
      { id: 'male', name: 'Только мужское', desc: 'Женщины не голосуют. Во многих странах 1936 г. это ещё норма.', effects: {}, stances: { clergy: 0.5, specialists: -0.5 } },
      { id: 'census', name: 'Имущественный и образовательный ценз', desc: 'Голосуют те, у кого есть собственность или образование; большинство бедных лишено голоса.', effects: { legitimacy: -3, stability: 1 }, stances: { business: 1.5, workers: -1.5, rural: -1, youth: -1 } },
    ],
  },
  {
    id: 'press', name: 'Печать', category: 'rights', months: 6, load: 2,
    options: [
      { id: 'free', name: 'Свободная печать', desc: 'Независимые газеты и радио критикуют власть; скандалы становятся публичными.', effects: { legitimacy: 4, growth: 0.002, research: 0.05 }, stances: { specialists: 1.5, youth: 1, officials: -1, security: -0.5 } },
      { id: 'restricted', name: 'Цензура', desc: 'Цензоры снимают опасные материалы; оппозиционные газеты закрывают за «подрывные статьи».', effects: { stability: 2 }, stances: { specialists: -0.8, youth: -0.5, officials: 0.5, security: 0.5 } },
      { id: 'state', name: 'Монополия государства и пропаганда', desc: 'Все газеты и радио под контролем власти; министерство пропаганды определяет, что знает страна.', effects: { stability: 4, legitimacy: -2, repression: 0.2, research: -0.08 }, stances: { specialists: -2, youth: -1, security: 1, officials: 1 } },
    ],
  },
  {
    id: 'courts', name: 'Суды', category: 'rights', months: 12, load: 4,
    options: [
      { id: 'independent', name: 'Независимые суды', desc: 'Суды могут оправдать противника власти и отменить её решение; собственность защищена.', effects: { growth: 0.003, rate: -0.004, collection: 0.02 }, stances: { business: 1.5, specialists: 1.5, officials: -1, security: -1 } },
      { id: 'dependent', name: 'Подконтрольные суды', desc: 'Судьи следуют линии власти.', effects: { rate: 0.006, growth: -0.002, repression: 0.1 }, stances: { officials: 1, security: 1, business: -1, specialists: -1 } },
      { id: 'tribunals', name: 'Чрезвычайные трибуналы', desc: 'Политические дела решают особые трибуналы и «тройки» без защиты и обжалования. Это расправа под видом суда: приговоры выносятся по указанию сверху.', effects: { repression: 0.35, rate: 0.01, growth: -0.004, legitimacy: -4, research: -0.05 }, stances: { security: 1.5, officials: 0.5, specialists: -2.5, business: -1.5, youth: -1, workers: -0.5 } },
    ],
  },
  {
    id: 'police', name: 'Политическая полиция', category: 'security', months: 6, load: 3,
    options: [
      { id: 'limited', name: 'Нет политической полиции', desc: 'Полиция ловит преступников, а не инакомыслящих; слежка — только по решению суда.', effects: { repression: -0.2, legitimacy: 2 }, stances: { specialists: 1, youth: 1, workers: 0.5, security: -1.5 } },
      { id: 'standard', name: 'Ограниченная политическая полиция', desc: 'Наблюдение за радикальными партиями при судебном контроле.', effects: {}, stances: {} },
      { id: 'repressive', name: 'Широкие полномочия', desc: 'Слежка, превентивные аресты, концентрационные лагеря для политических противников. Это преследование людей за убеждения.', effects: { repression: 0.5, legitimacy: -3, growth: -0.002, research: -0.04 }, stances: { security: 2, officials: 0.5, specialists: -2, youth: -1.5, workers: -1 } },
      { id: 'mass', name: 'Массовые репрессии', desc: 'Аресты, расстрелы и лагеря по политическим обвинениям, чистки аппарата и армии. Это преступление государства против собственных граждан. Цена: страх и скрытое недовольство, потеря специалистов и кадров, ослабление управления и армии, бегство и гибель людей, международное осуждение.', effects: { repression: 0.9, legitimacy: -8, stability: 3, growth: -0.008, research: -0.15, admin: -0.12, migration: -0.002, collection: -0.03 }, stances: { security: 0.5, officials: -1.5, specialists: -2.5, business: -1.5, youth: -1, workers: -1, rural: -1.5, clergy: -1.5 } },
    ],
  },
  {
    id: 'unions', name: 'Профсоюзы', category: 'economy', months: 6, load: 2,
    options: [
      { id: 'free', name: 'Свободные профсоюзы', desc: 'Рабочие объединяются и бастуют; коллективные договоры.', effects: { growth: -0.001, unemployment: 0.005 }, stances: { workers: 1.5, specialists: 0.3, business: -1.2 } },
      { id: 'corporate', name: 'Корпоративные союзы', desc: 'Профсоюзы заменены государственными «трудовыми фронтами» и корпорациями; забастовки запрещены.', effects: { repression: 0.1, growth: 0.001 }, stances: { business: 0.8, officials: 0.5, workers: -1 } },
      { id: 'banned', name: 'Запрет профсоюзов', desc: 'Организации рабочих запрещены, активистов преследуют.', effects: { repression: 0.2, legitimacy: -2 }, stances: { business: 1, workers: -2, specialists: -0.5 } },
    ],
  },
  {
    id: 'labor', name: 'Рабочее время и страхование', category: 'social', months: 9, load: 3,
    options: [
      { id: 'flexible', name: 'Без защиты', desc: 'Рабочий день и увольнение — по договору с хозяином; страхования нет.', effects: { growth: 0.002, unemployment: -0.005, health: -0.002 }, stances: { business: 1.5, workers: -1.5 } },
      { id: 'standard', name: 'Фабричное законодательство', desc: 'Ограничение детского труда, страхование от несчастных случаев.', effects: {}, stances: {} },
      { id: 'protective', name: 'Восьмичасовой день и социальное страхование', desc: 'Восьмичасовой день, оплачиваемый отпуск, страхование по болезни, старости и безработице.', effects: { growth: -0.003, unemployment: 0.005, health: 0.002 }, stances: { workers: 1.8, business: -1.5, pensioners: -0.3 }, requires: { line: 'social', min: 0.02 } },
    ],
  },
  {
    id: 'property', name: 'Хозяйственный режим', category: 'economy', months: 12, load: 4,
    options: [
      { id: 'market', name: 'Свободный рынок', desc: 'Государство не вмешивается в цены, производство и найм.', effects: { growth: 0.002 }, stances: { business: 1.5, workers: -0.5 } },
      { id: 'mixed', name: 'Регулирование и картели', desc: 'Государство регулирует цены, поощряет картели, вводит квоты.', effects: {}, stances: {} },
      { id: 'works', name: 'Общественные работы и госзаказ', desc: 'Государство создаёт занятость стройками и заказами: дороги, плотины, вооружение.', effects: { unemployment: -0.02, growth: 0.002, inflation: 0.01 }, stances: { workers: 1, officials: 0.5, business: 0.3, pensioners: -0.5 } },
      { id: 'state', name: 'Плановая экономика', desc: 'Промышленность национализирована, производство идёт по государственному плану.', effects: { growth: -0.004, collection: 0.08, unemployment: -0.02 }, stances: { business: -2, officials: 1.5, workers: 0.3, pensioners: -1.5 } },
    ],
  },
  {
    id: 'capital', name: 'Валюта', category: 'economy', months: 3, load: 1,
    options: [
      { id: 'open', name: 'Золотой стандарт', desc: 'Валюта обменивается на золото по паритету. Доверие и дешёвые займы ценой дефляции и безработицы.', effects: { rate: -0.004, inflation: -0.015, growth: -0.004, unemployment: 0.01 }, stances: { business: 1, pensioners: 1, workers: -1, rural: -0.5 } },
      { id: 'partial', name: 'Управляемая валюта', desc: 'Валюта отвязана от золота и девальвирована; центральный банк держит курс по обстановке.', effects: { inflation: 0.005 }, stances: { pensioners: -0.3 } },
      { id: 'controls', name: 'Валютный контроль и клиринг', desc: 'Обмен валюты только с разрешения; торговля — по двусторонним клиринговым соглашениям.', effects: { growth: -0.003, rate: 0.008, collection: 0.02, openness: -0.03 }, stances: { business: -1, officials: 0.5 } },
    ],
  },
  {
    id: 'cbank', name: 'Центральный банк', category: 'economy', months: 6, load: 1,
    options: [
      { id: 'independent', name: 'Независимый центральный банк', desc: 'Банк сам защищает валюту; печатание денег на нужды казны подрывает доверие.', effects: { rate: -0.004, inflation: -0.01 }, stances: { business: 1, pensioners: 0.5, officials: -0.5 } },
      { id: 'government', name: 'Банк под контролем правительства', desc: 'Правительство вправе финансировать расходы эмиссией и векселями.', effects: { rate: 0.006, inflation: 0.01 }, stances: { officials: 0.5, business: -0.8, pensioners: -0.8 } },
    ],
  },
  {
    id: 'trade', name: 'Торговля', category: 'economy', months: 6, load: 2,
    options: [
      { id: 'free', name: 'Свободная торговля', desc: 'Низкие пошлины; выигрыш от специализации.', effects: { openness: 0.04, growth: 0.002 }, stances: { business: 0.8, rural: -1, workers: -0.5 } },
      { id: 'moderate', name: 'Покровительственные пошлины', desc: 'Пошлины защищают земледелие и чувствительные отрасли.', effects: {}, stances: {} },
      { id: 'imperial', name: 'Имперские преференции', desc: 'Льготная торговля внутри империи или блока, высокие пошлины для остальных.', effects: { openness: -0.02, growth: 0.001 }, stances: { business: 0.5, rural: 0.3 } },
      { id: 'protectionist', name: 'Высокий протекционизм', desc: 'Высокие пошлины и квоты, импортозамещение.', effects: { openness: -0.05, growth: -0.002, inflation: 0.008 }, stances: { rural: 0.8, workers: 0.3, business: -0.5 } },
      { id: 'autarky', name: 'Автаркия', desc: 'Курс на самообеспечение: синтетическое топливо и каучук, замена импорта любой ценой.', effects: { openness: -0.09, growth: -0.005, inflation: 0.012 }, stances: { security: 1, officials: 0.5, business: -1, workers: -0.5 } },
    ],
  },
  {
    id: 'agrarian', name: 'Аграрный строй', category: 'economy', months: 24, load: 5,
    options: [
      { id: 'estates', name: 'Крупное землевладение', desc: 'Земля у помещиков и латифундистов, крестьяне арендуют или батрачат.', effects: { stability: -1 }, stances: { business: 1.5, clergy: 0.5, rural: -1.5 } },
      { id: 'reform', name: 'Аграрная реформа', desc: 'Выкуп и раздел крупных имений между крестьянами.', effects: { growth: 0.001 }, stances: { rural: 1.5, business: -1.5, clergy: -0.3 } },
      { id: 'smallhold', name: 'Мелкое крестьянское хозяйство', desc: 'Земля в основном у самих крестьян; споры о земле улажены.', effects: {}, stances: {} },
      { id: 'collective', name: 'Коллективизация', desc: 'Крестьяне принудительно объединены в колхозы, хлеб сдаётся государству. Насильственная коллективизация — преступление государства против крестьян: она сопровождалась голодом и депортациями. Цена в игре: падение сельского хозяйства, скрытое сопротивление, нехватка хлеба.', effects: { collection: 0.05, growth: -0.004, repression: 0.2, health: -0.002 }, stances: { rural: -2.5, officials: 1, business: -1.5, clergy: -1 } },
    ],
  },
  {
    id: 'religion', name: 'Церковь и государство', category: 'rights', months: 12, load: 2,
    options: [
      { id: 'state', name: 'Государственная церковь', desc: 'Одна церковь закреплена законом, остальные ограничены.', effects: { stability: 2, minorityUnrest: 0.1 }, stances: { clergy: 2, specialists: -1, youth: -0.5 } },
      { id: 'tolerant', name: 'Конкордат и признанные церкви', desc: 'Договор с церковью: права и имущество церкви признаны, государство не вмешивается в её дела.', effects: { stability: 1 }, stances: { clergy: 1 } },
      { id: 'secular', name: 'Отделение церкви от государства', desc: 'Светская школа и брак; церковь — частное дело.', effects: {}, stances: { specialists: 0.5, clergy: -1.5 } },
      { id: 'persecution', name: 'Преследование религии', desc: 'Храмы закрывают, духовенство арестовывают, верующих лишают прав. Это преследование людей за веру.', effects: { repression: 0.25, legitimacy: -3, stability: -1, minorityUnrest: 0.15 }, stances: { clergy: -2.5, rural: -1.5, pensioners: -1, officials: 0.3 } },
    ],
  },
  {
    id: 'minorities', name: 'Национальные меньшинства', category: 'rights', months: 12, load: 3,
    options: [
      { id: 'equal', name: 'Равноправие', desc: 'Права меньшинств защищены законом.', effects: {}, stances: {} },
      { id: 'autonomy', name: 'Культурная и территориальная автономия', desc: 'Школы на родном языке, местное самоуправление.', effects: { minorityUnrest: -0.25, collection: -0.02 }, stances: { officials: -0.5, security: -0.5 } },
      { id: 'assimilation', name: 'Ограничения и ассимиляция', desc: 'Один государственный язык, закрытие школ меньшинств, квоты в университетах.', effects: { minorityUnrest: 0.25, stability: 1 }, stances: { security: 0.5, specialists: -0.5 } },
      { id: 'discrimination', name: 'Дискриминационные законы', desc: 'Законы лишают меньшинства гражданских прав, профессий и имущества. Это преступная политика преследования людей по происхождению. Цена: бегство и потеря специалистов, падение науки и хозяйства, международная изоляция, страх в обществе.', effects: { minorityUnrest: 0.5, repression: 0.3, legitimacy: -5, research: -0.12, growth: -0.004, migration: -0.002 }, stances: { specialists: -2, business: -1, youth: -0.5, clergy: -0.5, security: 0.5 } },
    ],
  },
  {
    id: 'conscription', name: 'Комплектование армии', category: 'security', months: 12, load: 3,
    options: [
      { id: 'volunteer', name: 'Добровольцы', desc: 'Небольшая профессиональная армия.', effects: { manpower: 0.02 }, stances: { youth: 1, workers: 0.3, security: -0.5 } },
      { id: 'selective', name: 'Выборочный призыв', desc: 'Призывают часть годных; льготы и отсрочки.', effects: { manpower: 0.07, growth: -0.001 }, stances: { youth: -0.5, security: 0.5 } },
      { id: 'universal', name: 'Всеобщая воинская обязанность', desc: 'Служат все годные мужчины; большой обученный резерв.', effects: { manpower: 0.15, growth: -0.003 }, stances: { youth: -1.5, security: 1.5, rural: -0.5 } },
    ],
  },
  {
    id: 'colonial', name: 'Колониальное управление', category: 'state', colonial: true, months: 18, load: 4,
    options: [
      { id: 'direct', name: 'Прямое управление', desc: 'Колонией правят чиновники метрополии; местные элиты отстранены.', effects: { colonyRevenue: 0.2, colonyUnrest: 0.12 }, stances: { officials: 0.5, business: 0.5 } },
      { id: 'indirect', name: 'Косвенное управление', desc: 'Правят местные князья и вожди под надзором резидентов метрополии.', effects: { colonyUnrest: -0.04 }, stances: {} },
      { id: 'self_rule', name: 'Самоуправление и реформы', desc: 'Выборные советы, местные министры, обещание доминиона.', effects: { colonyRevenue: -0.3, colonyUnrest: -0.12, legitimacy: 1 }, stances: { specialists: 0.5, business: -0.5, security: -0.5 } },
      { id: 'assimilation', name: 'Ассимиляция', desc: 'Колонии объявлены частью метрополии; права — только для «принявших культуру метрополии».', effects: { colonyRevenue: 0.1, colonyUnrest: 0.08 }, stances: { officials: 0.5, clergy: 0.3 } },
    ],
  },
  {
    id: 'migration', name: 'Въезд и выезд', category: 'social', months: 6, load: 2,
    options: [
      { id: 'open', name: 'Свободные въезд и выезд', desc: 'Беженцы и переселенцы принимаются; граждане свободно уезжают.', effects: { migration: 0.002, growth: 0.001 }, stances: { business: 0.8, specialists: 0.5, workers: -0.8, rural: -0.5 } },
      { id: 'controlled', name: 'Квоты на въезд', desc: 'Въезд по квотам; беженцев принимают выборочно.', effects: { migration: 0.0005 }, stances: {} },
      { id: 'closed', name: 'Запрет выезда', desc: 'Граждане не могут покинуть страну без разрешения; въезд почти закрыт.', effects: { migration: -0.0003, growth: -0.002, repression: 0.1 }, stances: { security: 0.5, officials: 0.3, specialists: -1.5, business: -1 } },
    ],
  },
  {
    id: 'emergency', name: 'Чрезвычайное положение', category: 'security', months: 1, load: 1,
    options: [
      { id: 'none', name: 'Нет', desc: 'Права граждан действуют в полном объёме.', effects: {}, stances: {} },
      { id: 'partial', name: 'Частичное', desc: 'Запрет собраний и забастовок, военные суды в отдельных провинциях.', effects: { repression: 0.25, stability: 2, growth: -0.002 }, stances: { security: 1, specialists: -1, workers: -1, youth: -1 } },
      { id: 'full', name: 'Полное', desc: 'Конституционные права приостановлены по всей стране.', effects: { repression: 0.5, stability: 3, growth: -0.005, legitimacy: -4 }, stances: { security: 1.5, specialists: -2, workers: -1.5, youth: -1.5, business: -0.5 } },
    ],
  },
  {
    id: 'education', name: 'Народное образование', category: 'social', months: 24, load: 3,
    options: [
      { id: 'paid', name: 'Начальная школа не для всех', desc: 'Школы платные или есть только в городах.', effects: { literacy: -0.001 }, stances: { youth: -0.8, specialists: -0.5, clergy: 0.3 } },
      { id: 'public', name: 'Обязательная начальная школа', desc: 'Бесплатная начальная школа для всех детей.', effects: { literacy: 0.002 }, stances: { specialists: 0.3 }, requires: { line: 'education', min: 0.015 } },
      { id: 'free', name: 'Всеобщее школьное и бесплатное высшее', desc: 'Средние школы, рабфаки и стипендии в университетах.', effects: { literacy: 0.004, research: 0.06 }, stances: { youth: 1.5, specialists: 1, workers: 0.5 }, requires: { line: 'education', min: 0.03 } },
    ],
  },
  {
    id: 'corruption', name: 'Честность управления', category: 'state', months: 12, load: 4,
    options: [
      { id: 'lax', name: 'Попустительство', desc: 'Взятки и кумовство — часть управления.', effects: { collection: -0.08, growth: -0.003 }, stances: { officials: 1.5, business: -0.3, specialists: -1 } },
      { id: 'standard', name: 'Обычный контроль', desc: 'Ревизии и выборочные дела.', effects: {}, stances: {} },
      { id: 'strict', name: 'Строгий контроль', desc: 'Счётная палата, декларации, суды над казнокрадами.', effects: { collection: 0.06, growth: 0.002, admin: -0.05 }, stances: { officials: -2, specialists: 1.5, business: 0.3 } },
    ],
  },
  {
    id: 'death_penalty', name: 'Смертная казнь', category: 'rights', months: 3, load: 1, module: 'laws_justice',
    options: [
      { id: 'abolished', name: 'Отменена', desc: 'Высшая мера — пожизненное заключение.', effects: { legitimacy: 1 }, stances: { specialists: 0.5 } },
      { id: 'retained', name: 'Сохраняется', desc: 'Смертная казнь за тяжкие преступления.', effects: { repression: 0.05 }, stances: { security: 0.5, specialists: -0.3 } },
    ],
  },
  {
    id: 'amnesty_policy', name: 'Политические заключённые', category: 'rights', months: 3, load: 1, module: 'laws_justice',
    options: [
      { id: 'none', name: 'Нет политических преследований', desc: 'Дела за взгляды не возбуждаются.', effects: { legitimacy: 2 }, stances: { specialists: 1, youth: 1, security: -0.5 } },
      { id: 'selective', name: 'Преследование активистов', desc: 'Тюрьма и ссылка для руководителей оппозиции.', effects: { repression: 0.15, legitimacy: -2 }, stances: { security: 0.5, specialists: -1, youth: -1 } },
      { id: 'mass', name: 'Массовые политические заключения', desc: 'Лагеря для десятков тысяч людей за участие в оппозиции, забастовках и публикациях. Это преступление против граждан.', effects: { repression: 0.4, legitimacy: -5, research: -0.05 }, stances: { security: 1.5, specialists: -2, youth: -1.5, workers: -1 } },
    ],
  },
];

export const POLICY = Object.fromEntries(POLICIES.map((p) => [p.id, p])) as Record<string, Policy>;

export function lawOption(policy: string, option: string): LawOption | undefined {
  return POLICY[policy]?.options.find((o) => o.id === option);
}
