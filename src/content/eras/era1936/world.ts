/**
 * Международная обстановка на 1 января 1936 г. (docs/eras/1936/WORLD.md, §3–4): организации,
 * союзы и договоры, санкции Лиги Наций против Италии, соперничество, споры о границах,
 * зависимые государства. Договоры, подписанные позже 1 января 1936 г., здесь не появляются:
 * в кампании они возникают только из её состояния (§2 оригинала).
 */
import type { OrgDef } from '../types';

const LATAM = ['MEX', 'GTM', 'HND', 'SLV', 'NIC', 'CRI', 'PAN', 'CUB', 'HTI', 'DOM', 'COL', 'VEN', 'ECU', 'PER', 'BOL', 'PRY', 'BRA', 'URY', 'ARG', 'CHL'];

/** Члены Лиги Наций на 1 января 1936 г. (Германия и Япония уже вышли, США никогда не входили, Бразилия вышла в 1928 г.). */
export const LEAGUE = [
  'GBR', 'FRA', 'ITA', 'SOV', 'POL', 'ESP', 'PRT', 'BEL', 'NLD', 'LUX', 'CHE', 'AUT', 'CSK', 'HUN', 'ROU', 'YUG', 'BGR', 'GRC',
  'ALB', 'TUR', 'DNK', 'NOR', 'SWE', 'FIN', 'EST', 'LVA', 'LTU', 'IRL', 'CAN', 'AUS', 'NZL', 'ZAF', 'CHN', 'SIA', 'AFG', 'IRN',
  'IRQ', 'ETH', 'LBR', 'MEX', 'GTM', 'HND', 'SLV', 'NIC', 'PAN', 'CUB', 'HTI', 'DOM', 'COL', 'VEN', 'ECU', 'PER', 'BOL', 'PRY',
  'URY', 'ARG', 'CHL',
];

export const ORGS_1936: OrgDef[] = [
  { id: 'league', name: 'Лига Наций', short: 'Лига Наций', kind: 'political', defense: false, members: LEAGUE,
    desc: 'Международная организация для сохранения мира. Решения требуют согласия; санкции против агрессора вводятся каждым членом отдельно.' },
  { id: 'little_entente', name: 'Малая Антанта', short: 'Малая Антанта', kind: 'alliance', defense: true, members: ['CSK', 'ROU', 'YUG'],
    desc: 'Союз Чехословакии, Румынии и Югославии против пересмотра границ, прежде всего венгерского.' },
  { id: 'balkan_entente', name: 'Балканская Антанта', short: 'Балканская Антанта', kind: 'alliance', defense: true, members: ['GRC', 'TUR', 'ROU', 'YUG'],
    desc: 'Пакт 1934 г.: взаимная гарантия балканских границ.' },
  { id: 'baltic_entente', name: 'Балтийская Антанта', short: 'Балтийская Антанта', kind: 'political', defense: false, members: ['EST', 'LVA', 'LTU'],
    desc: 'Договор 1934 г. о согласии и сотрудничестве во внешней политике, без военных обязательств.' },
  { id: 'commonwealth', name: 'Британское Содружество наций', short: 'Содружество', kind: 'political', defense: false, members: ['GBR', 'CAN', 'AUS', 'NZL', 'ZAF', 'IRL'],
    desc: 'Великобритания и доминионы: общий монарх, имперские конференции; по Вестминстерскому статуту 1931 г. доминионы сами решают, вступать ли в войну.' },
  { id: 'sterling', name: 'Стерлинговый блок', short: 'Стерлинговый блок', kind: 'economic', defense: false,
    members: ['GBR', 'AUS', 'NZL', 'ZAF', 'IRL', 'SWE', 'NOR', 'DNK', 'FIN', 'PRT', 'EGY', 'IRQ', 'SIA', 'EST', 'LVA'],
    desc: 'Страны, привязавшие валюту к фунту стерлингов и держащие резервы в Лондоне.' },
  { id: 'gold_bloc', name: 'Золотой блок', short: 'Золотой блок', kind: 'economic', defense: false, members: ['FRA', 'NLD', 'CHE', 'POL'],
    desc: 'Страны, сохраняющие золотой паритет ценой дефляции.' },
  { id: 'rome_protocols', name: 'Римские протоколы', short: 'Римские протоколы', kind: 'economic', defense: false, members: ['ITA', 'AUT', 'HUN'],
    desc: 'Соглашения 1934 г. об экономическом и политическом сотрудничестве Италии, Австрии и Венгрии.' },
  { id: 'panamerican', name: 'Панамериканский союз', short: 'Панамериканский союз', kind: 'political', defense: false, members: ['USA', ...LATAM],
    desc: 'Объединение американских республик; США провозгласили политику «доброго соседа».' },
];

