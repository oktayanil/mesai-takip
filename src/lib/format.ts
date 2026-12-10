import { parseDateISO } from '../domain/payroll';

const currencyFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

const WEEKDAY_NAMES_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatDecimal(value: number): string {
  return numberFormatter.format(value);
}

export function formatHoursShort(hours: number): string {
  return `+${formatDecimal(hours)}s`;
}

export function formatFullDateTR(dateStr: string): string {
  const { year, month, day } = parseDateISO(dateStr);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${day} ${MONTH_NAMES_TR[month - 1]} ${WEEKDAY_NAMES_TR[dow]}`;
}

export function getProfileInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  return trimmed.slice(0, 1).toLocaleUpperCase('tr-TR');
}

/** Türkçe virgüllü veya noktalı sayısal metni güvenle sayıya çevirir */
export function parseLocaleNumber(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') return Number.NaN;
  return Number(normalized);
}
