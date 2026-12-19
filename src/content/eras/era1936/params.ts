/**
 * Параметры эпохи 1936 г. Все величины — ОЦЕНКИ на начало 1936 г. по сводкам Лиги Наций
 * (World Economic Survey, Statistical Year-Book), базе Мэддисона и национальной статистике,
 * округлены. В игре помечаются как «оценка».
 *
 * Деньги: ядро считает в реальных долларах по ценам 2020-х годов; игрок видит доллары 1936 г.
 * Курс показа (≈ 1/21,5) подобран так, чтобы ВВП США 1936 г. равнялся ≈ 85 млрд долларов того года.
 * Суммы в таблицах ниже, заданные в долларах 1936 г., переводятся функцией `real()`.
 */
import type { WorldParams, Demography } from '../types';

export const START_YEAR = 1936;
export const UNIT = 'млрд $ 1936 г.';
export const UNIT_SHORT = '$';

/** Доллар 1936 г. в расчётной единице ядра. */
export const MONEY_RATE = 1 / 21.5;
/** Сумма в долларах 1936 г. → расчётная единица ядра. */
export const real = (v1936: number) => v1936 / MONEY_RATE;

export const WORLD: WorldParams = {
  baseRate: 0.035,
  inflationTarget: 0.01,
  // Армии 1930-х — призывные: солдат дешевле относительно выпуска на душу, снаряжение проще
  soldierCostK: 1.3,
  soldierCostMin: 0.000004,
  equipCost: 0.000012,
  trainingDays: 180,
  // Пехота и гужевой транспорт: марш медленнее, чем у моторизованных армий
  marchKmDay: 25,
  lethality: 0.012,
  draftable: 0.06,
  money: { rate: MONEY_RATE, unit: '$', note: '1936 г.' },
  oilPrice: 1.1,
  crisisLender: 'Лига Наций (заём под международной гарантией)',
  // Анахронизмы: кибератак в 1936 г. нет. Остальные общие события заменены сюжетами эпохи
  // (stories/events.ts и цепочки): та же причина в состоянии, но подача документами и развилки 1930-х
  eventsOff: ['cyber', 'strike', 'protests', 'scandal', 'drought', 'epidemic', 'earthquake', 'refugees', 'incident', 'terror', 'harvest', 'coup_plot'],
  // Государства 1930-х тратят меньше: в бедных странах бюджет — 4–8% ВВП
  fiscalFloor: 0.03,
  // Социальное государство только складывается: больше управления и строительства, меньше медицины
  budgetShares: {
    rich: { social: 0.3, health: 0.06, education: 0.16, admin: 0.18, infra: 0.18, research: 0.02, court: 0.1 },
    poor: { social: 0.08, health: 0.05, education: 0.12, admin: 0.35, infra: 0.25, research: 0.005, court: 0.145 },
  },
  colonyGrowth: {
    sasia: 0.012, seasia: 0.015, korea: 0.016, china: 0.01, japan: 0.01, maghreb: 0.014, egypt: 0.012, levant: 0.018, arab: 0.01,
    wafr: 0.011, eafr: 0.012, cafr: 0.009, safr: 0.013, carib: 0.015, soam: 0.012, mesoam: 0.015, nam: 0.01, oce: 0.01,
  },
};

export const TAX_NAMES = {
  direct: 'Прямые налоги: подоходный, на прибыль, поземельный (эффективная ставка)',
  indirect: 'Косвенные налоги, акцизы и монополии (эффективная ставка)',
  tariff: 'Таможенные пошлины (средняя ставка)',
};