/** Союзы и договоры о взаимопомощи, действующие на 1 января 1936 г. */
export const ALLIANCES_1936: [string, string, string][] = [
  ['FRA', 'POL', 'Франко-польский союз (1921)'], ['FRA', 'CSK', 'Франко-чехословацкий договор (1924)'], ['SOV', 'CSK', 'Советско-чехословацкий договор о взаимопомощи (1935)'],
  ['FRA', 'BEL', 'Франко-бельгийское военное соглашение (1920)'], ['GBR', 'PRT', 'Англо-португальский союз'], ['ITA', 'ALB', 'Второй Тиранский договор (1927)'],
  ['JPN', 'MAN', 'Японо-маньчжурский протокол (1932)'], ['SOV', 'MNG', 'Соглашение о взаимопомощи (1934)'], ['GBR', 'IRQ', 'Англо-иракский договор (1930)'],
  ['POL', 'ROU', 'Польско-румынский союз (1921)'], ['SOV', 'TUV', 'Покровительство СССР'], ['JPN', 'EHB', 'Покровительство Японии'],
];
/** Подписан, но не ратифицирован на 1 января 1936 г. */
export const UNRATIFIED_1936: [string, string, string][] = [['FRA', 'SOV', 'Франко-советский договор о взаимопомощи (подписан в мае 1935 г.)']];
/** Пакты о ненападении и нейтралитете. */
export const NAP_1936: [string, string][] = [
  ['DEU', 'POL'], ['SOV', 'POL'], ['SOV', 'FIN'], ['SOV', 'EST'], ['SOV', 'LVA'], ['SOV', 'LTU'], ['SOV', 'FRA'], ['SOV', 'ITA'],
  ['SOV', 'TUR'], ['SOV', 'AFG'], ['SOV', 'IRN'], ['DEU', 'SOV'], ['GRC', 'TUR'],
];
/** Гарантии Локарно (1925): Великобритания и Италия гарантируют западные границы Германии. */
export const GUARANTEES_1936: [string, string][] = [['GBR', 'FRA'], ['GBR', 'BEL'], ['ITA', 'FRA'], ['ITA', 'BEL']];
/** Перемирия. */
export const CEASEFIRES_1936: [string, string, string][] = [['BOL', 'PRY', 'Чакская война: перемирие с июня 1935 г., идёт мирная конференция']];

/** Санкции Лиги Наций против Италии (октябрь — ноябрь 1935 г.); Австрия, Венгрия и Албания их не ввели. */
export const SANCTIONS_1936: [string, string][] = LEAGUE.filter((m) => !['ITA', 'AUT', 'HUN', 'ALB'].includes(m)).map((m) => [m, 'ITA'] as [string, string]);

/** Соперничество: [a, b, сила]. */
export const RIVALS_1936: [string, string, number][] = [
  ['DEU', 'FRA', 40], ['DEU', 'SOV', 50], ['DEU', 'POL', 20], ['DEU', 'CSK', 35], ['DEU', 'LTU', 25], ['DEU', 'AUT', 20], ['DEU', 'GBR', 10],
  ['SOV', 'JPN', 40], ['SOV', 'POL', 30], ['SOV', 'ROU', 30], ['SOV', 'FIN', 15], ['SOV', 'MAN', 30],
  ['JPN', 'CHN', 50], ['JPN', 'USA', 25], ['JPN', 'GBR', 15],
  ['ITA', 'ETH', 60], ['ITA', 'GBR', 20], ['ITA', 'YUG', 25], ['ITA', 'FRA', 10],
  ['HUN', 'ROU', 35], ['HUN', 'CSK', 35], ['HUN', 'YUG', 25], ['BGR', 'ROU', 20], ['BGR', 'YUG', 20], ['BGR', 'GRC', 20],
  ['POL', 'LTU', 40], ['POL', 'CSK', 20], ['CHN', 'MAN', 50], ['CHN', 'EHB', 40], ['MAN', 'MNG', 25], ['CHN', 'TIB', 20],
  ['BOL', 'PRY', 50], ['PER', 'ECU', 25], ['IRN', 'IRQ', 10], ['SIA', 'FRA', 10], ['SAU', 'YEM', 10],
];
/** Традиционная близость: [a, b, сила]. */
export const FRIENDS_1936: [string, string, number][] = [
  ['GBR', 'USA', 25], ['GBR', 'FRA', 20], ['GBR', 'PRT', 25], ['GBR', 'CAN', 40], ['GBR', 'AUS', 40], ['GBR', 'NZL', 40], ['GBR', 'ZAF', 25],
  ['FRA', 'POL', 20], ['FRA', 'CSK', 30], ['FRA', 'BEL', 25], ['FRA', 'YUG', 15], ['FRA', 'ROU', 15],
  ['SOV', 'MNG', 40], ['SOV', 'TUV', 40], ['SOV', 'XJG', 30], ['JPN', 'MAN', 40], ['JPN', 'EHB', 30],
  ['ITA', 'AUT', 25], ['ITA', 'HUN', 25], ['ITA', 'ALB', 25], ['CSK', 'ROU', 25], ['CSK', 'YUG', 25], ['ROU', 'YUG', 25],
  ['GRC', 'TUR', 15], ['EST', 'LVA', 15], ['LVA', 'LTU', 15], ['EST', 'FIN', 20], ['SWE', 'NOR', 20], ['SWE', 'DNK', 20],
  ['NOR', 'DNK', 20], ['SWE', 'FIN', 20], ['DNK', 'ISL', 30], ['GXI', 'GDG', 25], ['USA', 'CAN', 25], ['AUS', 'NZL', 30],
];

