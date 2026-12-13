/**
 * Геополитическая обстановка на 1 января 2026 г. (ОЦЕНКА по открытым данным, упрощена).
 * Руководители государств обозначаются только должностями: игра не изображает реальных ныне живущих лиц.
 */

export interface OrgDef {
  id: string;
  name: string;
  short: string;
  kind: 'alliance' | 'economic' | 'political';
  defense: boolean;
  members: string[];
  desc: string;
}

const AFRICA_AU = ['DZA', 'AGO', 'BEN', 'BWA', 'BFA', 'BDI', 'CMR', 'CPV', 'CAF', 'TCD', 'COM', 'COG', 'COD', 'CIV', 'DJI', 'EGY', 'GNQ', 'ERI', 'SWZ', 'ETH', 'GAB', 'GMB', 'GHA', 'GIN', 'GNB', 'KEN', 'LSO', 'LBR', 'LBY', 'MDG', 'MWI', 'MLI', 'MRT', 'MUS', 'MAR', 'MOZ', 'NAM', 'NER', 'NGA', 'RWA', 'STP', 'SEN', 'SYC', 'SLE', 'SOM', 'ZAF', 'SSD', 'SDN', 'TZA', 'TGO', 'TUN', 'UGA', 'ZMB', 'ZWE'];

