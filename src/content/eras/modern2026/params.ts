/**
 * Параметры стартового сценария «Мир 2026». Все величины — ОЦЕНКИ на 1 января 2026 г.
 * (сводные данные МВФ, ООН, SIPRI, IISS, округлены). В игре помечаются как «оценка».
 * Расчётная единица — миллиард долларов США в текущих ценах.
 */

export const START_YEAR = 2026;
export const UNIT = 'млрд $';
export const UNIT_SHORT = '$';

import type { WorldParams, Demography } from '../types';

export const WORLD: WorldParams = {
  /** базовая ставка по займам для надёжного заёмщика, в год */
  baseRate: 0.04,
  /** целевая инфляция, к которой стремятся экономики без шоков */
  inflationTarget: 0.025,
  /** стоимость содержания солдата в год = k × ВВП на душу страны */
  soldierCostK: 2.2,
  /** минимальная стоимость солдата в год, млрд $ (снаряжение, топливо, боеприпасы) */
  soldierCostMin: 0.000012,
  /** снаряжение нового солдата, млрд $ */
  equipCost: 0.00004,
  trainingDays: 180,
  /** темп марша по хорошим дорогам, км/сутки (с учётом логистики) */
  marchKmDay: 45,
  /** летальность: потери в сутки на единицу боевой мощи противника */
  lethality: 0.012,
  /** доля трудоспособных, годных к призыву, при добровольной армии */
  draftable: 0.04,
  money: { rate: 1, unit: '$', note: 'доллары США в текущих ценах' },
  oilPrice: 70,
  crisisLender: 'МВФ',
  eventsOff: [],
  colonyGrowth: {},
};

export const TAX_NAMES = { direct: 'Прямые налоги и соцвзносы (эффективная ставка)', indirect: 'НДС и акцизы (эффективная ставка)', tariff: 'Импортные пошлины (средняя ставка)' };