/** Доходы государства (все уровни), доля ВВП. */
export const REVENUE_SHARE: Record<string, number> = {
  GBR: 0.24, FRA: 0.27, DEU: 0.27, ITA: 0.22, SOV: 0.38, USA: 0.17, JPN: 0.17, POL: 0.18, ESP: 0.14, PRT: 0.14, BEL: 0.2,
  NLD: 0.2, LUX: 0.18, CHE: 0.17, AUT: 0.2, CSK: 0.2, HUN: 0.2, ROU: 0.16, YUG: 0.16, BGR: 0.15, GRC: 0.18, ALB: 0.1,
  TUR: 0.15, DNK: 0.17, ISL: 0.16, NOR: 0.17, SWE: 0.18, FIN: 0.16, EST: 0.17, LVA: 0.17, LTU: 0.14, DNZ: 0.18, IRL: 0.2,
  CAN: 0.17, MEX: 0.08, GTM: 0.07, HND: 0.07, SLV: 0.07, NIC: 0.07, CRI: 0.1, PAN: 0.1, CUB: 0.12, HTI: 0.08, DOM: 0.1,
  COL: 0.08, VEN: 0.1, ECU: 0.08, PER: 0.1, BOL: 0.09, PRY: 0.08, BRA: 0.1, URY: 0.15, ARG: 0.12, CHL: 0.13,
  CHN: 0.05, SHX: 0.07, GXI: 0.07, GDG: 0.06, YUN: 0.06, SCH: 0.07, NEA: 0.07, MAC: 0.06, HBC: 0.06, EHB: 0.06, XJG: 0.06,
  TIB: 0.04, CCP: 0.08, MAN: 0.09, MNG: 0.1, TUV: 0.08, SIA: 0.08, AFG: 0.05, IRN: 0.1, IRQ: 0.1, SAU: 0.06, YEM: 0.05,
  NPL: 0.05, ETH: 0.05, LBR: 0.06, EGY: 0.12, ZAF: 0.16, AUS: 0.18, NZL: 0.2,
};
/** Дефицит бюджета, доля ВВП. */
export const DEFICIT: Record<string, number> = {
  USA: 0.04, GBR: 0.0, FRA: 0.04, DEU: 0.04, ITA: 0.07, JPN: 0.03, SOV: 0.01, POL: 0.01, ESP: 0.02, CHN: 0.01, CSK: 0.01,
  BEL: 0.01, NLD: 0.02, CHE: 0.01, ETH: 0.03,
};
/** Государственный долг, доля ВВП (все уровни; для стран после дефолта 1930-х — номинал). */
export const DEBT: Record<string, number> = {
  GBR: 1.65, FRA: 1.35, DEU: 0.3, ITA: 0.9, SOV: 0.15, POL: 0.4, ESP: 0.6, PRT: 0.5, BEL: 0.7, NLD: 0.7, LUX: 0.3, CHE: 0.6,
  AUT: 0.4, CSK: 0.4, HUN: 0.6, ROU: 0.5, YUG: 0.5, BGR: 0.5, GRC: 0.9, ALB: 0.2, TUR: 0.3, DNK: 0.3, ISL: 0.3, NOR: 0.4,
  SWE: 0.3, FIN: 0.2, EST: 0.15, LVA: 0.15, LTU: 0.1, DNZ: 0.3, IRL: 0.15, USA: 0.6, CAN: 0.9, MEX: 0.3, GTM: 0.2, HND: 0.2,
  SLV: 0.2, NIC: 0.2, CRI: 0.4, PAN: 0.3, CUB: 0.3, HTI: 0.3, DOM: 0.2, COL: 0.3, VEN: 0.05, ECU: 0.3, PER: 0.3, BOL: 0.4,
  PRY: 0.3, BRA: 0.5, URY: 0.5, ARG: 0.4, CHL: 0.8, JPN: 0.6, CHN: 0.3, SHX: 0.1, GXI: 0.1, GDG: 0.1, YUN: 0.1, SCH: 0.2,
  NEA: 0.1, MAC: 0.05, HBC: 0.1, EHB: 0.05, XJG: 0.05, TIB: 0.0, CCP: 0.0, MAN: 0.2, MNG: 0.05, TUV: 0.0, SIA: 0.1, AFG: 0.05,
  IRN: 0.05, IRQ: 0.1, SAU: 0.05, YEM: 0.0, NPL: 0.0, ETH: 0.1, LBR: 0.3, EGY: 0.4, ZAF: 0.6, AUS: 0.9, NZL: 1.2,
};
/** Военные расходы, доля ВВП. */
export const MILSPEND: Record<string, number> = {
  DEU: 0.1, SOV: 0.09, ITA: 0.12, JPN: 0.065, FRA: 0.06, GBR: 0.035, USA: 0.013, POL: 0.05, CHN: 0.025, CSK: 0.04,
  ROU: 0.03, YUG: 0.03, ESP: 0.02, TUR: 0.03, ETH: 0.06, MAN: 0.03, HUN: 0.025, BEL: 0.02, NLD: 0.015, SWE: 0.015,
  CHE: 0.015, FIN: 0.025, GRC: 0.03, BGR: 0.025, SHX: 0.03, GXI: 0.04, GDG: 0.03, YUN: 0.03, SCH: 0.035, NEA: 0.04,
  MAC: 0.03, HBC: 0.03, XJG: 0.03, CCP: 0.05, PRY: 0.03, BOL: 0.03, AUS: 0.01, CAN: 0.007, NZL: 0.01, ZAF: 0.01, IRL: 0.01,
};
/** Инфляция на старте, в год (после дефляции начала десятилетия). */
export const INFLATION: Record<string, number> = {
  USA: 0.01, GBR: 0.01, FRA: 0.0, DEU: 0.01, ITA: 0.04, JPN: 0.02, SOV: 0.05, POL: -0.01, CHN: 0.04, ESP: 0.01, NLD: -0.005,
  CHE: -0.005, BEL: 0.02, CSK: 0.01, BRA: 0.03, ARG: 0.02, CHL: 0.04, MEX: 0.03,
};
/** Устойчивый рост выпуска, в год (без восстановительного отскока после депрессии). */
export const GROWTH: Record<string, number> = {
  USA: 0.035, GBR: 0.028, FRA: 0.012, DEU: 0.045, ITA: 0.015, SOV: 0.055, JPN: 0.04, POL: 0.025, ESP: 0.01, PRT: 0.02,
  BEL: 0.018, NLD: 0.02, LUX: 0.02, CHE: 0.015, AUT: 0.015, CSK: 0.025, HUN: 0.02, ROU: 0.02, YUG: 0.02, BGR: 0.02,
  GRC: 0.025, ALB: 0.015, TUR: 0.035, DNK: 0.025, ISL: 0.02, NOR: 0.03, SWE: 0.035, FIN: 0.035, EST: 0.025, LVA: 0.025,
  LTU: 0.02, DNZ: 0.015, IRL: 0.015, CAN: 0.03, MEX: 0.03, GTM: 0.02, HND: 0.015, SLV: 0.015, NIC: 0.015, CRI: 0.02,
  PAN: 0.02, CUB: 0.02, HTI: 0.01, DOM: 0.02, COL: 0.03, VEN: 0.04, ECU: 0.02, PER: 0.025, BOL: 0.015, PRY: 0.015,
  BRA: 0.03, URY: 0.02, ARG: 0.025, CHL: 0.03, CHN: 0.015, SHX: 0.015, GXI: 0.015, GDG: 0.02, YUN: 0.01, SCH: 0.01,
  NEA: 0.01, MAC: 0.01, HBC: 0.015, EHB: 0.015, XJG: 0.01, TIB: 0.005, CCP: 0.005, MAN: 0.035, MNG: 0.01, TUV: 0.01,
  SIA: 0.02, AFG: 0.01, IRN: 0.03, IRQ: 0.03, SAU: 0.01, YEM: 0.005, NPL: 0.005, ETH: 0.005, LBR: 0.01, EGY: 0.015,
  ZAF: 0.035, AUS: 0.03, NZL: 0.03,
};

