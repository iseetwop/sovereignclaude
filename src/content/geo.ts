/**
 * Географические единицы карты (по объектам Natural Earth 1:50m из пакета world-atlas).
 * Каждая единица — «гео-код»: из неё генератор нарезает провинции. Сценарии назначают
 * провинциям владельцев по гео-кодам и пространственным правилам.
 *
 * Показатели 2026 года — ОЦЕНКИ (население, номинальный ВВП в млрд $, численность
 * вооружённых сил в тыс.) на 1 января 2026 г. для стартового сценария. Источник
 * происхождения: сводные оценки МВФ/ООН/IISS, округлены; в игре помечаются как «оценка».
 */

export type MacroRegion =
  | 'weur' | 'neur' | 'seur' | 'ceur' | 'eeur' | 'sib' | 'cauc' | 'anat' | 'levant' | 'iran'
  | 'arab' | 'egypt' | 'maghreb' | 'casia' | 'sasia' | 'china' | 'mongolia' | 'korea' | 'japan'
  | 'seasia' | 'wafr' | 'eafr' | 'cafr' | 'safr' | 'nam' | 'mesoam' | 'carib' | 'andes' | 'soam' | 'oce';

export type GovForm =
  | 'absmon' | 'constmon' | 'feudal' | 'imperial' | 'pres' | 'parl' | 'onepart' | 'junta'
  | 'theocracy' | 'oligarchic' | 'tribal' | 'provisional';

export type Regime = 'dem' | 'hyb' | 'aut';

export interface GeoDef {
  /** Ключ объекта в world-atlas (английское имя) */
  key: string;
  code: string;
  name: string;
  region: MacroRegion;
  /** население 2026, млн */
  pop: number;
  /** номинальный ВВП 2026, млрд $ */
  gdp: number;
  gov: GovForm;
  regime: Regime;
  /** вооружённые силы, тыс. чел. */
  mil: number;
  /** владелец в 2026 г. для несамостоятельных территорий */
  owner?: string;
  capital?: string;
  culture: string;
  religion: string;
}

type Row = [string, string, string, MacroRegion, number, number, GovForm, Regime, number, string, string, string, string];