/** Доходы бюджета (сектор госуправления), доля ВВП — уточнения к расчёту по уровню дохода. */
export const REVENUE_SHARE: Record<string, number> = {
  FRA: 0.51, DNK: 0.47, NOR: 0.55, SWE: 0.47, FIN: 0.5, BEL: 0.5, AUT: 0.5, ITA: 0.47, DEU: 0.46, NLD: 0.43, GBR: 0.4,
  USA: 0.31, JPN: 0.37, CAN: 0.41, AUS: 0.36, NZL: 0.39, KOR: 0.24, ESP: 0.42, PRT: 0.44, GRC: 0.49, POL: 0.4, CZE: 0.41,
  HUN: 0.44, CHE: 0.34, IRL: 0.23, ISR: 0.37, RUS: 0.35, CHN: 0.26, IND: 0.2, BRA: 0.39, SAU: 0.31, ARE: 0.3, QAT: 0.35,
  KWT: 0.45, UKR: 0.42, TUR: 0.31, MEX: 0.24, IDN: 0.15, NGA: 0.09, EGY: 0.19, PAK: 0.12, IRN: 0.14, ZAF: 0.29, ARG: 0.35,
  KAZ: 0.19, BLR: 0.37, VEN: 0.1, PRK: 0.2, TWN: 0.17, SGP: 0.2, BGD: 0.09, ETH: 0.1,
};
/** Дефицит бюджета, доля ВВП (положительное — дефицит). */
export const DEFICIT: Record<string, number> = {
  USA: 0.062, CHN: 0.07, JPN: 0.03, FRA: 0.054, GBR: 0.045, ITA: 0.03, DEU: 0.025, RUS: 0.026, UKR: 0.2, IND: 0.075,
  BRA: 0.08, SAU: 0.04, NOR: -0.1, KOR: 0.02, CAN: 0.02, ISR: 0.05, POL: 0.065, TUR: 0.03, EGY: 0.07, PAK: 0.06,
  ARG: 0.0, QAT: -0.02, KWT: 0.02, ARE: -0.04, CHE: 0.0, SGP: -0.02, IRN: 0.04, BLR: 0.02, TWN: 0.0,
};
/** Госдолг, доля ВВП. */
export const DEBT: Record<string, number> = {
  JPN: 2.3, GRC: 1.45, ITA: 1.37, USA: 1.24, FRA: 1.16, CAN: 1.1, GBR: 1.03, ESP: 1.0, BEL: 1.06, PRT: 0.92, CHN: 0.96,
  IND: 0.81, BRA: 0.92, ARG: 0.8, DEU: 0.64, RUS: 0.22, UKR: 1.0, TUR: 0.25, SAU: 0.3, KOR: 0.53, AUS: 0.5, MEX: 0.6,
  IDN: 0.4, ZAF: 0.78, EGY: 0.9, PAK: 0.72, NGA: 0.5, KAZ: 0.25, NOR: 0.43, CHE: 0.38, SWE: 0.33, NLD: 0.43, POL: 0.6,
  ISR: 0.7, IRN: 0.35, VEN: 1.5, LBN: 1.6, SDN: 1.9, LKA: 1.0, SGP: 1.7, AUT: 0.8, FIN: 0.83, DNK: 0.3, IRL: 0.38,
  HUN: 0.73, CZE: 0.44, ROU: 0.58, TWN: 0.27, KWT: 0.03, QAT: 0.4, ARE: 0.3, BLR: 0.4, PRK: 0.3, NZL: 0.55,
};
/** Военные расходы, доля ВВП. */
export const MILSPEND: Record<string, number> = {
  USA: 0.033, RUS: 0.07, UKR: 0.3, CHN: 0.017, IND: 0.023, SAU: 0.07, ISR: 0.07, GBR: 0.024, FRA: 0.021, DEU: 0.024,
  POL: 0.045, JPN: 0.016, KOR: 0.026, TUR: 0.019, IRN: 0.025, PAK: 0.027, EGY: 0.012, DZA: 0.08, BLR: 0.02, AZE: 0.05,
  ARM: 0.05, GRC: 0.03, EST: 0.035, LVA: 0.035, LTU: 0.035, FIN: 0.024, SWE: 0.023, NOR: 0.022, NLD: 0.021, ITA: 0.016,
  ESP: 0.014, CAN: 0.015, AUS: 0.02, TWN: 0.03, PRK: 0.2, MMR: 0.04, IRQ: 0.03, OMN: 0.06, KWT: 0.045, QAT: 0.04,
  ARE: 0.05, JOR: 0.045, MAR: 0.04, COL: 0.03, SGP: 0.03, BRA: 0.011, MEX: 0.007, ROU: 0.023, DNK: 0.024, CZE: 0.02,
};
/** Инфляция на старте, в год. */
export const INFLATION: Record<string, number> = {
  ARG: 0.25, TUR: 0.3, IRN: 0.4, VEN: 1.5, RUS: 0.07, UKR: 0.1, EGY: 0.15, NGA: 0.2, PAK: 0.07, SDN: 0.6, ZWE: 0.5,
  LBN: 0.15, ETH: 0.15, MMR: 0.25, GHA: 0.12, JPN: 0.02, USA: 0.028, CHN: 0.005, BLR: 0.06, KAZ: 0.1, UZB: 0.08,
  SYR: 0.4, YEM: 0.3, SSD: 0.5, HTI: 0.25, MWI: 0.25, AGO: 0.2, BRA: 0.045, IND: 0.04, IDN: 0.025, ZMB: 0.12,
};
/** Потенциальный рост реального выпуска, в год — уточнения к расчёту по уровню дохода. */
export const GROWTH: Record<string, number> = {
  CHN: 0.045, IND: 0.065, RUS: 0.01, UKR: 0.02, DEU: 0.008, JPN: 0.006, ITA: 0.006, FRA: 0.009, GBR: 0.012, USA: 0.019,
  ARG: 0.03, VEN: 0.01, IRN: 0.01, BRA: 0.02, MEX: 0.015, ZAF: 0.012, SAU: 0.035, IDN: 0.05, VNM: 0.06, BGD: 0.055,
  PHL: 0.056, ETH: 0.065, NGA: 0.03, EGY: 0.045, TUR: 0.03, POL: 0.03, KOR: 0.018, TWN: 0.03, PRK: 0.01, SDN: -0.02,
  MMR: 0.0, SYR: 0.01, YEM: 0.0, AFG: 0.01, LBN: 0.01, HTI: -0.01,
};