/** Ключевые валюты: фунт стерлингов, доллар, франк золотого блока. */
export const RESERVE_CURRENCY: Record<string, number> = { GBR: 1, USA: 0.8, FRA: 0.5, CHE: 0.4, NLD: 0.4 };

/** Ядерного оружия в 1936 г. нет. */
export const NUCLEAR: string[] = [];

export const RULER_TITLE: Record<string, string> = {
  absmon: 'Монарх', constmon: 'Премьер-министр', feudal: 'Правитель', imperial: 'Император', pres: 'Президент',
  parl: 'Председатель правительства', onepart: 'Глава партии и правительства', junta: 'Глава военного правительства',
  theocracy: 'Духовный правитель', oligarchic: 'Глава правительства', tribal: 'Вождь', provisional: 'Глава временного правительства',
};

/** Демография 1930-х по макрорегионам: рождаемость, доли 0–14 и 65+, смертность 0–14, урбанизация, грамотность; d1, d2 — смертность 15–64 и 65+. */
export const MODERN_DEMOGRAPHY: Record<string, Demography> = {
  weur: { birth: 0.016, c0: 0.24, c2: 0.08, d0: 0.006, urban: 0.6, literacy: 0.95, d1: 0.0055, d2: 0.08 },
  neur: { birth: 0.015, c0: 0.24, c2: 0.08, d0: 0.004, urban: 0.55, literacy: 0.98, d1: 0.0055, d2: 0.08 },
  seur: { birth: 0.022, c0: 0.29, c2: 0.07, d0: 0.011, urban: 0.45, literacy: 0.75, d1: 0.007, d2: 0.09 },
  ceur: { birth: 0.024, c0: 0.3, c2: 0.06, d0: 0.012, urban: 0.32, literacy: 0.75, d1: 0.007, d2: 0.09 },
  eeur: { birth: 0.034, c0: 0.36, c2: 0.05, d0: 0.02, urban: 0.3, literacy: 0.75, d1: 0.009, d2: 0.1 },
  sib: { birth: 0.034, c0: 0.36, c2: 0.05, d0: 0.02, urban: 0.3, literacy: 0.75, d1: 0.009, d2: 0.1 },
  cauc: { birth: 0.032, c0: 0.35, c2: 0.05, d0: 0.02, urban: 0.28, literacy: 0.6, d1: 0.009, d2: 0.1 },
  anat: { birth: 0.035, c0: 0.37, c2: 0.05, d0: 0.022, urban: 0.2, literacy: 0.25, d1: 0.01, d2: 0.11 },
  levant: { birth: 0.04, c0: 0.4, c2: 0.04, d0: 0.026, urban: 0.25, literacy: 0.2, d1: 0.01, d2: 0.11 },
  iran: { birth: 0.04, c0: 0.4, c2: 0.04, d0: 0.03, urban: 0.2, literacy: 0.12, d1: 0.011, d2: 0.11 },
  arab: { birth: 0.042, c0: 0.41, c2: 0.04, d0: 0.035, urban: 0.12, literacy: 0.08, d1: 0.012, d2: 0.11 },
  egypt: { birth: 0.043, c0: 0.39, c2: 0.04, d0: 0.032, urban: 0.25, literacy: 0.15, d1: 0.011, d2: 0.11 },
  maghreb: { birth: 0.04, c0: 0.4, c2: 0.04, d0: 0.028, urban: 0.2, literacy: 0.1, d1: 0.011, d2: 0.11 },
  casia: { birth: 0.04, c0: 0.4, c2: 0.04, d0: 0.035, urban: 0.15, literacy: 0.1, d1: 0.011, d2: 0.11 },
  sasia: { birth: 0.035, c0: 0.39, c2: 0.03, d0: 0.038, urban: 0.11, literacy: 0.09, d1: 0.009, d2: 0.11 },
  china: { birth: 0.037, c0: 0.36, c2: 0.04, d0: 0.035, urban: 0.1, literacy: 0.2, d1: 0.012, d2: 0.11 },
  mongolia: { birth: 0.035, c0: 0.36, c2: 0.04, d0: 0.045, urban: 0.1, literacy: 0.1, d1: 0.012, d2: 0.11 },
  korea: { birth: 0.042, c0: 0.4, c2: 0.04, d0: 0.03, urban: 0.1, literacy: 0.25, d1: 0.01, d2: 0.11 },
  japan: { birth: 0.03, c0: 0.37, c2: 0.05, d0: 0.012, urban: 0.35, literacy: 0.9, d1: 0.007, d2: 0.09 },
  seasia: { birth: 0.038, c0: 0.4, c2: 0.04, d0: 0.035, urban: 0.12, literacy: 0.15, d1: 0.01, d2: 0.11 },
  wafr: { birth: 0.045, c0: 0.42, c2: 0.03, d0: 0.05, urban: 0.05, literacy: 0.05, d1: 0.012, d2: 0.11 },
  eafr: { birth: 0.045, c0: 0.42, c2: 0.03, d0: 0.05, urban: 0.05, literacy: 0.05, d1: 0.012, d2: 0.11 },
  cafr: { birth: 0.045, c0: 0.42, c2: 0.03, d0: 0.05, urban: 0.05, literacy: 0.05, d1: 0.012, d2: 0.11 },
  safr: { birth: 0.035, c0: 0.38, c2: 0.04, d0: 0.025, urban: 0.25, literacy: 0.3, d1: 0.009, d2: 0.1 },
  nam: { birth: 0.017, c0: 0.25, c2: 0.07, d0: 0.004, urban: 0.57, literacy: 0.96, d1: 0.0055, d2: 0.08 },
  mesoam: { birth: 0.044, c0: 0.4, c2: 0.04, d0: 0.03, urban: 0.3, literacy: 0.4, d1: 0.009, d2: 0.1 },
  carib: { birth: 0.035, c0: 0.38, c2: 0.04, d0: 0.025, urban: 0.25, literacy: 0.45, d1: 0.009, d2: 0.1 },
  andes: { birth: 0.04, c0: 0.4, c2: 0.04, d0: 0.03, urban: 0.25, literacy: 0.45, d1: 0.009, d2: 0.1 },
  soam: { birth: 0.035, c0: 0.36, c2: 0.04, d0: 0.022, urban: 0.35, literacy: 0.55, d1: 0.008, d2: 0.1 },
  oce: { birth: 0.017, c0: 0.26, c2: 0.07, d0: 0.004, urban: 0.62, literacy: 0.95, d1: 0.0055, d2: 0.08 },
};

