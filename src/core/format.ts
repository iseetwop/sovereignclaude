/** Форматирование величин для интерфейса и текстов новостей (русская локаль). */

const nf = (digits: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const nf0 = nf(0), nf1 = nf(1), nf2 = nf(2);

export function num(v: number, digits = 0): string {
  if (!isFinite(v)) return '—';
  return (digits === 0 ? nf0 : digits === 1 ? nf1 : nf2).format(v);
}

/** Деньги в расчётной единице «млрд $». */
export function money(v: number): string {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v), sg = v < 0 ? '−' : '';
  if (a >= 1000) return `${sg}${nf2.format(a / 1000)} трлн $`;
  if (a >= 10) return `${sg}${nf1.format(a)} млрд $`;
  if (a >= 1) return `${sg}${nf2.format(a)} млрд $`;
  if (a >= 0.001) return `${sg}${nf0.format(a * 1000)} млн $`;
  if (a === 0) return '0 $';
  return `${sg}${nf0.format(a * 1e6)} тыс. $`;
}

export function people(v: number): string {
  const a = Math.abs(v), sg = v < 0 ? '−' : '';
  if (a >= 1e9) return `${sg}${nf2.format(a / 1e9)} млрд чел.`;
  if (a >= 1e6) return `${sg}${nf1.format(a / 1e6)} млн чел.`;
  if (a >= 1e3) return `${sg}${nf0.format(a / 1e3)} тыс. чел.`;
  return `${sg}${nf0.format(a)} чел.`;
}

export function men(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e6) return `${nf2.format(a / 1e6)} млн`;
  if (a >= 1e3) return `${nf0.format(a / 1e3)} тыс.`;
  return nf0.format(a);
}

export function pct(v: number, digits = 1): string {
  if (!isFinite(v)) return '—';
  return `${(digits === 0 ? nf0 : digits === 1 ? nf1 : nf2).format(v * 100)}%`;
}
export function signedPct(v: number, digits = 1): string {
  const t = pct(Math.abs(v), digits);
  return v > 0.00005 ? `+${t}` : v < -0.00005 ? `−${t}` : t;
}
export function signed(v: number, digits = 0): string {
  const t = num(Math.abs(v), digits);
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : t;
}
export function km(v: number) {
  return `${nf0.format(v)} км`;
}
export function area(v: number) {
  return `${nf0.format(v)} км²`;
}