/** Ключевые государства-эмитенты резервных валют: дешевле занимают, медленнее теряют доверие рынков. */
export const RESERVE_CURRENCY: Record<string, number> = { USA: 1, DEU: 0.5, FRA: 0.5, JPN: 0.6, GBR: 0.5, CHE: 0.6, CHN: 0.3, ITA: 0.3, NLD: 0.5, ESP: 0.3 };

/** Государства, обладающие ядерным оружием (оценка). */
export const NUCLEAR: string[] = ['USA', 'RUS', 'CHN', 'FRA', 'GBR', 'IND', 'PAK', 'ISR', 'PRK'];

/** Титулы руководителей по форме правления (имена реальных ныне живущих лиц не используются). */
export const RULER_TITLE: Record<string, string> = {
  absmon: 'Монарх', constmon: 'Премьер-министр', feudal: 'Правитель', imperial: 'Император', pres: 'Президент',
  parl: 'Премьер-министр', onepart: 'Генеральный секретарь', junta: 'Председатель военного совета',
  theocracy: 'Верховный руководитель', oligarchic: 'Глава правительства', tribal: 'Вождь', provisional: 'Глава переходной администрации',
};

/** Демография 2026 по макрорегионам: рождаемость, доли когорт 0–14 и 65+, смертность 0–14. */
export const MODERN_DEMOGRAPHY: Record<string, Demography> = {
  weur: { birth: 0.0095, c0: 0.15, c2: 0.21, d0: 0.0006, urban: 0.8, literacy: 0.99 },
  neur: { birth: 0.0105, c0: 0.16, c2: 0.21, d0: 0.0005, urban: 0.85, literacy: 0.99 },
  seur: { birth: 0.0075, c0: 0.13, c2: 0.24, d0: 0.0005, urban: 0.72, literacy: 0.98 },
  ceur: { birth: 0.0088, c0: 0.15, c2: 0.2, d0: 0.0008, urban: 0.62, literacy: 0.99 },
  eeur: { birth: 0.0085, c0: 0.17, c2: 0.17, d0: 0.0012, urban: 0.73, literacy: 0.99 },
  sib: { birth: 0.0095, c0: 0.18, c2: 0.15, d0: 0.0015, urban: 0.73, literacy: 0.99 },
  cauc: { birth: 0.012, c0: 0.21, c2: 0.13, d0: 0.0025, urban: 0.6, literacy: 0.99 },
  anat: { birth: 0.0125, c0: 0.22, c2: 0.1, d0: 0.002, urban: 0.77, literacy: 0.97 },
  levant: { birth: 0.025, c0: 0.34, c2: 0.04, d0: 0.004, urban: 0.72, literacy: 0.88 },
  iran: { birth: 0.013, c0: 0.23, c2: 0.08, d0: 0.0025, urban: 0.77, literacy: 0.89 },
  arab: { birth: 0.019, c0: 0.27, c2: 0.04, d0: 0.003, urban: 0.82, literacy: 0.9 },
  egypt: { birth: 0.021, c0: 0.32, c2: 0.05, d0: 0.004, urban: 0.43, literacy: 0.74 },
  maghreb: { birth: 0.018, c0: 0.28, c2: 0.07, d0: 0.003, urban: 0.66, literacy: 0.78 },
  casia: { birth: 0.022, c0: 0.31, c2: 0.06, d0: 0.004, urban: 0.5, literacy: 0.95 },
  sasia: { birth: 0.017, c0: 0.26, c2: 0.07, d0: 0.006, urban: 0.37, literacy: 0.76 },
  china: { birth: 0.0065, c0: 0.16, c2: 0.15, d0: 0.0008, urban: 0.67, literacy: 0.97 },
  mongolia: { birth: 0.019, c0: 0.31, c2: 0.05, d0: 0.003, urban: 0.69, literacy: 0.98 },
  korea: { birth: 0.0055, c0: 0.11, c2: 0.2, d0: 0.0004, urban: 0.81, literacy: 0.99 },
  japan: { birth: 0.0062, c0: 0.113, c2: 0.29, d0: 0.0003, urban: 0.92, literacy: 0.99 },
  seasia: { birth: 0.015, c0: 0.23, c2: 0.08, d0: 0.003, urban: 0.52, literacy: 0.94 },
  wafr: { birth: 0.035, c0: 0.42, c2: 0.03, d0: 0.012, urban: 0.5, literacy: 0.6 },
  eafr: { birth: 0.032, c0: 0.4, c2: 0.03, d0: 0.009, urban: 0.3, literacy: 0.68 },
  cafr: { birth: 0.038, c0: 0.45, c2: 0.03, d0: 0.013, urban: 0.48, literacy: 0.7 },
  safr: { birth: 0.027, c0: 0.37, c2: 0.04, d0: 0.007, urban: 0.5, literacy: 0.8 },
  nam: { birth: 0.0108, c0: 0.18, c2: 0.18, d0: 0.0009, urban: 0.83, literacy: 0.99 },
  mesoam: { birth: 0.015, c0: 0.25, c2: 0.09, d0: 0.0018, urban: 0.75, literacy: 0.95 },
  carib: { birth: 0.015, c0: 0.23, c2: 0.11, d0: 0.003, urban: 0.72, literacy: 0.9 },
  andes: { birth: 0.016, c0: 0.25, c2: 0.09, d0: 0.0018, urban: 0.78, literacy: 0.95 },
  soam: { birth: 0.0125, c0: 0.2, c2: 0.11, d0: 0.0015, urban: 0.87, literacy: 0.95 },
  oce: { birth: 0.0125, c0: 0.19, c2: 0.17, d0: 0.0007, urban: 0.82, literacy: 0.97 },
};