export const ORGS_2026: OrgDef[] = [
  { id: 'nato', name: 'Организация Североатлантического договора', short: 'НАТО', kind: 'alliance', defense: true, desc: 'Военно-политический союз с обязательством коллективной обороны (ст. 5).',
    members: ['ALB', 'BEL', 'BGR', 'CAN', 'HRV', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'ISL', 'ITA', 'LVA', 'LTU', 'LUX', 'MNE', 'NLD', 'MKD', 'NOR', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE', 'TUR', 'GBR', 'USA'] },
  { id: 'eu', name: 'Европейский союз', short: 'ЕС', kind: 'economic', defense: false, desc: 'Единый рынок, общая торговая политика, взаимная помощь при нападении (ст. 42.7).',
    members: ['AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'] },
  { id: 'csto', name: 'Организация Договора о коллективной безопасности', short: 'ОДКБ', kind: 'alliance', defense: true, desc: 'Военный союз постсоветских государств во главе с Россией.',
    members: ['RUS', 'BLR', 'KAZ', 'KGZ', 'TJK'] },
  { id: 'sco', name: 'Шанхайская организация сотрудничества', short: 'ШОС', kind: 'political', defense: false, desc: 'Политическое и экономическое сотрудничество Евразии.',
    members: ['CHN', 'RUS', 'IND', 'PAK', 'IRN', 'KAZ', 'KGZ', 'TJK', 'UZB', 'BLR'] },
  { id: 'brics', name: 'БРИКС', short: 'БРИКС', kind: 'economic', defense: false, desc: 'Объединение крупных развивающихся экономик.',
    members: ['BRA', 'RUS', 'IND', 'CHN', 'ZAF', 'EGY', 'ETH', 'IRN', 'ARE', 'IDN'] },
  { id: 'asean', name: 'Ассоциация государств Юго-Восточной Азии', short: 'АСЕАН', kind: 'economic', defense: false, desc: 'Региональная интеграция Юго-Восточной Азии.',
    members: ['BRN', 'KHM', 'IDN', 'LAO', 'MYS', 'MMR', 'PHL', 'SGP', 'THA', 'VNM', 'TLS'] },
  { id: 'gcc', name: 'Совет сотрудничества арабских государств Персидского залива', short: 'ССАГПЗ', kind: 'economic', defense: true, desc: 'Монархии Залива: экономика и совместная оборона.',
    members: ['SAU', 'ARE', 'QAT', 'KWT', 'OMN', 'BHR'] },
  { id: 'arab', name: 'Лига арабских государств', short: 'ЛАГ', kind: 'political', defense: false, desc: 'Политическое объединение арабских стран.',
    members: ['DZA', 'BHR', 'COM', 'DJI', 'EGY', 'IRQ', 'JOR', 'KWT', 'LBN', 'LBY', 'MRT', 'MAR', 'OMN', 'PSE', 'QAT', 'SAU', 'SOM', 'SDN', 'SYR', 'TUN', 'ARE', 'YEM'] },
  { id: 'au', name: 'Африканский союз', short: 'АС', kind: 'political', defense: false, desc: 'Объединение государств Африки.', members: AFRICA_AU },
  { id: 'mercosur', name: 'Общий рынок Южной Америки', short: 'МЕРКОСУР', kind: 'economic', defense: false, desc: 'Таможенный союз Южной Америки.',
    members: ['ARG', 'BRA', 'PRY', 'URY', 'BOL'] },
  { id: 'eaeu', name: 'Евразийский экономический союз', short: 'ЕАЭС', kind: 'economic', defense: false, desc: 'Таможенный союз постсоветских государств.',
    members: ['RUS', 'BLR', 'KAZ', 'KGZ', 'ARM'] },
];

/** Двусторонние оборонительные союзы вне организаций. */
export const ALLIANCES_2026: [string, string][] = [
  ['USA', 'JPN'], ['USA', 'KOR'], ['USA', 'PHL'], ['USA', 'AUS'], ['RUS', 'PRK'], ['CHN', 'PRK'], ['SAU', 'PAK'], ['RUS', 'BLR'],
];

/** Устойчивое соперничество: сильно снижает мнение и задаёт цели ИИ. */
export const RIVALS_2026: [string, string, number][] = [
  ['USA', 'CHN', 35], ['USA', 'RUS', 45], ['USA', 'IRN', 70], ['USA', 'PRK', 70], ['RUS', 'UKR', 90], ['IND', 'PAK', 70], ['IND', 'CHN', 35],
  ['ISR', 'IRN', 90], ['SAU', 'IRN', 30], ['KOR', 'PRK', 60], ['CHN', 'TWN', 60], ['CHN', 'JPN', 30], ['ARM', 'AZE', 30], ['GRC', 'TUR', 15],
  ['VEN', 'GUY', 40], ['MAR', 'DZA', 40], ['ETH', 'ERI', 40], ['RUS', 'POL', 45], ['RUS', 'EST', 45], ['RUS', 'LVA', 45], ['RUS', 'LTU', 45],
  ['RUS', 'GBR', 40], ['SRB', 'XKX', 50], ['ISR', 'PSE', 60], ['CHN', 'PHL', 30], ['CHN', 'VNM', 15], ['EGY', 'ETH', 25], ['SDN', 'SSD', 15],
  ['PAK', 'AFG', 35], ['IRN', 'ARE', 10], ['USA', 'VEN', 50], ['USA', 'CUB', 40], ['ISR', 'LBN', 50], ['ISR', 'SYR', 30], ['RUS', 'FIN', 30],
];

/** Особо тёплые отношения. */
export const FRIENDS_2026: [string, string, number][] = [
  ['USA', 'ISR', 45], ['USA', 'GBR', 40], ['USA', 'CAN', 30], ['USA', 'JPN', 30], ['USA', 'KOR', 25], ['USA', 'AUS', 35], ['CHN', 'RUS', 35],
  ['CHN', 'PAK', 40], ['RUS', 'BLR', 50], ['RUS', 'IRN', 25], ['RUS', 'PRK', 35], ['RUS', 'IND', 20], ['FRA', 'DEU', 25], ['UKR', 'POL', 20],
  ['UKR', 'GBR', 30], ['UKR', 'DEU', 20], ['UKR', 'FRA', 20], ['UKR', 'LTU', 30], ['UKR', 'EST', 30], ['UKR', 'LVA', 30], ['UKR', 'DNK', 25],
  ['UKR', 'NLD', 20], ['UKR', 'SWE', 20], ['UKR', 'FIN', 20], ['UKR', 'CAN', 25], ['UKR', 'NOR', 20], ['UKR', 'USA', 10], ['SAU', 'ARE', 30],
  ['TUR', 'AZE', 50], ['IND', 'USA', 15], ['IND', 'JPN', 20], ['JPN', 'AUS', 20], ['ARM', 'IRN', 15], ['SRB', 'RUS', 20], ['CHN', 'KHM', 30],
  ['DEU', 'NLD', 20], ['NOR', 'SWE', 25], ['AUS', 'NZL', 40], ['CZE', 'SVK', 30], ['ARG', 'USA', 15], ['EGY', 'SAU', 25], ['QAT', 'TUR', 25],
  ['VEN', 'CUB', 35], ['VEN', 'RUS', 20], ['IRN', 'SYR', -20], ['MAR', 'FRA', 15], ['SGP', 'USA', 15], ['VNM', 'RUS', 15],
];

/** Санкции: [кто вводит, против кого]. «WEST» раскрывается в список. */
export const WEST = ['USA', 'GBR', 'CAN', 'AUS', 'NZL', 'JPN', 'NOR', 'CHE', 'ISL', 'AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'];
export const SANCTIONS_2026: [string | 'WEST', string][] = [
  ['WEST', 'RUS'], ['WEST', 'BLR'], ['WEST', 'IRN'], ['WEST', 'PRK'], ['USA', 'VEN'], ['USA', 'CUB'], ['WEST', 'MMR'], ['KOR', 'PRK'],
  ['UKR', 'RUS'], ['UKR', 'BLR'], ['TWN', 'PRK'], ['USA', 'NIC'], ['CHN', 'TWN'],
];

/** Дипломатические отношения разорваны. */
export const NO_EMBASSY_2026: [string, string][] = [
  ['UKR', 'RUS'], ['USA', 'IRN'], ['USA', 'PRK'], ['ISR', 'IRN'], ['KOR', 'PRK'], ['ARM', 'AZE'], ['MAR', 'DZA'], ['USA', 'VEN'],
  ['UKR', 'IRN'], ['ISR', 'SYR'], ['ISR', 'LBN'], ['SRB', 'XKX'], ['TWN', 'CHN'],
];

/**
 * Притязания на провинции (правило по гео-коду и координатам). Притязание — повод к войне в глазах ИИ
 * и источник постоянной напряжённости; само по себе ничего не меняет.
 */
export const CLAIMS_2026: { by: string; geo: string; test?: (lat: number, lon: number) => boolean }[] = [
  { by: 'CHN', geo: 'TWN' },
  { by: 'RUS', geo: 'UKR', test: (lat, lon) => (lon > 37 && lat < 50.2) || (lat < 47.6 && lon > 31.8) },
  { by: 'ARG', geo: 'FLK' },
  { by: 'VEN', geo: 'GUY', test: (_lat, lon) => lon < -58.4 },
  { by: 'SRB', geo: 'XKX' },
  { by: 'CHN', geo: 'IND', test: (lat, lon) => lat > 26.6 && lon > 91.6 },
  { by: 'UKR', geo: 'UKR' },
];

/** Провинции Украины под контролем России на 1 января 2026 г. (оценка по линии фронта). */
export const OCCUPIED_2026: { owner: string; controller: string; test: (lat: number, lon: number) => boolean }[] = [
  { owner: 'UKR', controller: 'RUS', test: (lat, lon) => (lat < 46.3 && lon > 32.4) || (lon > 37.4 && lat < 49.3) || (lat < 47.6 && lon > 35) },
];

/** Финансовая помощь Украине на 2026 г., млрд $ в год (оценка, включая кредиты ЕС, оформленные как субсидии). */
export const UKRAINE_AID_2026: [string, number][] = [
  ['DEU', 10], ['GBR', 5], ['FRA', 4], ['NLD', 3], ['NOR', 4], ['SWE', 2.5], ['DNK', 2.5], ['CAN', 2.5], ['JPN', 3], ['POL', 1.5],
  ['ITA', 2], ['BEL', 1.5], ['FIN', 1], ['ESP', 1], ['USA', 2],
];
