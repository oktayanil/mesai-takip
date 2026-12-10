import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PeriodSummary } from '../domain/schema';
import { formatCurrency, formatDecimal } from '../lib/format';

interface PeriodSummaryCardProps {
  summary: PeriodSummary;
  isCurrentPeriod: boolean;
  onPrevPeriod: () => void;
  onNextPeriod: () => void;
  onJumpToday: () => void;
}

export function PeriodSummaryCard({
  summary,
  isCurrentPeriod,
  onPrevPeriod,
  onNextPeriod,
  onJumpToday,
}: PeriodSummaryCardProps) {
  return (
    <section aria-label="Dönem özeti" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onPrevPeriod}
          aria-label="Önceki Dönem"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7E5E0] bg-white text-[#111827] transition active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-base font-semibold tracking-tight text-[#111827]">
            {summary.period.label}
          </h1>
          <div className="mt-0.5 flex items-center justify-center gap-2 text-xs text-[#6B7280]">
            <span>{summary.baseDayCount} maaş günü</span>
            {!isCurrentPeriod && (
              <button
                type="button"
                onClick={onJumpToday}
                className="font-medium text-[#059669] underline-offset-2 hover:underline"
              >
                Bugüne Dön
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onNextPeriod}
          aria-label="Sonraki Dönem"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7E5E0] bg-white text-[#111827] transition active:scale-95"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-[#6B7280]">
            Tahmini Toplam Hak Ediş
          </span>
          <span className="text-[11px] text-[#6B7280] tabular-nums">
            {formatDecimal(summary.workedDays)} / {summary.baseDayCount} gün
          </span>
        </div>

        <p
          data-testid="grand-total"
          className="mt-1 text-3xl font-semibold tracking-tight text-[#111827] tabular-nums"
        >
          {formatCurrency(summary.grandTotal)}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#F0EFEA] pt-4">
          <div>
            <p className="text-[11px] text-[#6B7280]">Mesai</p>
            <p
              data-testid="overtime-pay"
              className="mt-0.5 text-sm font-semibold text-[#059669] tabular-nums"
            >
              {formatCurrency(summary.totalOvertimePay)}
            </p>
            <p
              data-testid="overtime-hours"
              className="text-[11px] text-[#6B7280] tabular-nums"
            >
              {formatDecimal(summary.totalOvertimeHours)} saat
              {summary.overtimeDayCount > 0
                ? ` · ${summary.overtimeDayCount}g`
                : ''}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#6B7280]">Temel Maaş</p>
            <p
              data-testid="net-base-wage"
              className="mt-0.5 text-sm font-semibold text-[#111827] tabular-nums"
            >
              {formatCurrency(summary.netBaseWage)}
            </p>
            <p className="text-[11px] text-[#6B7280] tabular-nums">
              {formatDecimal(summary.workedDays)} gün
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#6B7280]">Kesinti</p>
            <p
              data-testid="deduction-total"
              className={`mt-0.5 text-sm font-semibold tabular-nums ${
                summary.totalDeductionAmount > 0
                  ? 'text-[#E11D48]'
                  : 'text-[#6B7280]'
              }`}
            >
              {summary.totalDeductionAmount > 0
                ? `-${formatCurrency(summary.totalDeductionAmount)}`
                : formatCurrency(0)}
            </p>
            <p className="text-[11px] text-[#6B7280] tabular-nums">
              {summary.deductionEntryCount > 0
                ? summary.totalDeductionDays > 0
                  ? `${formatDecimal(summary.totalDeductionDays)} gün`
                  : `${summary.deductionEntryCount} kayıt`
                : 'Kesinti yok'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