/** Неналоговые доходы (ренты от нефти и газа, дивиденды госкомпаний), доля ВВП при цене нефти 1.0. oil — доля, зависящая от нефти. */
export const OTHER_REVENUE: Record<string, { share: number; oil: number }> = {
  SAU: { share: 0.2, oil: 0.9 }, NOR: { share: 0.12, oil: 0.8 }, RUS: { share: 0.07, oil: 0.9 }, KWT: { share: 0.38, oil: 0.95 },
  QAT: { share: 0.25, oil: 0.9 }, IRN: { share: 0.06, oil: 0.9 }, IRQ: { share: 0.3, oil: 0.95 }, AGO: { share: 0.1, oil: 0.9 },
  NGA: { share: 0.04, oil: 0.9 }, DZA: { share: 0.12, oil: 0.9 }, LBY: { share: 0.4, oil: 0.95 }, VEN: { share: 0.05, oil: 0.9 },
  KAZ: { share: 0.05, oil: 0.8 }, AZE: { share: 0.12, oil: 0.9 }, OMN: { share: 0.2, oil: 0.9 }, BRN: { share: 0.2, oil: 0.9 },
  ARE: { share: 0.15, oil: 0.8 }, BHR: { share: 0.12, oil: 0.9 }, TKM: { share: 0.1, oil: 0.9 }, GAB: { share: 0.08, oil: 0.8 },
  COG: { share: 0.12, oil: 0.9 }, GNQ: { share: 0.15, oil: 0.9 }, TTO: { share: 0.06, oil: 0.9 }, CHN: { share: 0.03, oil: 0 },
  GUY: { share: 0.15, oil: 0.9 }, MNG: { share: 0.05, oil: 0 }, CHL: { share: 0.02, oil: 0 }, BWA: { share: 0.08, oil: 0 },
  EGY: { share: 0.03, oil: 0 }, PAN: { share: 0.03, oil: 0 },
};
/** Крупные импортёры нефти: дорогая нефть бьёт по росту. Доля чистого импорта энергии в ВВП. */
export const OIL_IMPORT: Record<string, number> = {
  JPN: 0.03, KOR: 0.04, IND: 0.03, CHN: 0.02, DEU: 0.02, FRA: 0.02, ITA: 0.02, ESP: 0.02, TUR: 0.04, PAK: 0.04, UKR: 0.04,
  TWN: 0.04, THA: 0.04, PHL: 0.03, EGY: 0.02, POL: 0.02, BGD: 0.02,
};
/** Открытость (импорт / ВВП). */
export const OPENNESS: Record<string, number> = {
  USA: 0.14, CHN: 0.17, JPN: 0.21, IND: 0.22, BRA: 0.17, RUS: 0.2, DEU: 0.42, NLD: 0.7, SGP: 1.4, BEL: 0.8, IRL: 0.9,
  GBR: 0.32, FRA: 0.34, ITA: 0.32, KOR: 0.4, MEX: 0.4, CAN: 0.33, AUS: 0.22, IDN: 0.21, ARG: 0.14, TUR: 0.33, SAU: 0.25,
  ARE: 0.75, VNM: 0.9, MYS: 0.65, THA: 0.55, TWN: 0.55, HKG: 1.6, LUX: 1.5, CHE: 0.5, KAZ: 0.28, UKR: 0.45, PRK: 0.08,
};
/** Поправка к рыночной ставке: финансовая репрессия, высокие сбережения, особенности рынка. */
export const RATE_ADJ: Record<string, number> = {
  JPN: -0.035, CHE: -0.022, CHN: -0.02, DEU: -0.006, NLD: -0.004, SWE: -0.004, DNK: -0.006, TWN: -0.015, SGP: -0.01,
  KOR: -0.008, SAU: -0.005, NOR: -0.005, ISR: 0.005,
};
/** Валютные резервы, млрд $ (оценка). Для России часть заморожена (флаг frozenReserves). */
export const RESERVES: Record<string, number> = {
  CHN: 3300, JPN: 1250, CHE: 900, IND: 690, RUS: 600, TWN: 580, SAU: 450, KOR: 410, BRA: 350, SGP: 380, DEU: 300, USA: 240,
  HKG: 420, MEX: 240, THA: 240, GBR: 190, FRA: 250, ITA: 240, IDN: 150, ISR: 220, CZE: 160, POL: 230, TUR: 160, ARE: 230,
  CAN: 120, MYS: 120, NOR: 85, PHL: 105, VNM: 85, KAZ: 45, QAT: 70, KWT: 50, DZA: 65, EGY: 47, IRN: 30, ARG: 40, UKR: 45, PAK: 15,
};
export const UNEMPLOYMENT: Record<string, number> = {
  ZAF: 0.32, ESP: 0.105, GRC: 0.09, TUR: 0.085, IRN: 0.08, JPN: 0.025, USA: 0.043, DEU: 0.036, RUS: 0.023, CHN: 0.051, IND: 0.05,
  FRA: 0.075, ITA: 0.06, GBR: 0.047, BRA: 0.06, ARG: 0.075, SWE: 0.085, FIN: 0.09, POL: 0.03, KOR: 0.028, CZE: 0.028, UKR: 0.11,
  EGY: 0.065, NGA: 0.05, PAK: 0.07, SAU: 0.07, MEX: 0.027, COL: 0.09, CHL: 0.085, PER: 0.06, IRQ: 0.15, JOR: 0.21, TUN: 0.16,
  MAR: 0.13, DZA: 0.11, LBY: 0.19, SYR: 0.25, YEM: 0.2, AFG: 0.13, BWA: 0.25, NAM: 0.2, LSO: 0.17, SWZ: 0.22, ARM: 0.12, GEO: 0.13,
};

