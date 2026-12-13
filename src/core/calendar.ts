/**
 * Календарь: внутренний счёт — юлианский день (JDN). Год астрономический: 0 = 1 г. до н. э.,
 * −1 = 2 г. до н. э. Игроку показывается привычная запись без нулевого года (§4 оригинала).
 * Поддерживаются юлианский и григорианский календари; смешивание стилей не допускается:
 * календарь кампании задаётся один раз в clock.calendar.
 */
import type { Calendar, Day, StepUnit } from './types';

export interface YMD { y: number; m: number; d: number }

export function toJDN(y: number, m: number, d: number, cal: Calendar): Day {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  if (cal === 'gregorian') {
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083;
}

export function fromJDN(j: Day, cal: Calendar): YMD {
  let a: number, b: number, c: number;
  if (cal === 'gregorian') {
    a = j + 32044;
    b = Math.floor((4 * a + 3) / 146097);
    c = a - Math.floor((146097 * b) / 4);
  } else {
    b = 0;
    c = j + 32082;
  }
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { y: year, m: month, d: day };
}

export function isLeap(y: number, cal: Calendar): boolean {
  if (cal === 'julian') return ((y % 4) + 4) % 4 === 0;
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number, cal: Calendar): number {
  return [31, isLeap(y, cal) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

export const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

/** Год для показа: астрономический 0 → «1 г. до н. э.». */
export function formatYear(y: number): string {
  if (y <= 0) return `${1 - y} г. до н. э.`;
  return `${y} г.`;
}

export function formatDate(j: Day, cal: Calendar): string {
  const { y, m, d } = fromJDN(j, cal);
  return `${d} ${MONTHS_GEN[m - 1]} ${formatYear(y)}`;
}

export function formatMonth(j: Day, cal: Calendar): string {
  const { y, m } = fromJDN(j, cal);
  const yy = y <= 0 ? `${1 - y} до н. э.` : `${y}`;
  return `${MONTHS_NOM[m - 1]} ${yy}`;
}

export function ymdArray(j: Day, cal: Calendar): [number, number, number] {
  const { y, m, d } = fromJDN(j, cal);
  return [y, m, d];
}

/**
 * Следующая дата шага. Для месячных шагов удерживается якорный день (anchor):
 * 31 января → 28/29 февраля → 31 марта (§4 оригинала).
 */
export function addStep(j: Day, n: number, unit: StepUnit, cal: Calendar, anchor: number | null): { day: Day; anchor: number | null } {
  if (unit === 'day') return { day: j + n, anchor: null };
  if (unit === 'week') return { day: j + 7 * n, anchor: null };
  const { y, m, d } = fromJDN(j, cal);
  const anc = anchor ?? d;
  let months = unit === 'year' ? 12 * n : n;
  let ny = y, nm = m + months;
  while (nm > 12) { nm -= 12; ny++; }
  while (nm < 1) { nm += 12; ny--; }
  months = 0;
  const nd = Math.min(anc, daysInMonth(ny, nm, cal));
  return { day: toJDN(ny, nm, nd, cal), anchor: anc };
}

/** Разница в годах (дробная). */
export const yearsBetween = (a: Day, b: Day) => (b - a) / 365.25;

export function stepLabel(n: number, unit: StepUnit): string {
  const forms: Record<StepUnit, [string, string, string]> = {
    day: ['день', 'дня', 'дней'], week: ['неделя', 'недели', 'недель'], month: ['месяц', 'месяца', 'месяцев'], year: ['год', 'года', 'лет'],
  };
  return `${n} ${plural(n, forms[unit])}`;
}

export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
