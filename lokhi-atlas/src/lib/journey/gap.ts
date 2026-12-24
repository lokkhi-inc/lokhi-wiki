// The deterministic part. Exact underneath; softened only when it is shown.

export type Currency = 'JPY' | 'INR';

const DAY = 86_400_000;

/** Whole months from `from` to `to`, at least 1 so a dream due this month still has a number to show. */
export function monthsUntil(from: string | Date, to: string | Date): number {
  const a = new Date(from).getTime(), b = new Date(to).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.ceil((b - a) / (DAY * 30.4375)));
}

export interface GapInput {
  target_jpy: number;
  saved_jpy: number;
  months: number;
  /** What Home says is left each month. May be negative. */
  monthly_surplus_jpy: number;
  /** Pledged or confirmed extra room per month from Optimize and Grow. */
  extra_monthly_jpy?: number;
}

export interface GapResult {
  months: number;
  remaining_jpy: number;
  monthly_gap_jpy: number; // what closing it on time takes, per month
  available_jpy: number; // room per month, never below 0
  headroom_jpy: number; // available - gap: positive means room to spare
  short_jpy: number; // how much more room would close it; 0 when covered
  covered: boolean;
  months_to_close: number | null; // at the room available; null when there is none yet
  percent_funded: number; // 0..100, saved against target
  tighter_month: boolean; // Home's surplus is below zero
}

export function computeGap(i: GapInput): GapResult {
  const months = Math.max(1, Math.round(i.months));
  const remaining = Math.max(0, i.target_jpy - i.saved_jpy);
  const gap = Math.ceil(remaining / months);
  const available = Math.max(0, i.monthly_surplus_jpy + (i.extra_monthly_jpy ?? 0));
  const headroom = available - gap;
  return {
    months,
    remaining_jpy: remaining,
    monthly_gap_jpy: gap,
    available_jpy: available,
    headroom_jpy: headroom,
    short_jpy: Math.max(0, -headroom),
    covered: headroom >= 0,
    months_to_close: remaining === 0 ? 0 : available > 0 ? Math.ceil(remaining / available) : null,
    percent_funded: i.target_jpy > 0 ? Math.min(100, Math.max(0, (i.saved_jpy / i.target_jpy) * 100)) : 0,
    tighter_month: i.monthly_surplus_jpy < 0,
  };
}

// ---- Showing numbers -------------------------------------------------------------------------------------------

const SYMBOL: Record<Currency, string> = { JPY: '¥', INR: '₹' };

/** Exact, grouped the way the currency's readers expect (12,34,567 for INR). Always available on demand. */
export function formatExact(amount: number, currency: Currency = 'JPY'): string {
  const sign = amount < 0 ? '−' : '';
  const n = Math.round(Math.abs(amount));
  return sign + SYMBOL[currency] + n.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US');
}

function nearest(x: number, step: number): number {
  return Math.round(x / step) * step;
}
const trim = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

/**
 * The soft version of a number: "~9.5L approx", "~¥8M approx". It rounds to the nearest half unit while the
 * figure is small (under 10 units) and to the nearest whole unit after that. The exact value stays one tap away.
 * Under 10,000 it stays exact: small numbers do not frighten anyone.
 */
export function formatApprox(amount: number, currency: Currency = 'JPY'): string {
  const abs = Math.abs(amount);
  if (abs < 10_000) return formatExact(amount, currency);
  const sign = amount < 0 ? '−' : '';
  const units: Array<[number, string]> =
    currency === 'INR' ? [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'k']] : [[1e6, 'M'], [1e3, 'k']];
  const [size, label] = units.find(([s]) => abs >= s) ?? units[units.length - 1];
  const v = abs / size;
  const rounded = v < 10 ? nearest(v, 0.5) : nearest(v, 1);
  const prefix = currency === 'INR' ? '' : SYMBOL[currency];
  return `~${sign}${prefix}${trim(rounded)}${label} approx`;
}

/** Hero numbers are set one step smaller once they run past six digits, so digit count alone does not alarm. */
export function heroSize(amount: number): 'numeral-xl' | 'numeral-lg' {
  return Math.abs(amount) >= 100_000 ? 'numeral-lg' : 'numeral-xl';
}