/** Законодательные органы: название и число мест (нижняя или единственная палата). */
export const LEGISLATURES: Record<string, [string, number]> = {
  USA: ['Конгресс (Палата представителей)', 435], RUS: ['Государственная дума', 450], CHN: ['Всекитайское собрание народных представителей', 2977],
  UKR: ['Верховная рада', 450], GBR: ['Палата общин', 650], DEU: ['Бундестаг', 630], FRA: ['Национальное собрание', 577], JPN: ['Палата представителей', 465],
  IND: ['Лок сабха', 543], BRA: ['Палата депутатов', 513], ITA: ['Палата депутатов', 400], ESP: ['Конгресс депутатов', 350], CAN: ['Палата общин', 343],
  AUS: ['Палата представителей', 150], TUR: ['Великое национальное собрание', 600], POL: ['Сейм', 460], KOR: ['Национальное собрание', 300],
  MEX: ['Палата депутатов', 500], IDN: ['Совет народных представителей', 580], ISR: ['Кнессет', 120], IRN: ['Исламский консультативный совет', 290],
  EGY: ['Палата представителей', 596], PAK: ['Национальная ассамблея', 336], NLD: ['Вторая палата', 150], SWE: ['Риксдаг', 349], NOR: ['Стортинг', 169],
  FIN: ['Эдускунта', 200], BLR: ['Палата представителей', 110], KAZ: ['Мажилис', 98], ARG: ['Палата депутатов', 257], TWN: ['Законодательный юань', 113],
  PRK: ['Верховное народное собрание', 687], VNM: ['Национальное собрание', 500], HUN: ['Государственное собрание', 199], GRC: ['Парламент', 300],
  ZAF: ['Национальное собрание', 400], NGA: ['Палата представителей', 360], CHE: ['Национальный совет', 200], AUT: ['Национальный совет', 183],
  BEL: ['Палата представителей', 150], DNK: ['Фолькетинг', 179], PRT: ['Ассамблея Республики', 230], CZE: ['Палата депутатов', 200],
  ROU: ['Палата депутатов', 331], IRL: ['Дойл Эрен', 174], NZL: ['Палата представителей', 123], CUB: ['Национальная ассамблея народной власти', 470],
};

