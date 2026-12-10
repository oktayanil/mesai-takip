import { getTurkishHolidayName } from '../domain/holidays';
import {
  getDayOfWeekMonFirst,
  getEffectiveCompensation,
  isScheduledWorkDayForDate,
  listDatesInPeriod,
  parseDateISO,
} from '../domain/payroll';
import type {
  PeriodRange,
  Profile,
  WageHistoryRecord,
  WorkEntry,
} from '../domain/schema';
import { formatHoursShort } from '../lib/format';

const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTH_TINY = [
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
];

interface PeriodCalendarProps {
  profile: Profile;
  wageHistory: WageHistoryRecord[];
  period: PeriodRange;
  entries: WorkEntry[];
  todayISO: string;
  onSelectDate: (dateStr: string) => void;
}

export function PeriodCalendar({
  profile,
  wageHistory,
  period,
  entries,
  todayISO,
  onSelectDate,
}: PeriodCalendarProps) {
  const dates = listDatesInPeriod(period);
  const leadingEmpty = getDayOfWeekMonFirst(period.startDate);
  const entryMap = new Map<string, WorkEntry>();
  for (const entry of entries) {
    entryMap.set(entry.workDate, entry);
  }

  return (
    <section
      aria-label="Dönem takvimi"
      className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]"
    >
      <div className="mb-2 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS_SHORT.map((label, idx) => {
          const isNormalWorkDay = profile.workDaysOfWeek.includes(idx);
          return (
            <span
              key={label}
              className={`py-1 text-[11px] font-medium ${
                isNormalWorkDay ? 'text-[#6B7280]' : 'text-[#A8A29E]'
              }`}
            >
              {label}
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: leadingEmpty }).map((_, idx) => (
          <div key={`empty-${idx}`} aria-hidden="true" className="min-h-[58px]" />
        ))}

        {dates.map((dateStr, idx) => {
          const { day, month } = parseDateISO(dateStr);
          const entry = entryMap.get(dateStr);
          const isToday = dateStr === todayISO;
          const comp = getEffectiveCompensation(dateStr, wageHistory, profile);
          const isWorkDay = isScheduledWorkDayForDate(dateStr, comp);
          const autoHoliday = getTurkishHolidayName(dateStr) !== null;
          const isHoliday =
            entry?.isHolidayOverride === true ||
            (entry?.isHolidayOverride !== false && autoHoliday);
          const hasOvertime = (entry?.overtimeHours ?? 0) > 0;
          const hasDeduction =
            entry !== undefined &&
            entry.deductionType !== 'none' &&
            (entry.deductionAmount > 0 || entry.deductionDays > 0);
          const hasNote = Boolean(entry?.note);
          const showMonthHint = day === 1 && idx > 0;

          let deductionBadge: string | null = null;
          if (hasDeduction && entry) {
            if (entry.deductionType === 'full_day') deductionBadge = '-1g';
            else if (entry.deductionType === 'half_day') deductionBadge = '-0,5g';
            else deductionBadge = '-₺';
          }

          return (
            <button
              key={dateStr}
              type="button"
              data-date={dateStr}
              data-workday={isWorkDay ? 'true' : 'false'}
              onClick={() => onSelectDate(dateStr)}
              aria-label={`${dateStr}${!isWorkDay ? ' tatil günü' : ''}${hasOvertime ? ` mesai ${entry!.overtimeHours} saat` : ''}${hasDeduction ? ' kesinti' : ''}`}
              className={`relative flex min-h-[58px] flex-col items-center justify-between rounded-xl border px-1 py-1.5 transition active:scale-95 ${
                hasDeduction
                  ? 'border-[#FECDD3] bg-[#FFF1F2]/70'
                  : hasOvertime
                    ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                    : !isWorkDay
                      ? 'border-[#F0EFEA] bg-[#F5F4F0]'
                      : 'border-[#F0EFEA] bg-white hover:border-[#D1CFC7]'
              } ${isToday ? 'ring-2 ring-[#111827] ring-offset-1' : ''}`}
            >
              <div className="flex w-full items-center justify-between px-0.5">
                <span
                  className={`text-xs font-medium tabular-nums ${
                    isHoliday
                      ? 'text-[#D97706]'
                      : hasDeduction
                        ? 'text-[#BE123C]'
                        : !isWorkDay
                          ? 'text-[#9CA3AF]'
                          : 'text-[#111827]'
                  }`}
                >
                  {day}
                </span>

                <span className="flex items-center gap-0.5">
                  {isHoliday && (
                    <span
                      title="Resmi Tatil"
                      className="h-1.5 w-1.5 rounded-full bg-[#D97706]"
                    />
                  )}
                  {hasNote && (
                    <span
                      title="Not var"
                      className="h-1.5 w-1.5 rounded-full bg-[#4B5563]"
                    />
                  )}
                </span>
              </div>

              {showMonthHint && !hasOvertime && !hasDeduction && (
                <span className="text-[9px] font-medium text-[#9CA3AF] uppercase">
                  {MONTH_TINY[month - 1]}
                </span>
              )}

              <div className="flex min-h-[18px] w-full items-center justify-center">
                {deductionBadge ? (
                  <span className="rounded-md bg-[#FFE4E6] px-1 py-0.5 text-[10px] font-semibold leading-none text-[#E11D48] tabular-nums">
                    {deductionBadge}
                  </span>
                ) : hasOvertime && entry ? (
                  <span className="rounded-md bg-[#D1FAE5] px-1 py-0.5 text-[10px] font-semibold leading-none text-[#047857] tabular-nums">
                    {formatHoursShort(entry.overtimeHours)}
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[#F0EFEA] pt-2.5 text-[11px] text-[#6B7280]">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#059669]" />
          Mesai
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
          Kesinti
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#D97706]" />
          Resmi Tatil
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#4B5563]" />
          Not
        </span>
      </div>
    </section>
  );
}