/** Неналоговые доходы (нефтяные концессии и роялти, монополии), доля ВВП. oil — доля, зависящая от цены нефти. */
export const OTHER_REVENUE: Record<string, { share: number; oil: number }> = {
  VEN: { share: 0.04, oil: 0.8 }, IRN: { share: 0.02, oil: 0.8 }, IRQ: { share: 0.03, oil: 0.8 }, MEX: { share: 0.015, oil: 0.6 },
  SOV: { share: 0.03, oil: 0 }, JPN: { share: 0.02, oil: 0 }, ITA: { share: 0.015, oil: 0 }, DEU: { share: 0.015, oil: 0 },
};
/** Импортёры нефти: дорогая нефть бьёт по росту (доля чистого импорта энергии в ВВП). */
export const OIL_IMPORT: Record<string, number> = { DEU: 0.008, JPN: 0.01, ITA: 0.01, FRA: 0.006, GBR: 0.006 };
/** Открытость (импорт / ВВП) после сжатия мировой торговли. */
export const OPENNESS: Record<string, number> = {
  GBR: 0.13, FRA: 0.08, DEU: 0.06, ITA: 0.07, USA: 0.03, JPN: 0.13, SOV: 0.01, POL: 0.06, NLD: 0.2, BEL: 0.25, LUX: 0.4,
  CHE: 0.15, CSK: 0.1, AUT: 0.12, HUN: 0.1, ROU: 0.08, YUG: 0.08, BGR: 0.08, GRC: 0.12, TUR: 0.06, SWE: 0.13, DNK: 0.2,
  NOR: 0.2, FIN: 0.15, EST: 0.15, LVA: 0.15, LTU: 0.12, DNZ: 0.3, IRL: 0.2, ARG: 0.12, BRA: 0.08, URY: 0.12, CHL: 0.1,
  MEX: 0.08, CAN: 0.15, AUS: 0.13, NZL: 0.2, ZAF: 0.18, CHN: 0.04, MAN: 0.15, ESP: 0.06, PRT: 0.1, CUB: 0.2, EGY: 0.12,
};
/** Поправка к рыночной ставке: дешёвые деньги, бегство капитала, валютный контроль. */
export const RATE_ADJ: Record<string, number> = {
  GBR: -0.008, USA: -0.01, CHE: -0.01, NLD: -0.005, SWE: -0.004, FRA: 0.01, CHN: 0.02, MAN: 0.02, ESP: 0.01, POL: 0.01,
  // Внутренние займы под нажимом государства: сбережения не могут уйти за границу (валютный контроль, подписка на заём)
  SOV: -0.06, ITA: -0.05, DEU: -0.02, JPN: -0.01,
};
/** Золото и валюта центральных банков, млрд $ 1936 г. (переводятся в расчётную единицу при построении кампании). */
export const RESERVES_1936: Record<string, number> = {
  USA: 10.1, FRA: 4.3, GBR: 1.6, CHE: 0.45, NLD: 0.44, BEL: 0.6, ITA: 0.27, DEU: 0.03, JPN: 0.45, SOV: 0.6, ESP: 0.7,
  POL: 0.1, CSK: 0.12, SWE: 0.25, ARG: 0.4, CAN: 0.2, AUS: 0.1, ZAF: 0.2, ROU: 0.1, YUG: 0.06, TUR: 0.03, PRT: 0.1,
  NOR: 0.08, DNK: 0.05, FIN: 0.03, BRA: 0.05, MEX: 0.05, CHN: 0.1, EGY: 0.04, IRN: 0.02, HUN: 0.02, AUT: 0.05, IRL: 0.01,
};
export const RESERVES: Record<string, number> = Object.fromEntries(Object.entries(RESERVES_1936).map(([k, v]) => [k, real(v)]));