/** Выборы 2026 г. (даты по открытым календарям, оценка). [год, месяц, день] */
export const ELECTIONS_2026: Record<string, [number, number, number]> = {
  USA: [2026, 11, 3], RUS: [2026, 9, 20], BRA: [2026, 10, 4], ISR: [2026, 10, 27], HUN: [2026, 4, 12], SWE: [2026, 9, 13],
  COL: [2026, 5, 31], PER: [2026, 4, 12], CZE: [2029, 10, 1], DEU: [2029, 3, 1], FRA: [2027, 4, 11], GBR: [2029, 8, 1],
  JPN: [2028, 7, 1], IND: [2029, 5, 1], UKR: [2027, 3, 1], POL: [2027, 10, 1], ITA: [2027, 9, 1], ESP: [2027, 7, 1],
  CAN: [2029, 10, 15], AUS: [2028, 5, 1], KOR: [2028, 4, 10], TWN: [2028, 1, 13], TUR: [2028, 5, 14], MEX: [2027, 6, 6],
  ARG: [2027, 10, 24], ZAF: [2029, 5, 1], NGA: [2027, 2, 20], IDN: [2029, 2, 14], PHL: [2028, 5, 8], NOR: [2029, 9, 10],
  DNK: [2026, 10, 31], LVA: [2026, 10, 3], BGR: [2026, 11, 1], BIH: [2026, 10, 4], ETH: [2026, 6, 1], ZMB: [2026, 8, 13],
  HTI: [2026, 2, 7], PRT: [2026, 1, 18], CRI: [2026, 2, 1], CHL: [2029, 11, 1], NLD: [2029, 10, 1], SVN: [2026, 4, 1],
};

/** Фиксированные цвета крупных держав на политической карте (остальные — по алгоритму раскраски). */
export const COLORS: Record<string, string> = {
  USA: '#4f74a8', RUS: '#5f8a5a', CHN: '#b9574a', IND: '#cf9a4b', GBR: '#a9506a', FRA: '#5a6fb8', DEU: '#7c7f86', JPN: '#d59a8f',
  BRA: '#64a05f', UKR: '#d2bc56', TUR: '#a6503e', IRN: '#3f8a76', SAU: '#7aa05a', EGY: '#d2b06c', CAN: '#b46a6a', AUS: '#c48d57',
  KAZ: '#6aa6b5', MEX: '#6b9a6f', IDN: '#b96b8e', ARG: '#86b2d2', POL: '#c06a73', ITA: '#5f9f7f', ESP: '#c8a24f', PAK: '#4f8a55',
  KOR: '#6f8fc0', PRK: '#8a5a5a', ISR: '#6f98c8', NGA: '#5d8f58', ZAF: '#c07a3f', DZA: '#a69253', MNG: '#c2a073', SWE: '#6c90b0',
  NOR: '#b0685a', FIN: '#e0e0e0', BLR: '#8fa56b', TWN: '#5d9e9a', VNM: '#c9a24a', THA: '#8a6fae', MMR: '#9bb36a', AFG: '#9a8a6a',
};