/** Зависимые государства: [государство, покровитель, вид, лояльность на старте]. */
export const OVERLORDS_1936: [string, string, 'dominion' | 'nominal' | 'puppet', number][] = [
  ['CAN', 'GBR', 'dominion', 75], ['AUS', 'GBR', 'dominion', 80], ['NZL', 'GBR', 'dominion', 85], ['ZAF', 'GBR', 'dominion', 60], ['IRL', 'GBR', 'dominion', 25],
  ['SHX', 'CHN', 'nominal', 50], ['GXI', 'CHN', 'nominal', 30], ['GDG', 'CHN', 'nominal', 35], ['YUN', 'CHN', 'nominal', 50], ['SCH', 'CHN', 'nominal', 55],
  ['NEA', 'CHN', 'nominal', 60], ['MAC', 'CHN', 'nominal', 50], ['HBC', 'CHN', 'nominal', 40], ['XJG', 'CHN', 'nominal', 20],
  ['MAN', 'JPN', 'puppet', 80], ['EHB', 'JPN', 'puppet', 85], ['MNG', 'SOV', 'puppet', 80], ['TUV', 'SOV', 'puppet', 85],
];

/** Непризнанные или почти непризнанные государства и группировки, формально подчинённые Нанкину. */
export const UNRECOGNIZED_1936 = ['MAN', 'EHB', 'MNG', 'TUV', 'TIB', 'SHX', 'GXI', 'GDG', 'YUN', 'SCH', 'NEA', 'MAC', 'HBC', 'XJG'];

/** Территориальные притязания: кто, на чьи провинции (по владельцу и координатам). */
export interface Claim1936 { by: string; on: string; test?: (lat: number, lon: number) => boolean; note: string }
export const CLAIMS_1936: Claim1936[] = [
  { by: 'DEU', on: 'LTU', test: (lat, lon) => lon < 21.8 && lat < 55.6, note: 'Мемельский (Клайпедский) край' },
  { by: 'DEU', on: 'DNZ', note: 'Данциг' },
  { by: 'DEU', on: 'POL', test: (lat, lon) => lat > 52.9 && lat < 53.5 && lon > 17.5 && lon < 18.5, note: '«Польский коридор»' },
  { by: 'HUN', on: 'CSK', test: (lat, lon) => (lat < 48.4 && lon > 17.5 && lon < 22.5) || (lat < 48.5 && lon >= 22.0 && lon < 23.7), note: 'Южная Словакия и Подкарпатская Русь' },
  { by: 'HUN', on: 'ROU', test: (lat, lon) => lat > 45.8 && lon < 25.0, note: 'Трансильвания' },
  { by: 'HUN', on: 'YUG', test: (lat, lon) => lat > 45.0 && lon > 18.8 && lon < 21.5, note: 'Воеводина' },
  { by: 'BGR', on: 'ROU', test: (lat, lon) => lat < 44.2 && lon > 26.8, note: 'Южная Добруджа' },
  { by: 'BGR', on: 'YUG', test: (lat, lon) => lat < 42.4 && lon > 20.4, note: 'Вардарская Македония' },
  { by: 'SOV', on: 'ROU', test: (lat, lon) => lon > 26.4 && lat > 45.4 && lat < 48.6, note: 'Бессарабия' },
  { by: 'LTU', on: 'POL', test: (lat, lon) => lat > 54.0 && lon > 24.5 && lon < 27.5, note: 'Виленский край' },
  { by: 'CHN', on: 'MAN', note: 'Северо-Восточные провинции (Маньчжурия)' },
  { by: 'CHN', on: 'EHB', note: 'Восточный Хэбэй' },
];