/** Безработица в начале 1936 г. (оценки по сводкам МОТ; в аграрных странах — скрытая, не учитывается). */
export const UNEMPLOYMENT: Record<string, number> = {
  USA: 0.17, GBR: 0.13, DEU: 0.07, FRA: 0.08, ITA: 0.06, NLD: 0.15, BEL: 0.12, CSK: 0.13, POL: 0.12, AUT: 0.15, SWE: 0.08,
  DNK: 0.13, NOR: 0.12, CHE: 0.06, CAN: 0.16, AUS: 0.11, NZL: 0.08, JPN: 0.05, SOV: 0.02, IRL: 0.1, ESP: 0.12, HUN: 0.08,
  FIN: 0.04, EST: 0.04, LVA: 0.03, LTU: 0.04, DNZ: 0.15, ZAF: 0.06, ARG: 0.06, CHL: 0.05, URY: 0.06, CUB: 0.1, MEX: 0.05,
  GRC: 0.06, ROU: 0.04, YUG: 0.04, BGR: 0.04, PRT: 0.05,
};

/** Законодательные органы на 1936 г.: название и число мест (нижняя или единственная палата). */
export const LEGISLATURES: Record<string, [string, number]> = {
  GBR: ['Палата общин', 615], FRA: ['Палата депутатов', 615], DEU: ['Рейхстаг', 661], ITA: ['Палата депутатов', 400],
  USA: ['Палата представителей', 435], JPN: ['Палата представителей', 466], POL: ['Сейм', 208], ESP: ['Кортесы', 473],
  CSK: ['Палата депутатов', 300], BEL: ['Палата представителей', 202], NLD: ['Вторая палата', 100], CHE: ['Национальный совет', 187],
  SWE: ['Риксдаг (вторая палата)', 230], NOR: ['Стортинг', 150], DNK: ['Фолькетинг', 149], FIN: ['Эдускунта', 200],
  IRL: ['Дойл Эрен', 153], CAN: ['Палата общин', 245], AUS: ['Палата представителей', 74], NZL: ['Палата представителей', 80],
  ZAF: ['Палата собрания', 150], HUN: ['Палата депутатов', 245], ROU: ['Палата депутатов', 387], YUG: ['Народная скупщина', 370],
  GRC: ['Парламент', 300], TUR: ['Великое национальное собрание', 399], LTU: ['Сейм', 49], MEX: ['Палата депутатов', 173],
  ARG: ['Палата депутатов', 158], BRA: ['Палата депутатов', 300], CHL: ['Палата депутатов', 146], EGY: ['Палата депутатов', 232],
  IRQ: ['Палата депутатов', 108], SIA: ['Народное собрание', 156], CUB: ['Палата представителей', 162], COL: ['Палата представителей', 118],
  PER: ['Конгресс', 140], URY: ['Палата представителей', 99], LUX: ['Палата депутатов', 55], ISL: ['Альтинг', 49],
};