// key, code, name, region, pop, gdp, gov, regime, mil, owner, capital, culture, religion
const ROWS: Row[] = [
  ['Afghanistan', 'AFG', 'Афганистан', 'casia', 43, 17, 'theocracy', 'aut', 150, '', 'Кабул', 'afghan', 'sunni'],
  ['Albania', 'ALB', 'Албания', 'ceur', 2.7, 27, 'parl', 'hyb', 7, '', 'Тирана', 'albanian', 'sunni'],
  ['Algeria', 'DZA', 'Алжир', 'maghreb', 47.4, 270, 'pres', 'aut', 130, '', 'Алжир', 'maghrebi', 'sunni'],
  ['American Samoa', 'ASM', 'Американское Самоа', 'oce', 0.045, 0.9, 'pres', 'dem', 0, 'USA', '', 'polynesian', 'protestant'],
  ['Andorra', '-', '', 'seur', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['Anguilla', 'AIA', 'Ангилья', 'carib', 0.016, 0.3, 'parl', 'dem', 0, 'GBR', '', 'caribbean', 'protestant'],
  ['Angola', 'AGO', 'Ангола', 'cafr', 39, 110, 'pres', 'aut', 107, '', 'Луанда', 'bantu_c', 'catholic'],
  ['Antigua and Barb.', 'ATG', 'Антигуа и Барбуда', 'carib', 0.09, 2.3, 'constmon', 'dem', 0.2, '', 'Сент-Джонс', 'caribbean', 'protestant'],
  ['Argentina', 'ARG', 'Аргентина', 'soam', 46, 680, 'pres', 'dem', 72, '', 'Буэнос-Айрес', 'hispanic', 'catholic'],
  ['Armenia', 'ARM', 'Армения', 'cauc', 3.0, 28, 'parl', 'hyb', 45, '', 'Ереван', 'armenian', 'orthodox'],
  ['Aruba', 'ABW', 'Аруба', 'carib', 0.11, 4, 'parl', 'dem', 0, 'NLD', '', 'caribbean', 'catholic'],
  ['Ashmore and Cartier Is.', 'AUS', 'Австралия', 'oce', 0, 0, 'constmon', 'dem', 0, '', '', 'anglo', 'protestant'],
  ['Australia', 'AUS', 'Австралия', 'oce', 27.5, 1800, 'constmon', 'dem', 60, '', 'Канберра', 'anglo', 'protestant'],
  ['Austria', 'AUT', 'Австрия', 'weur', 9.2, 560, 'parl', 'dem', 23, '', 'Вена', 'german', 'catholic'],
  ['Azerbaijan', 'AZE', 'Азербайджан', 'cauc', 10.2, 78, 'pres', 'aut', 65, '', 'Баку', 'azeri', 'shia'],
  ['Bahamas', 'BHS', 'Багамы', 'carib', 0.4, 16, 'constmon', 'dem', 1.5, '', 'Нассау', 'caribbean', 'protestant'],
  ['Bahrain', 'BHR', 'Бахрейн', 'arab', 1.6, 48, 'absmon', 'aut', 8, '', 'Манама', 'gulf_arab', 'shia'],
  ['Bangladesh', 'BGD', 'Бангладеш', 'sasia', 175, 470, 'parl', 'hyb', 163, '', 'Дакка', 'bengali', 'sunni'],
  ['Barbados', 'BRB', 'Барбадос', 'carib', 0.28, 7, 'parl', 'dem', 0.6, '', 'Бриджтаун', 'caribbean', 'protestant'],
  ['Belarus', 'BLR', 'Беларусь', 'eeur', 9.1, 75, 'pres', 'aut', 48, '', 'Минск', 'belarusian', 'orthodox'],
  ['Belgium', 'BEL', 'Бельгия', 'weur', 11.9, 690, 'constmon', 'dem', 25, '', 'Брюссель', 'belgian', 'catholic'],
  ['Belize', 'BLZ', 'Белиз', 'mesoam', 0.42, 3.5, 'constmon', 'dem', 1.5, '', 'Бельмопан', 'caribbean', 'catholic'],
  ['Benin', 'BEN', 'Бенин', 'wafr', 14.5, 23, 'pres', 'hyb', 12, '', 'Порто-Ново', 'west_african', 'animist'],
  ['Bermuda', 'BMU', 'Бермуды', 'nam', 0.064, 8, 'parl', 'dem', 0, 'GBR', '', 'caribbean', 'protestant'],
  ['Bhutan', 'BTN', 'Бутан', 'sasia', 0.79, 3.5, 'constmon', 'hyb', 8, '', 'Тхимпху', 'tibetan', 'buddhist'],
  ['Bolivia', 'BOL', 'Боливия', 'andes', 12.6, 50, 'pres', 'hyb', 34, '', 'Ла-Пас', 'andean', 'catholic'],
  ['Bosnia and Herz.', 'BIH', 'Босния и Герцеговина', 'ceur', 3.2, 30, 'parl', 'hyb', 10, '', 'Сараево', 'south_slav', 'sunni'],
  ['Botswana', 'BWA', 'Ботсвана', 'safr', 2.5, 21, 'parl', 'dem', 9, '', 'Габороне', 'bantu_s', 'protestant'],
  ['Brazil', 'BRA', 'Бразилия', 'soam', 213, 2300, 'pres', 'dem', 366, '', 'Бразилиа', 'brazilian', 'catholic'],
  ['Br. Indian Ocean Ter.', '-', '', 'oce', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['British Virgin Is.', 'VGB', 'Британские Виргинские острова', 'carib', 0.04, 1.5, 'parl', 'dem', 0, 'GBR', '', 'caribbean', 'protestant'],
  ['Brunei', 'BRN', 'Бруней', 'seasia', 0.46, 16, 'absmon', 'aut', 7, '', 'Бандар-Сери-Бегаван', 'malay', 'sunni'],
  ['Bulgaria', 'BGR', 'Болгария', 'ceur', 6.4, 120, 'parl', 'dem', 37, '', 'София', 'bulgarian', 'orthodox'],
  ['Burkina Faso', 'BFA', 'Буркина-Фасо', 'wafr', 24, 23, 'junta', 'aut', 11, '', 'Уагадугу', 'sahelian', 'sunni'],
  ['Burundi', 'BDI', 'Бурунди', 'eafr', 14, 3.5, 'pres', 'aut', 30, '', 'Гитега', 'bantu_e', 'catholic'],
  ['Cabo Verde', 'CPV', 'Кабо-Верде', 'wafr', 0.53, 3, 'parl', 'dem', 1, '', 'Прая', 'lusophone_af', 'catholic'],
  ['Cambodia', 'KHM', 'Камбоджа', 'seasia', 17.8, 50, 'constmon', 'aut', 124, '', 'Пномпень', 'khmer', 'buddhist'],
  ['Cameroon', 'CMR', 'Камерун', 'cafr', 30, 55, 'pres', 'aut', 25, '', 'Яунде', 'bantu_c', 'catholic'],
  ['Canada', 'CAN', 'Канада', 'nam', 40.5, 2300, 'constmon', 'dem', 68, '', 'Оттава', 'anglo', 'catholic'],
  ['Cayman Is.', 'CYM', 'Каймановы острова', 'carib', 0.07, 7, 'parl', 'dem', 0, 'GBR', '', 'caribbean', 'protestant'],
  ['Central African Rep.', 'CAF', 'ЦАР', 'cafr', 5.5, 3, 'pres', 'aut', 9, '', 'Банги', 'bantu_c', 'catholic'],
  ['Chad', 'TCD', 'Чад', 'cafr', 20, 19, 'junta', 'aut', 35, '', 'Нджамена', 'sahelian', 'sunni'],
  ['Chile', 'CHL', 'Чили', 'soam', 19.8, 350, 'pres', 'dem', 69, '', 'Сантьяго', 'hispanic', 'catholic'],
  ['China', 'CHN', 'Китай', 'china', 1407, 20000, 'onepart', 'aut', 2035, '', 'Пекин', 'chinese', 'folk'],
  ['Colombia', 'COL', 'Колумбия', 'andes', 53, 440, 'pres', 'dem', 293, '', 'Богота', 'hispanic', 'catholic'],
  ['Comoros', 'COM', 'Коморы', 'eafr', 0.88, 1.5, 'pres', 'aut', 1, '', 'Морони', 'swahili', 'sunni'],
  ['Congo', 'COG', 'Республика Конго', 'cafr', 6.4, 16, 'pres', 'aut', 10, '', 'Браззавиль', 'bantu_c', 'catholic'],
  ['Cook Is.', 'COK', 'Острова Кука', 'oce', 0.015, 0.4, 'parl', 'dem', 0, 'NZL', '', 'polynesian', 'protestant'],
  ['Costa Rica', 'CRI', 'Коста-Рика', 'mesoam', 5.2, 100, 'pres', 'dem', 0, '', 'Сан-Хосе', 'hispanic', 'catholic'],
  ["Côte d'Ivoire", 'CIV', "Кот-д'Ивуар", 'wafr', 32, 95, 'pres', 'hyb', 27, '', 'Ямусукро', 'west_african', 'sunni'],
  ['Croatia', 'HRV', 'Хорватия', 'ceur', 3.8, 100, 'parl', 'dem', 14, '', 'Загреб', 'south_slav', 'catholic'],
  ['Cuba', 'CUB', 'Куба', 'carib', 10.9, 110, 'onepart', 'aut', 49, '', 'Гавана', 'hispanic', 'catholic'],
  ['Curaçao', 'CUW', 'Кюрасао', 'carib', 0.15, 3.5, 'parl', 'dem', 0, 'NLD', '', 'caribbean', 'catholic'],
  ['Cyprus', 'CYP', 'Кипр', 'seur', 1.4, 38, 'pres', 'dem', 12, '', 'Никосия', 'greek', 'orthodox'],
  ['N. Cyprus', 'CYP', 'Кипр', 'seur', 0, 0, 'pres', 'dem', 0, '', '', 'greek', 'orthodox'],
  ['Czechia', 'CZE', 'Чехия', 'ceur', 10.9, 380, 'parl', 'dem', 27, '', 'Прага', 'czech', 'secular'],
  ['Dem. Rep. Congo', 'COD', 'ДР Конго', 'cafr', 112, 75, 'pres', 'aut', 135, '', 'Киншаса', 'bantu_c', 'catholic'],
  ['Denmark', 'DNK', 'Дания', 'neur', 6.0, 440, 'constmon', 'dem', 15, '', 'Копенгаген', 'scandinavian', 'protestant'],
  ['Djibouti', 'DJI', 'Джибути', 'eafr', 1.2, 4.5, 'pres', 'aut', 10, '', 'Джибути', 'somali', 'sunni'],
  ['Dominica', 'DMA', 'Доминика', 'carib', 0.07, 0.7, 'parl', 'dem', 0, '', 'Розо', 'caribbean', 'catholic'],
  ['Dominican Rep.', 'DOM', 'Доминиканская Республика', 'carib', 11.5, 135, 'pres', 'dem', 56, '', 'Санто-Доминго', 'hispanic', 'catholic'],
  ['Ecuador', 'ECU', 'Эквадор', 'andes', 18.3, 130, 'pres', 'dem', 41, '', 'Кито', 'hispanic', 'catholic'],
  ['Egypt', 'EGY', 'Египет', 'egypt', 118, 400, 'pres', 'aut', 438, '', 'Каир', 'egyptian', 'sunni'],
  ['El Salvador', 'SLV', 'Сальвадор', 'mesoam', 6.4, 37, 'pres', 'hyb', 24, '', 'Сан-Сальвадор', 'hispanic', 'catholic'],
  ['Eq. Guinea', 'GNQ', 'Экваториальная Гвинея', 'cafr', 1.9, 13, 'pres', 'aut', 1.5, '', 'Малабо', 'bantu_c', 'catholic'],
  ['Eritrea', 'ERI', 'Эритрея', 'eafr', 3.6, 2.5, 'onepart', 'aut', 200, '', 'Асмэра', 'habesha', 'orthodox'],
  ['Estonia', 'EST', 'Эстония', 'eeur', 1.37, 45, 'parl', 'dem', 7, '', 'Таллин', 'finnic', 'secular'],
  ['eSwatini', 'SWZ', 'Эсватини', 'safr', 1.25, 5, 'absmon', 'aut', 3, '', 'Мбабане', 'bantu_s', 'protestant'],
  ['Ethiopia', 'ETH', 'Эфиопия', 'eafr', 135, 150, 'parl', 'aut', 160, '', 'Аддис-Абеба', 'habesha', 'orthodox'],
  ['Faeroe Is.', 'FRO', 'Фарерские острова', 'neur', 0.055, 3.9, 'parl', 'dem', 0, 'DNK', '', 'scandinavian', 'protestant'],
  ['Falkland Is.', 'FLK', 'Фолклендские острова', 'soam', 0.004, 0.3, 'parl', 'dem', 0, 'GBR', '', 'anglo', 'protestant'],
  ['Fiji', 'FJI', 'Фиджи', 'oce', 0.93, 6, 'parl', 'hyb', 4, '', 'Сува', 'melanesian', 'protestant'],
  ['Finland', 'FIN', 'Финляндия', 'neur', 5.6, 310, 'parl', 'dem', 24, '', 'Хельсинки', 'finnic', 'protestant'],
  ['Åland', 'FIN', 'Финляндия', 'neur', 0, 0, 'parl', 'dem', 0, '', '', 'finnic', 'protestant'],
  ['France', 'FRA', 'Франция', 'weur', 68.8, 3300, 'pres', 'dem', 203, '', 'Париж', 'french', 'catholic'],
  ['Fr. Polynesia', 'PYF', 'Французская Полинезия', 'oce', 0.28, 6.5, 'parl', 'dem', 0, 'FRA', '', 'polynesian', 'protestant'],
  ['Fr. S. Antarctic Lands', '-', '', 'oce', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['Gabon', 'GAB', 'Габон', 'cafr', 2.5, 22, 'pres', 'aut', 5, '', 'Либревиль', 'bantu_c', 'catholic'],
  ['Gambia', 'GMB', 'Гамбия', 'wafr', 2.8, 2.6, 'pres', 'hyb', 1, '', 'Банжул', 'sahelian', 'sunni'],
  ['Georgia', 'GEO', 'Грузия', 'cauc', 3.8, 35, 'parl', 'hyb', 21, '', 'Тбилиси', 'georgian', 'orthodox'],
  ['Germany', 'DEU', 'Германия', 'weur', 83.5, 4900, 'parl', 'dem', 182, '', 'Берлин', 'german', 'protestant'],
  ['Ghana', 'GHA', 'Гана', 'wafr', 35, 85, 'pres', 'dem', 16, '', 'Аккра', 'west_african', 'protestant'],
  ['Greece', 'GRC', 'Греция', 'seur', 10.3, 270, 'parl', 'dem', 140, '', 'Афины', 'greek', 'orthodox'],
  ['Greenland', 'GRL', 'Гренландия', 'nam', 0.057, 3.5, 'parl', 'dem', 0, 'DNK', '', 'inuit', 'protestant'],
  ['Grenada', 'GRD', 'Гренада', 'carib', 0.12, 1.4, 'constmon', 'dem', 0, '', 'Сент-Джорджес', 'caribbean', 'catholic'],
  ['Guam', 'GUM', 'Гуам', 'oce', 0.17, 6.5, 'pres', 'dem', 0, 'USA', '', 'micronesian', 'catholic'],
  ['Guatemala', 'GTM', 'Гватемала', 'mesoam', 18.7, 120, 'pres', 'hyb', 18, '', 'Гватемала', 'mesoamerican', 'catholic'],
  ['Guernsey', 'GBR', 'Великобритания', 'weur', 0, 0, 'constmon', 'dem', 0, '', '', 'anglo', 'protestant'],
  ['Guinea', 'GIN', 'Гвинея', 'wafr', 15, 27, 'junta', 'aut', 10, '', 'Конакри', 'west_african', 'sunni'],
  ['Guinea-Bissau', 'GNB', 'Гвинея-Бисау', 'wafr', 2.2, 2.3, 'junta', 'aut', 4, '', 'Бисау', 'lusophone_af', 'sunni'],
  ['Guyana', 'GUY', 'Гайана', 'soam', 0.83, 30, 'pres', 'dem', 3, '', 'Джорджтаун', 'caribbean', 'protestant'],
  ['Haiti', 'HTI', 'Гаити', 'carib', 11.9, 26, 'provisional', 'hyb', 1, '', 'Порт-о-Пренс', 'haitian', 'catholic'],
  ['Heard I. and McDonald Is.', '-', '', 'oce', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['Honduras', 'HND', 'Гондурас', 'mesoam', 11, 39, 'pres', 'hyb', 15, '', 'Тегусигальпа', 'hispanic', 'catholic'],
  ['Hong Kong', 'HKG', 'Гонконг', 'china', 7.5, 410, 'onepart', 'hyb', 0, 'CHN', '', 'chinese', 'folk'],
  ['Hungary', 'HUN', 'Венгрия', 'ceur', 9.5, 240, 'parl', 'hyb', 33, '', 'Будапешт', 'hungarian', 'catholic'],
  ['Iceland', 'ISL', 'Исландия', 'neur', 0.4, 35, 'parl', 'dem', 0, '', 'Рейкьявик', 'scandinavian', 'protestant'],
  ['India', 'IND', 'Индия', 'sasia', 1470, 4300, 'parl', 'dem', 1455, '', 'Нью-Дели', 'indian', 'hindu'],
  ['Siachen Glacier', 'IND', 'Индия', 'sasia', 0, 0, 'parl', 'dem', 0, '', '', 'indian', 'hindu'],
  ['Indian Ocean Ter.', '-', '', 'oce', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['Indonesia', 'IDN', 'Индонезия', 'seasia', 285, 1500, 'pres', 'dem', 400, '', 'Джакарта', 'malay', 'sunni'],
  ['Iran', 'IRN', 'Иран', 'iran', 92, 360, 'theocracy', 'aut', 610, '', 'Тегеран', 'persian', 'shia'],
  ['Iraq', 'IRQ', 'Ирак', 'levant', 47, 270, 'parl', 'hyb', 193, '', 'Багдад', 'levant_arab', 'shia'],
  ['Ireland', 'IRL', 'Ирландия', 'weur', 5.4, 600, 'parl', 'dem', 8, '', 'Дублин', 'irish', 'catholic'],
  ['Isle of Man', 'GBR', 'Великобритания', 'weur', 0, 0, 'constmon', 'dem', 0, '', '', 'anglo', 'protestant'],
  ['Israel', 'ISR', 'Израиль', 'levant', 10.1, 580, 'parl', 'dem', 170, '', 'Иерусалим', 'hebrew', 'jewish'],
  ['Italy', 'ITA', 'Италия', 'seur', 58.8, 2500, 'parl', 'dem', 165, '', 'Рим', 'italian', 'catholic'],
  ['Jamaica', 'JAM', 'Ямайка', 'carib', 2.8, 21, 'constmon', 'dem', 4, '', 'Кингстон', 'caribbean', 'protestant'],
  ['Japan', 'JPN', 'Япония', 'japan', 123, 4300, 'constmon', 'dem', 247, '', 'Токио', 'japanese', 'shinto'],
  ['Jersey', 'GBR', 'Великобритания', 'weur', 0, 0, 'constmon', 'dem', 0, '', '', 'anglo', 'protestant'],
  ['Jordan', 'JOR', 'Иордания', 'levant', 11.6, 56, 'constmon', 'aut', 100, '', 'Амман', 'levant_arab', 'sunni'],
  ['Kazakhstan', 'KAZ', 'Казахстан', 'casia', 20.6, 300, 'pres', 'aut', 39, '', 'Астана', 'kazakh', 'sunni'],
  ['Kenya', 'KEN', 'Кения', 'eafr', 57, 130, 'pres', 'hyb', 24, '', 'Найроби', 'bantu_e', 'protestant'],
  ['Kiribati', 'KIR', 'Кирибати', 'oce', 0.13, 0.3, 'pres', 'dem', 0, '', 'Тарава', 'micronesian', 'catholic'],
  ['Kosovo', 'XKX', 'Косово', 'ceur', 1.6, 12, 'parl', 'dem', 3, '', 'Приштина', 'albanian', 'sunni'],
  ['Kuwait', 'KWT', 'Кувейт', 'arab', 5.0, 165, 'absmon', 'aut', 17, '', 'Эль-Кувейт', 'gulf_arab', 'sunni'],
  ['Kyrgyzstan', 'KGZ', 'Киргизия', 'casia', 7.3, 18, 'pres', 'aut', 11, '', 'Бишкек', 'kyrgyz', 'sunni'],
  ['Laos', 'LAO', 'Лаос', 'seasia', 7.9, 16, 'onepart', 'aut', 29, '', 'Вьентьян', 'thai', 'buddhist'],
  ['Latvia', 'LVA', 'Латвия', 'eeur', 1.86, 45, 'parl', 'dem', 8, '', 'Рига', 'baltic', 'protestant'],
  ['Lebanon', 'LBN', 'Ливан', 'levant', 5.8, 30, 'parl', 'hyb', 60, '', 'Бейрут', 'levant_arab', 'shia'],
  ['Lesotho', 'LSO', 'Лесото', 'safr', 2.4, 2.4, 'constmon', 'dem', 2, '', 'Масеру', 'bantu_s', 'catholic'],
  ['Liberia', 'LBR', 'Либерия', 'wafr', 5.6, 5, 'pres', 'dem', 2, '', 'Монровия', 'west_african', 'protestant'],
  ['Libya', 'LBY', 'Ливия', 'maghreb', 7.5, 48, 'provisional', 'aut', 50, '', 'Триполи', 'maghrebi', 'sunni'],
  ['Liechtenstein', '-', '', 'weur', 0, 0, 'constmon', 'dem', 0, '', '', '', ''],
  ['Lithuania', 'LTU', 'Литва', 'eeur', 2.9, 85, 'parl', 'dem', 23, '', 'Вильнюс', 'baltic', 'catholic'],
  ['Luxembourg', 'LUX', 'Люксембург', 'weur', 0.68, 95, 'constmon', 'dem', 1, '', 'Люксембург', 'german', 'catholic'],
  ['Macao', 'MAC', 'Макао', 'china', 0.7, 55, 'onepart', 'hyb', 0, 'CHN', '', 'chinese', 'folk'],
  ['Macedonia', 'MKD', 'Северная Македония', 'ceur', 1.8, 18, 'parl', 'dem', 8, '', 'Скопье', 'south_slav', 'orthodox'],
  ['Madagascar', 'MDG', 'Мадагаскар', 'eafr', 32, 17, 'junta', 'aut', 13, '', 'Антананариву', 'malagasy', 'protestant'],
  ['Malawi', 'MWI', 'Малави', 'safr', 22, 11, 'pres', 'dem', 11, '', 'Лилонгве', 'bantu_s', 'protestant'],
  ['Malaysia', 'MYS', 'Малайзия', 'seasia', 35.5, 470, 'constmon', 'hyb', 113, '', 'Куала-Лумпур', 'malay', 'sunni'],
  ['Maldives', 'MDV', 'Мальдивы', 'sasia', 0.53, 7, 'pres', 'hyb', 4, '', 'Мале', 'indian', 'sunni'],
  ['Mali', 'MLI', 'Мали', 'wafr', 24.5, 22, 'junta', 'aut', 41, '', 'Бамако', 'sahelian', 'sunni'],
  ['Malta', 'MLT', 'Мальта', 'seur', 0.56, 25, 'parl', 'dem', 2, '', 'Валлетта', 'maltese', 'catholic'],
  ['Marshall Is.', 'MHL', 'Маршалловы Острова', 'oce', 0.04, 0.3, 'pres', 'dem', 0, '', 'Маджуро', 'micronesian', 'protestant'],
  ['Mauritania', 'MRT', 'Мавритания', 'wafr', 5.2, 11, 'pres', 'aut', 16, '', 'Нуакшот', 'maghrebi', 'sunni'],
  ['Mauritius', 'MUS', 'Маврикий', 'eafr', 1.26, 16, 'parl', 'dem', 0, '', 'Порт-Луи', 'indian', 'hindu'],
  ['Mexico', 'MEX', 'Мексика', 'mesoam', 133, 1900, 'pres', 'hyb', 216, '', 'Мехико', 'mexican', 'catholic'],
  ['Micronesia', 'FSM', 'Микронезия', 'oce', 0.11, 0.5, 'pres', 'dem', 0, '', 'Паликир', 'micronesian', 'catholic'],
  ['Moldova', 'MDA', 'Молдавия', 'ceur', 2.4, 19, 'parl', 'dem', 5, '', 'Кишинёв', 'romanian', 'orthodox'],
  ['Monaco', '-', '', 'weur', 0, 0, 'constmon', 'dem', 0, '', '', '', ''],
  ['Mongolia', 'MNG', 'Монголия', 'mongolia', 3.5, 24, 'parl', 'dem', 10, '', 'Улан-Батор', 'mongol', 'buddhist'],
  ['Montenegro', 'MNE', 'Черногория', 'ceur', 0.62, 9, 'parl', 'dem', 2, '', 'Подгорица', 'south_slav', 'orthodox'],
  ['Montserrat', 'MSR', 'Монтсеррат', 'carib', 0.004, 0.1, 'parl', 'dem', 0, 'GBR', '', 'caribbean', 'protestant'],
  ['Morocco', 'MAR', 'Марокко', 'maghreb', 38.5, 170, 'constmon', 'aut', 196, '', 'Рабат', 'maghrebi', 'sunni'],
  ['Mozambique', 'MOZ', 'Мозамбик', 'safr', 35, 24, 'pres', 'aut', 11, '', 'Мапуту', 'lusophone_af', 'catholic'],
  ['Myanmar', 'MMR', 'Мьянма', 'seasia', 54.5, 70, 'junta', 'aut', 150, '', 'Нейпьидо', 'burmese', 'buddhist'],
  ['N. Mariana Is.', 'MNP', 'Северные Марианские острова', 'oce', 0.05, 1.2, 'pres', 'dem', 0, 'USA', '', 'micronesian', 'catholic'],
  ['Namibia', 'NAM', 'Намибия', 'safr', 3.1, 14, 'pres', 'dem', 10, '', 'Виндхук', 'bantu_s', 'protestant'],
  ['Nauru', 'NRU', 'Науру', 'oce', 0.012, 0.2, 'parl', 'dem', 0, '', 'Ярен', 'micronesian', 'protestant'],
  ['Nepal', 'NPL', 'Непал', 'sasia', 29.9, 45, 'parl', 'hyb', 96, '', 'Катманду', 'nepali', 'hindu'],
  ['Netherlands', 'NLD', 'Нидерланды', 'weur', 18.1, 1300, 'constmon', 'dem', 34, '', 'Амстердам', 'dutch', 'secular'],
  ['New Caledonia', 'NCL', 'Новая Каледония', 'oce', 0.27, 10, 'parl', 'dem', 0, 'FRA', '', 'melanesian', 'catholic'],
  ['New Zealand', 'NZL', 'Новая Зеландия', 'oce', 5.3, 270, 'constmon', 'dem', 9, '', 'Веллингтон', 'anglo', 'protestant'],
  ['Nicaragua', 'NIC', 'Никарагуа', 'mesoam', 7.0, 21, 'pres', 'aut', 12, '', 'Манагуа', 'hispanic', 'catholic'],
  ['Niger', 'NER', 'Нигер', 'wafr', 28.5, 21, 'junta', 'aut', 33, '', 'Ниамей', 'sahelian', 'sunni'],
  ['Nigeria', 'NGA', 'Нигерия', 'wafr', 237, 300, 'pres', 'hyb', 143, '', 'Абуджа', 'nigerian', 'sunni'],
  ['Niue', 'NIU', 'Ниуэ', 'oce', 0.002, 0.03, 'parl', 'dem', 0, 'NZL', '', 'polynesian', 'protestant'],
  ['Norfolk Island', 'NFK', 'Норфолк', 'oce', 0.002, 0.05, 'parl', 'dem', 0, 'AUS', '', 'anglo', 'protestant'],
  ['North Korea', 'PRK', 'КНДР', 'korea', 26.3, 30, 'onepart', 'aut', 1280, '', 'Пхеньян', 'korean', 'secular'],
  ['Norway', 'NOR', 'Норвегия', 'neur', 5.6, 520, 'constmon', 'dem', 23, '', 'Осло', 'scandinavian', 'protestant'],
  ['Oman', 'OMN', 'Оман', 'arab', 5.3, 110, 'absmon', 'aut', 43, '', 'Маскат', 'gulf_arab', 'ibadi'],
  ['Pakistan', 'PAK', 'Пакистан', 'sasia', 255, 410, 'parl', 'hyb', 660, '', 'Исламабад', 'pakistani', 'sunni'],
  ['Palau', 'PLW', 'Палау', 'oce', 0.018, 0.3, 'pres', 'dem', 0, '', 'Нгерулмуд', 'micronesian', 'catholic'],
  ['Palestine', 'PSE', 'Палестина', 'levant', 5.5, 17, 'provisional', 'aut', 0, '', 'Рамалла', 'levant_arab', 'sunni'],
  ['Panama', 'PAN', 'Панама', 'mesoam', 4.5, 90, 'pres', 'dem', 0, '', 'Панама', 'hispanic', 'catholic'],
  ['Papua New Guinea', 'PNG', 'Папуа — Новая Гвинея', 'oce', 10.6, 32, 'constmon', 'hyb', 4, '', 'Порт-Морсби', 'melanesian', 'protestant'],
  ['Paraguay', 'PRY', 'Парагвай', 'soam', 7.0, 46, 'pres', 'hyb', 14, '', 'Асунсьон', 'hispanic', 'catholic'],
  ['Peru', 'PER', 'Перу', 'andes', 34.6, 300, 'pres', 'hyb', 81, '', 'Лима', 'andean', 'catholic'],
  ['Philippines', 'PHL', 'Филиппины', 'seasia', 116, 500, 'pres', 'hyb', 145, '', 'Манила', 'filipino', 'catholic'],
  ['Pitcairn Is.', 'PCN', 'Острова Питкэрн', 'oce', 0.00005, 0.001, 'parl', 'dem', 0, 'GBR', '', 'polynesian', 'protestant'],
  ['Poland', 'POL', 'Польша', 'ceur', 37.4, 980, 'parl', 'dem', 200, '', 'Варшава', 'polish', 'catholic'],
  ['Portugal', 'PRT', 'Португалия', 'seur', 10.6, 320, 'parl', 'dem', 24, '', 'Лиссабон', 'portuguese', 'catholic'],
  ['Puerto Rico', 'PRI', 'Пуэрто-Рико', 'carib', 3.2, 120, 'pres', 'dem', 0, 'USA', '', 'hispanic', 'catholic'],
  ['Qatar', 'QAT', 'Катар', 'arab', 3.1, 220, 'absmon', 'aut', 17, '', 'Доха', 'gulf_arab', 'sunni'],
  ['Romania', 'ROU', 'Румыния', 'ceur', 18.9, 420, 'pres', 'dem', 70, '', 'Бухарест', 'romanian', 'orthodox'],
  ['Russia', 'RUS', 'Россия', 'eeur', 145.5, 2100, 'pres', 'aut', 1320, '', 'Москва', 'russian', 'orthodox'],
  ['Rwanda', 'RWA', 'Руанда', 'eafr', 14.6, 15, 'pres', 'aut', 33, '', 'Кигали', 'bantu_e', 'catholic'],
  ['S. Geo. and the Is.', '-', '', 'soam', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['S. Sudan', 'SSD', 'Южный Судан', 'eafr', 12, 5, 'provisional', 'aut', 53, '', 'Джуба', 'nilotic', 'animist'],
  ['Saint Helena', 'SHN', 'Остров Святой Елены', 'wafr', 0.005, 0.03, 'parl', 'dem', 0, 'GBR', '', 'anglo', 'protestant'],
  ['Saint Lucia', 'LCA', 'Сент-Люсия', 'carib', 0.18, 2.6, 'constmon', 'dem', 0, '', 'Кастри', 'caribbean', 'catholic'],
  ['Samoa', 'WSM', 'Самоа', 'oce', 0.22, 1.1, 'parl', 'dem', 0, '', 'Апиа', 'polynesian', 'protestant'],
  ['San Marino', '-', '', 'seur', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
  ['São Tomé and Principe', 'STP', 'Сан-Томе и Принсипи', 'cafr', 0.24, 0.8, 'pres', 'dem', 0, '', 'Сан-Томе', 'lusophone_af', 'catholic'],
  ['Saudi Arabia', 'SAU', 'Саудовская Аравия', 'arab', 35, 1150, 'absmon', 'aut', 257, '', 'Эр-Рияд', 'gulf_arab', 'sunni'],
  ['Senegal', 'SEN', 'Сенегал', 'wafr', 18.9, 35, 'pres', 'dem', 14, '', 'Дакар', 'sahelian', 'sunni'],
  ['Serbia', 'SRB', 'Сербия', 'ceur', 6.6, 95, 'parl', 'hyb', 28, '', 'Белград', 'south_slav', 'orthodox'],
  ['Seychelles', 'SYC', 'Сейшельские Острова', 'eafr', 0.13, 2.2, 'pres', 'dem', 0.4, '', 'Виктория', 'creole', 'catholic'],
  ['Sierra Leone', 'SLE', 'Сьерра-Леоне', 'wafr', 8.9, 7, 'pres', 'hyb', 9, '', 'Фритаун', 'west_african', 'sunni'],
  ['Singapore', 'SGP', 'Сингапур', 'seasia', 6.1, 560, 'parl', 'hyb', 51, '', 'Сингапур', 'chinese', 'buddhist'],
  ['Sint Maarten', 'SXM', 'Синт-Мартен', 'carib', 0.04, 1.6, 'parl', 'dem', 0, 'NLD', '', 'caribbean', 'catholic'],
  ['Slovakia', 'SVK', 'Словакия', 'ceur', 5.4, 150, 'parl', 'dem', 18, '', 'Братислава', 'slovak', 'catholic'],
  ['Slovenia', 'SVN', 'Словения', 'ceur', 2.1, 75, 'parl', 'dem', 7, '', 'Любляна', 'south_slav', 'catholic'],
  ['Solomon Is.', 'SLB', 'Соломоновы Острова', 'oce', 0.83, 2, 'constmon', 'dem', 0, '', 'Хониара', 'melanesian', 'protestant'],
  ['Somalia', 'SOM', 'Сомали', 'eafr', 19.7, 13, 'provisional', 'aut', 20, '', 'Могадишо', 'somali', 'sunni'],
  ['Somaliland', 'SOM', 'Сомали', 'eafr', 0, 0, 'provisional', 'aut', 0, '', '', 'somali', 'sunni'],
  ['South Africa', 'ZAF', 'ЮАР', 'safr', 64.5, 430, 'parl', 'dem', 74, '', 'Претория', 'south_african', 'protestant'],
  ['South Korea', 'KOR', 'Республика Корея', 'korea', 51.6, 1900, 'pres', 'dem', 500, '', 'Сеул', 'korean', 'protestant'],
  ['Spain', 'ESP', 'Испания', 'seur', 49.3, 1900, 'constmon', 'dem', 133, '', 'Мадрид', 'spanish', 'catholic'],
  ['Sri Lanka', 'LKA', 'Шри-Ланка', 'sasia', 22, 95, 'pres', 'dem', 255, '', 'Коломбо', 'sinhala', 'buddhist'],
  ['St-Barthélemy', 'BLM', 'Сен-Бартелеми', 'carib', 0.01, 0.4, 'parl', 'dem', 0, 'FRA', '', 'caribbean', 'catholic'],
  ['St-Martin', 'MAF', 'Сен-Мартен', 'carib', 0.03, 0.6, 'parl', 'dem', 0, 'FRA', '', 'caribbean', 'catholic'],
  ['St. Kitts and Nevis', 'KNA', 'Сент-Китс и Невис', 'carib', 0.047, 1.2, 'constmon', 'dem', 0, '', 'Бастер', 'caribbean', 'protestant'],
  ['St. Pierre and Miquelon', 'SPM', 'Сен-Пьер и Микелон', 'nam', 0.006, 0.2, 'parl', 'dem', 0, 'FRA', '', 'french', 'catholic'],
  ['St. Vin. and Gren.', 'VCT', 'Сент-Винсент и Гренадины', 'carib', 0.1, 1.2, 'constmon', 'dem', 0, '', 'Кингстаун', 'caribbean', 'protestant'],
  ['Sudan', 'SDN', 'Судан', 'eafr', 51, 40, 'junta', 'aut', 100, '', 'Хартум', 'sudanese', 'sunni'],
  ['Suriname', 'SUR', 'Суринам', 'soam', 0.64, 4.5, 'pres', 'dem', 2, '', 'Парамарибо', 'caribbean', 'protestant'],
  ['Sweden', 'SWE', 'Швеция', 'neur', 10.6, 640, 'constmon', 'dem', 24, '', 'Стокгольм', 'scandinavian', 'protestant'],
  ['Switzerland', 'CHE', 'Швейцария', 'weur', 9.0, 1000, 'parl', 'dem', 21, '', 'Берн', 'swiss', 'protestant'],
  ['Syria', 'SYR', 'Сирия', 'levant', 25, 25, 'provisional', 'aut', 100, '', 'Дамаск', 'levant_arab', 'sunni'],
  ['Taiwan', 'TWN', 'Тайвань', 'china', 23.3, 850, 'pres', 'dem', 169, '', 'Тайбэй', 'chinese', 'folk'],
  ['Tajikistan', 'TJK', 'Таджикистан', 'casia', 10.6, 16, 'pres', 'aut', 9, '', 'Душанбе', 'tajik', 'sunni'],
  ['Tanzania', 'TZA', 'Танзания', 'eafr', 70, 90, 'pres', 'aut', 27, '', 'Додома', 'swahili', 'protestant'],
  ['Thailand', 'THA', 'Таиланд', 'seasia', 71.6, 560, 'constmon', 'hyb', 360, '', 'Бангкок', 'thai', 'buddhist'],
  ['Timor-Leste', 'TLS', 'Восточный Тимор', 'seasia', 1.4, 2.2, 'parl', 'dem', 2, '', 'Дили', 'melanesian', 'catholic'],
  ['Togo', 'TGO', 'Того', 'wafr', 9.8, 11, 'parl', 'aut', 9, '', 'Ломе', 'west_african', 'animist'],
  ['Tonga', 'TON', 'Тонга', 'oce', 0.1, 0.6, 'constmon', 'dem', 0.6, '', 'Нукуалофа', 'polynesian', 'protestant'],
  ['Trinidad and Tobago', 'TTO', 'Тринидад и Тобаго', 'carib', 1.5, 29, 'parl', 'dem', 5, '', 'Порт-оф-Спейн', 'caribbean', 'catholic'],
  ['Tunisia', 'TUN', 'Тунис', 'maghreb', 12.3, 56, 'pres', 'aut', 36, '', 'Тунис', 'maghrebi', 'sunni'],
  ['Turkey', 'TUR', 'Турция', 'anat', 86.5, 1550, 'pres', 'hyb', 355, '', 'Анкара', 'turkish', 'sunni'],
  ['Turkmenistan', 'TKM', 'Туркмения', 'casia', 7.5, 90, 'pres', 'aut', 36, '', 'Ашхабад', 'turkmen', 'sunni'],
  ['Turks and Caicos Is.', 'TCA', 'Тёркс и Кайкос', 'carib', 0.05, 1.5, 'parl', 'dem', 0, 'GBR', '', 'caribbean', 'protestant'],
  ['U.S. Virgin Is.', 'VIR', 'Виргинские острова США', 'carib', 0.1, 4.5, 'pres', 'dem', 0, 'USA', '', 'caribbean', 'protestant'],
  ['Uganda', 'UGA', 'Уганда', 'eafr', 51, 60, 'pres', 'aut', 45, '', 'Кампала', 'bantu_e', 'catholic'],
  ['Ukraine', 'UKR', 'Украина', 'eeur', 36, 200, 'pres', 'hyb', 900, '', 'Киев', 'ukrainian', 'orthodox'],
  ['United Arab Emirates', 'ARE', 'ОАЭ', 'arab', 11, 570, 'absmon', 'aut', 65, '', 'Абу-Даби', 'gulf_arab', 'sunni'],
  ['United Kingdom', 'GBR', 'Великобритания', 'weur', 69.5, 3900, 'constmon', 'dem', 141, '', 'Лондон', 'anglo', 'protestant'],
  ['United States of America', 'USA', 'США', 'nam', 345, 31000, 'pres', 'dem', 1330, '', 'Вашингтон', 'american', 'protestant'],
  ['Uruguay', 'URY', 'Уругвай', 'soam', 3.4, 85, 'pres', 'dem', 21, '', 'Монтевидео', 'hispanic', 'catholic'],
  ['Uzbekistan', 'UZB', 'Узбекистан', 'casia', 37.5, 120, 'pres', 'aut', 48, '', 'Ташкент', 'uzbek', 'sunni'],
  ['Vanuatu', 'VUT', 'Вануату', 'oce', 0.33, 1.2, 'parl', 'dem', 0, '', 'Порт-Вила', 'melanesian', 'protestant'],
  ['Vatican', '-', '', 'seur', 0, 0, 'theocracy', 'aut', 0, '', '', '', ''],
  ['Venezuela', 'VEN', 'Венесуэла', 'andes', 28.5, 80, 'pres', 'aut', 123, '', 'Каракас', 'hispanic', 'catholic'],
  ['Vietnam', 'VNM', 'Вьетнам', 'seasia', 101.5, 500, 'onepart', 'aut', 482, '', 'Ханой', 'vietnamese', 'buddhist'],
  ['W. Sahara', 'ESH', 'Западная Сахара', 'maghreb', 0.6, 1, 'provisional', 'aut', 0, 'MAR', '', 'maghrebi', 'sunni'],
  ['Wallis and Futuna Is.', 'WLF', 'Уоллис и Футуна', 'oce', 0.011, 0.2, 'parl', 'dem', 0, 'FRA', '', 'polynesian', 'catholic'],
  ['Yemen', 'YEM', 'Йемен', 'arab', 41, 19, 'provisional', 'aut', 40, '', 'Сана', 'gulf_arab', 'shia'],
  ['Zambia', 'ZMB', 'Замбия', 'safr', 21.9, 30, 'pres', 'dem', 16, '', 'Лусака', 'bantu_s', 'protestant'],
  ['Zimbabwe', 'ZWE', 'Зимбабве', 'safr', 17, 45, 'pres', 'aut', 29, '', 'Хараре', 'bantu_s', 'protestant'],
  ['Antarctica', '-', '', 'oce', 0, 0, 'parl', 'dem', 0, '', '', '', ''],
];

const byCode = new Map<string, GeoDef>();
const byKey = new Map<string, GeoDef>();
for (const r of ROWS) {
  const [key, code, name, region, pop, gdp, gov, regime, mil, owner, capital, culture, religion] = r;
  const def: GeoDef = { key, code, name, region, pop, gdp, gov, regime, mil, culture, religion };
  if (owner) def.owner = owner;
  if (capital) def.capital = capital;
  byKey.set(key, def);
  if (code !== '-' && (!byCode.has(code) || pop > 0)) byCode.set(code, def);
}

/** Объекты карты, которые не превращаются в провинции (Антарктика, микрогосударства, необитаемые острова). */
export const isDroppedGeoKey = (key: string): boolean => byKey.get(key)?.code === '-';
export const geoByKey = (key: string): GeoDef | undefined => byKey.get(key);
export const geoByCode = (code: string): GeoDef | undefined => byCode.get(code);
export const allGeoCodes = (): string[] => [...byCode.keys()].sort();
export const allGeo = (): GeoDef[] => [...byCode.values()];

/** Справочник культур: группа нужна для дипломатического сродства и сепаратизма. */
export const CULTURE_GROUP: Record<string, string> = {
  afghan: 'iranic', albanian: 'balkan', maghrebi: 'arabic', polynesian: 'oceanic', bantu_c: 'bantu', bantu_e: 'bantu',
  bantu_s: 'bantu', caribbean: 'creole', hispanic: 'latin_am', armenian: 'caucasian', anglo: 'anglo', german: 'germanic',
  azeri: 'turkic', gulf_arab: 'arabic', bengali: 'indic', belarusian: 'slavic_e', belgian: 'germanic', west_african: 'w_african',
  tibetan: 'himalayan', andean: 'native_am', south_slav: 'slavic_s', brazilian: 'latin_am', malay: 'malay', bulgarian: 'slavic_s',
  sahelian: 'w_african', lusophone_af: 'w_african', khmer: 'se_asian', chinese: 'sinic', swahili: 'bantu', greek: 'hellenic',
  czech: 'slavic_w', scandinavian: 'nordic', somali: 'cushitic', egyptian: 'arabic', mesoamerican: 'native_am', habesha: 'cushitic',
  finnic: 'uralic', melanesian: 'oceanic', french: 'romance', georgian: 'caucasian', inuit: 'arctic', micronesian: 'oceanic',
  haitian: 'creole', hungarian: 'uralic', indian: 'indic', persian: 'iranic', levant_arab: 'arabic', irish: 'celtic',
  hebrew: 'semitic', italian: 'romance', japanese: 'japonic', kazakh: 'turkic', kyrgyz: 'turkic', thai: 'se_asian', baltic: 'baltic',
  malagasy: 'malay', maltese: 'semitic', mexican: 'latin_am', romanian: 'romance', mongol: 'mongolic', burmese: 'se_asian',
  nepali: 'indic', dutch: 'germanic', nigerian: 'w_african', korean: 'koreanic', pakistani: 'indic', filipino: 'malay',
  polish: 'slavic_w', portuguese: 'romance', russian: 'slavic_e', nilotic: 'nilotic', creole: 'creole', slovak: 'slavic_w',
  south_african: 'bantu', spanish: 'romance', sinhala: 'indic', sudanese: 'arabic', swiss: 'germanic', tajik: 'iranic',
  turkish: 'turkic', turkmen: 'turkic', ukrainian: 'slavic_e', american: 'anglo', uzbek: 'turkic', vietnamese: 'se_asian',
};

export const CULTURE_NAME: Record<string, string> = {
  afghan: 'пуштуны и дари', albanian: 'албанцы', maghrebi: 'магрибские арабы и берберы', polynesian: 'полинезийцы',
  bantu_c: 'банту (Центр. Африка)', bantu_e: 'банту (Вост. Африка)', bantu_s: 'банту (Юж. Африка)', caribbean: 'карибские креолы',
  hispanic: 'испаноамериканцы', armenian: 'армяне', anglo: 'англосаксы', german: 'немцы', azeri: 'азербайджанцы',
  gulf_arab: 'арабы Аравии', bengali: 'бенгальцы', belarusian: 'белорусы', belgian: 'бельгийцы', west_african: 'народы Гвинейского залива',
  tibetan: 'тибетцы', andean: 'андские народы', south_slav: 'южные славяне', brazilian: 'бразильцы', malay: 'малайцы',
  bulgarian: 'болгары', sahelian: 'народы Сахеля', lusophone_af: 'португалоязычные африканцы', khmer: 'кхмеры', chinese: 'китайцы',
  swahili: 'суахили', greek: 'греки', czech: 'чехи', scandinavian: 'скандинавы', somali: 'сомалийцы', egyptian: 'египтяне',
  mesoamerican: 'майя и метисы', habesha: 'хабеша', finnic: 'финны и эстонцы', melanesian: 'меланезийцы', french: 'французы',
  georgian: 'грузины', inuit: 'инуиты', micronesian: 'микронезийцы', haitian: 'гаитяне', hungarian: 'венгры', indian: 'индийцы',
  persian: 'персы', levant_arab: 'арабы Леванта', irish: 'ирландцы', hebrew: 'евреи', italian: 'итальянцы', japanese: 'японцы',
  kazakh: 'казахи', kyrgyz: 'киргизы', thai: 'тайцы и лао', baltic: 'балты', malagasy: 'малагасийцы', maltese: 'мальтийцы',
  mexican: 'мексиканцы', romanian: 'румыны', mongol: 'монголы', burmese: 'бирманцы', nepali: 'непальцы', dutch: 'нидерландцы',
  nigerian: 'народы Нигерии', korean: 'корейцы', pakistani: 'пакистанцы', filipino: 'филиппинцы', polish: 'поляки',
  portuguese: 'португальцы', russian: 'русские', nilotic: 'нилоты', creole: 'креолы', slovak: 'словаки', south_african: 'южноафриканцы',
  spanish: 'испанцы', sinhala: 'сингалы', sudanese: 'суданцы', swiss: 'швейцарцы', tajik: 'таджики', turkish: 'турки',
  turkmen: 'туркмены', ukrainian: 'украинцы', american: 'американцы', uzbek: 'узбеки', vietnamese: 'вьеты',
};
