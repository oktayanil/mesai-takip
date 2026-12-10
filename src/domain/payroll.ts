import { isTurkishPublicHoliday } from './holidays';
import type {
  CompensationSnapshot,
  DayType,
  DeductionType,
  PeriodRange,
  PeriodSummary,
  Profile,
  WageHistoryRecord,
  WorkEntry,
  WorkEntryInput,
} from './schema';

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

const MONTH_SHORT_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeDailyWage(
  hourlyRate: number,
  dailyWorkHours: number,
): number {
  return roundCurrency(hourlyRate * dailyWorkHours);
}

export function formatDateISO(year: number, month: number, day: number): string {
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function parseDateISO(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
}

export function getTodayISO(now: Date = new Date()): string {
  return formatDateISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDaysISO(dateStr: string, days: number): string {
  const { year, month, day } = parseDateISO(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const s = parseDateISO(startDate);
  const e = parseDateISO(endDate);
  const startUtc = Date.UTC(s.year, s.month - 1, s.day);
  const endUtc = Date.UTC(e.year, e.month - 1, e.day);
  return Math.round((endUtc - startUtc) / 86_400_000) + 1;
}

/** Pazartesi = 0, Salı = 1, ..., Cumartesi = 5, Pazar = 6 */
export function getDayOfWeekMonFirst(dateStr: string): number {
  const { year, month, day } = parseDateISO(dateStr);
  const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (jsDay + 6) % 7;
}

export function formatPeriodLabel(
  startDate: string,
  endDate: string,
  cutoffDay: number,
): string {
  const s = parseDateISO(startDate);
  const e = parseDateISO(endDate);
  if (cutoffDay === 1 && s.year === e.year && s.month === e.month) {
    return `${MONTH_NAMES_TR[s.month - 1]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${MONTH_SHORT_TR[s.month - 1]} – ${e.day} ${MONTH_SHORT_TR[e.month - 1]} ${e.year}`;
  }
  return `${s.day} ${MONTH_SHORT_TR[s.month - 1]} ${s.year} – ${e.day} ${MONTH_SHORT_TR[e.month - 1]} ${e.year}`;
}

export function getPeriodForDate(dateStr: string, cutoffDay: number): PeriodRange {
  const { year, month, day } = parseDateISO(dateStr);

  if (cutoffDay === 1) {
    const startDate = formatDateISO(year, month, 1);
    const endDate = formatDateISO(year, month, daysInMonth(year, month));
    return {
      startDate,
      endDate,
      totalDays: diffDaysInclusive(startDate, endDate),
      label: formatPeriodLabel(startDate, endDate, cutoffDay),
    };
  }

  let startYear = year;
  let startMonth = month;
  if (day < cutoffDay) {
    startMonth -= 1;
    if (startMonth < 1) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  const startDate = formatDateISO(startYear, startMonth, cutoffDay);
  let nextMonth = startMonth + 1;
  let nextYear = startYear;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear += 1;
  }
  const nextPeriodStart = formatDateISO(nextYear, nextMonth, cutoffDay);
  const endDate = addDaysISO(nextPeriodStart, -1);

  return {
    startDate,
    endDate,
    totalDays: diffDaysInclusive(startDate, endDate),
    label: formatPeriodLabel(startDate, endDate, cutoffDay),
  };
}

export function shiftPeriod(
  periodStart: string,
  cutoffDay: number,
  deltaMonths: number,
): PeriodRange {
  const { year, month } = parseDateISO(periodStart);
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const anchor = formatDateISO(targetYear, targetMonth, cutoffDay);
  return getPeriodForDate(anchor, cutoffDay);
}

export function listDatesInPeriod(period: PeriodRange): string[] {
  const dates: string[] = [];
  for (let i = 0; i < period.totalDays; i += 1) {
    dates.push(addDaysISO(period.startDate, i));
  }
  return dates;
}

export function resolveDayType(
  dateStr: string,
  isHolidayOverride: boolean | null,
): DayType {
  if (isHolidayOverride === true) return 'holiday';
  if (isHolidayOverride === null && isTurkishPublicHoliday(dateStr)) {
    return 'holiday';
  }
  const dow = getDayOfWeekMonFirst(dateStr);
  if (dow === 5) return 'saturday';
  if (dow === 6) return 'sunday';
  return 'weekday';
}

export function getDayTypeLabel(dayType: DayType): string {
  switch (dayType) {
    case 'weekday':
      return 'Hafta İçi';
    case 'saturday':
      return 'Cumartesi';
    case 'sunday':
      return 'Pazar';
    case 'holiday':
      return 'Resmi Tatil';
  }
}

export function getDefaultMultiplierForDayType(
  profile: Pick<
    Profile,
    | 'weekdayMultiplier'
    | 'saturdayMultiplier'
    | 'sundayMultiplier'
    | 'holidayMultiplier'
  >,
  dayType: DayType,
): number {
  switch (dayType) {
    case 'weekday':
      return profile.weekdayMultiplier;
    case 'saturday':
      return profile.saturdayMultiplier;
    case 'sunday':
      return profile.sundayMultiplier;
    case 'holiday':
      return profile.holidayMultiplier;
  }
}

export function getEffectiveCompensation(
  dateStr: string,
  wageHistory: readonly WageHistoryRecord[],
  fallbackProfile: Pick<
    Profile,
    | 'hourlyRate'
    | 'dailyWorkHours'
    | 'dailyWage'
    | 'workDaysOfWeek'
    | 'restDayPayMode'
  >,
): CompensationSnapshot {
  let matched: WageHistoryRecord | null = null;
  for (const record of wageHistory) {
    if (record.effectiveFrom <= dateStr) {
      if (!matched || record.effectiveFrom > matched.effectiveFrom) {
        matched = record;
      }
    }
  }
  if (matched) {
    return {
      hourlyRate: matched.hourlyRate,
      dailyWorkHours: matched.dailyWorkHours,
      dailyWage: matched.dailyWage,
      workDaysOfWeek: matched.workDaysOfWeek,
      restDayPayMode: matched.restDayPayMode,
    };
  }
  return {
    hourlyRate: fallbackProfile.hourlyRate,
    dailyWorkHours: fallbackProfile.dailyWorkHours,
    dailyWage: fallbackProfile.dailyWage,
    workDaysOfWeek: fallbackProfile.workDaysOfWeek,
    restDayPayMode: fallbackProfile.restDayPayMode,
  };
}

export function isScheduledWorkDayForDate(
  dateStr: string,
  comp: Pick<CompensationSnapshot, 'workDaysOfWeek'>,
): boolean {
  return comp.workDaysOfWeek.includes(getDayOfWeekMonFirst(dateStr));
}

export function isPaidBaseDayForDate(
  dateStr: string,
  comp: Pick<CompensationSnapshot, 'workDaysOfWeek' | 'restDayPayMode'>,
): boolean {
  if (
    comp.restDayPayMode === 'fixed_30_days' ||
    comp.restDayPayMode === 'all_days'
  ) {
    return true;
  }
  return isScheduledWorkDayForDate(dateStr, comp);
}

export function countPaidBaseDaysInPeriod(
  period: PeriodRange,
  comp: Pick<CompensationSnapshot, 'workDaysOfWeek' | 'restDayPayMode'>,
): number {
  if (comp.restDayPayMode === 'fixed_30_days') return 30;
  if (comp.restDayPayMode === 'all_days') return period.totalDays;
  let count = 0;
  for (const d of listDatesInPeriod(period)) {
    if (isScheduledWorkDayForDate(d, comp)) count += 1;
  }
  return count;
}

export interface ComputedWorkEntry {
  overtimeHours: number;
  dayType: DayType;
  isHolidayOverride: boolean | null;
  appliedHourlyRate: number;
  appliedMultiplier: number;
  overtimePay: number;
  deductionType: DeductionType;
  deductionDays: number;
  deductionAmount: number;
  note: string | null;
}

export function computeWorkEntryValues(
  profile: Profile,
  workDate: string,
  input: WorkEntryInput,
  effectiveComp: CompensationSnapshot,
): ComputedWorkEntry {
  const isHolidayOverride = input.isHolidayOverride ?? null;
  const dayType = resolveDayType(workDate, isHolidayOverride);
  const appliedHourlyRate =
    input.customHourlyRate !== undefined && input.customHourlyRate !== null
      ? input.customHourlyRate
      : effectiveComp.hourlyRate;
  const appliedMultiplier =
    input.customMultiplier !== undefined && input.customMultiplier !== null
      ? input.customMultiplier
      : getDefaultMultiplierForDayType(profile, dayType);

  const deductionType: DeductionType = input.deductionType ?? 'none';
  const rawNote = input.note?.trim() ?? '';
  const note = rawNote.length > 0 ? rawNote : null;

  let overtimeHours = input.overtimeHours ?? 0;
  let deductionDays = 0;
  let deductionAmount = 0;

  if (deductionType === 'full_day') {
    overtimeHours = 0;
    deductionDays = 1;
    deductionAmount = roundCurrency(effectiveComp.dailyWage);
  } else if (deductionType === 'half_day') {
    deductionDays = 0.5;
    deductionAmount = roundCurrency(effectiveComp.dailyWage / 2);
  } else if (deductionType === 'custom') {
    deductionDays = 0;
    deductionAmount = roundCurrency(input.customDeductionAmount ?? 0);
  }

  const overtimePay = roundCurrency(
    overtimeHours * appliedHourlyRate * appliedMultiplier,
  );

  return {
    overtimeHours,
    dayType,
    isHolidayOverride,
    appliedHourlyRate,
    appliedMultiplier,
    overtimePay,
    deductionType,
    deductionDays,
    deductionAmount,
    note,
  };
}

export function isEmptyWorkEntry(computed: ComputedWorkEntry): boolean {
  return (
    computed.overtimeHours === 0 &&
    computed.deductionType === 'none' &&
    computed.isHolidayOverride === null &&
    computed.note === null
  );
}

export function calculatePeriodSummary(
  profile: Profile,
  period: PeriodRange,
  wageHistory: readonly WageHistoryRecord[],
  entries: readonly WorkEntry[],
): PeriodSummary {
  const entryMap = new Map<string, WorkEntry>();
  for (const entry of entries) {
    if (entry.workDate >= period.startDate && entry.workDate <= period.endDate) {
      entryMap.set(entry.workDate, entry);
    }
  }

  let baseDayCount = 0;
  let grossBaseWage = 0;
  let totalDeductionAmount = 0;
  let totalDeductionDays = 0;
  let deductionEntryCount = 0;
  let totalOvertimeHours = 0;
  let overtimeDayCount = 0;
  let totalOvertimePay = 0;

  const dates = listDatesInPeriod(period);
  const dailyComps = dates.map((dateStr) => ({
    dateStr,
    comp: getEffectiveCompensation(dateStr, wageHistory, profile),
  }));

  const periodMode =
    dailyComps[dailyComps.length - 1]?.comp.restDayPayMode ??
    profile.restDayPayMode;

  if (periodMode === 'fixed_30_days') {
    baseDayCount = 30;
    const firstWage = dailyComps[0]?.comp.dailyWage ?? profile.dailyWage;
    const uniformWage = dailyComps.every(
      ({ comp }) => comp.dailyWage === firstWage,
    );
    if (uniformWage) {
      grossBaseWage = roundCurrency(30 * firstWage);
    } else {
      const avgDailyWage =
        dailyComps.reduce((sum, { comp }) => sum + comp.dailyWage, 0) /
        Math.max(1, dailyComps.length);
      grossBaseWage = roundCurrency(30 * avgDailyWage);
    }
  } else {
    for (const { dateStr, comp } of dailyComps) {
      if (isPaidBaseDayForDate(dateStr, comp)) {
        baseDayCount += 1;
        grossBaseWage += comp.dailyWage;
      }
    }
  }

  for (const { dateStr, comp } of dailyComps) {
    const entry = entryMap.get(dateStr);
    if (!entry) continue;

    if (entry.overtimeHours > 0) {
      totalOvertimeHours += entry.overtimeHours;
      overtimeDayCount += 1;
      totalOvertimePay += entry.overtimePay;
    }

    if (entry.deductionType !== 'none') {
      const effectiveDeduction =
        entry.deductionType === 'full_day'
          ? roundCurrency(comp.dailyWage)
          : entry.deductionType === 'half_day'
            ? roundCurrency(comp.dailyWage / 2)
            : entry.deductionAmount;

      if (effectiveDeduction > 0 || entry.deductionDays > 0) {
        totalDeductionAmount += effectiveDeduction;
        totalDeductionDays += entry.deductionDays;
        deductionEntryCount += 1;
      }
    }
  }

  grossBaseWage = roundCurrency(grossBaseWage);
  totalDeductionAmount = roundCurrency(totalDeductionAmount);
  totalDeductionDays = roundCurrency(totalDeductionDays);
  totalOvertimeHours = roundCurrency(totalOvertimeHours);
  totalOvertimePay = roundCurrency(totalOvertimePay);

  const netBaseWage = roundCurrency(Math.max(0, grossBaseWage - totalDeductionAmount));
  const workedDays = roundCurrency(Math.max(0, baseDayCount - totalDeductionDays));
  const grandTotal = roundCurrency(netBaseWage + totalOvertimePay);

  return {
    period,
    baseDayCount,
    grossBaseWage,
    totalDeductionAmount,
    totalDeductionDays,
    deductionEntryCount,
    workedDays,
    netBaseWage,
    totalOvertimeHours,
    overtimeDayCount,
    totalOvertimePay,
    grandTotal,
  };
}

export function buildPeriodHistory(
  profile: Profile,
  wageHistory: readonly WageHistoryRecord[],
  entries: readonly WorkEntry[],
  referenceDateISO: string = getTodayISO(),
): PeriodSummary[] {
  const currentPeriod = getPeriodForDate(referenceDateISO, profile.cutoffDay);
  const createdDateISO = profile.createdAt.slice(0, 10);

  let earliestDate = createdDateISO <= referenceDateISO ? createdDateISO : referenceDateISO;
  let latestPeriodStart = currentPeriod.startDate;

  for (const entry of entries) {
    if (entry.workDate < earliestDate) {
      earliestDate = entry.workDate;
    }
    const entryPeriod = getPeriodForDate(entry.workDate, profile.cutoffDay);
    if (entryPeriod.startDate > latestPeriodStart) {
      latestPeriodStart = entryPeriod.startDate;
    }
  }

  const earliestPeriod = getPeriodForDate(earliestDate, profile.cutoffDay);
  const periods: PeriodRange[] = [];
  let cursor = earliestPeriod;
  let guard = 0;

  while (cursor.startDate <= latestPeriodStart && guard < 240) {
    periods.push(cursor);
    cursor = shiftPeriod(cursor.startDate, profile.cutoffDay, 1);
    guard += 1;
  }

  return periods
    .reverse()
    .map((period) =>
      calculatePeriodSummary(profile, period, wageHistory, entries),
    );
}