/** Выборы, назначенные по закону или по сроку полномочий на 1 января 1936 г. [год, месяц, день] */
export const ELECTIONS_1936: Record<string, [number, number, number]> = {
  CUB: [1936, 1, 10], GRC: [1936, 1, 26], CRI: [1936, 2, 9], JPN: [1936, 2, 20], FRA: [1936, 4, 26], EGY: [1936, 5, 2],
  BEL: [1936, 5, 24], PAN: [1936, 6, 7], LTU: [1936, 6, 9], FIN: [1936, 7, 1], SWE: [1936, 9, 20], PER: [1936, 10, 11],
  NOR: [1936, 10, 19], USA: [1936, 11, 3], NIC: [1936, 12, 8], CHL: [1937, 3, 7], NLD: [1937, 5, 26], LUX: [1937, 6, 6],
  ISL: [1937, 6, 20], ARG: [1937, 9, 5], AUS: [1937, 10, 23], SIA: [1937, 11, 7], ESP: [1937, 11, 19], ROU: [1937, 12, 20],
  IRL: [1938, 1, 24], BRA: [1938, 1, 3], COL: [1938, 5, 1], URY: [1938, 3, 27], ZAF: [1938, 5, 18], NZL: [1938, 10, 15],
  YUG: [1938, 12, 11], DNK: [1939, 4, 3], HUN: [1939, 5, 28], TUR: [1939, 3, 26], CHE: [1939, 10, 29], MEX: [1940, 7, 7],
  CAN: [1940, 10, 15], GBR: [1940, 11, 14], POL: [1940, 9, 8], CSK: [1941, 5, 19],
};

/** Боевой флот (условная стоимость корабельного состава, расчётные млрд). */
export const NAVY_1936: Record<string, number> = {
  GBR: 120, USA: 115, JPN: 90, FRA: 60, ITA: 50, SOV: 18, DEU: 20, ESP: 10, NLD: 8, SWE: 5, ARG: 6, BRA: 4, CHL: 4, TUR: 3,
  GRC: 3, POL: 1.5, CHN: 3, AUS: 4, CAN: 1, NOR: 2, DNK: 1.5, FIN: 1, YUG: 1.5, ROU: 1, SIA: 1.5, PRT: 2, NZL: 0.5, ZAF: 0.3,
};

/** Цвета государств в интерфейсе. */
export const COLORS: Record<string, string> = {
  GBR: '#a9506a', FRA: '#5a6fb8', DEU: '#7c7f86', ITA: '#5f9f7f', SOV: '#b9574a', USA: '#4f74a8', JPN: '#d59a8f', CHN: '#c9a24a',
  POL: '#c06a73', ESP: '#c8a24f', MAN: '#9a8a6a', ETH: '#64a05f', TUR: '#a6503e', CSK: '#6c90b0', ROU: '#b0685a', YUG: '#8fa56b',
};
