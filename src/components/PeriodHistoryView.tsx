import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { PeriodSummary } from '../domain/schema';
import { formatCurrency, formatDecimal } from '../lib/format';

interface PeriodHistoryViewProps {
  summaries: PeriodSummary[];
  activePeriodStart: string;
  onSelectPeriod: (periodStart: string) => void;
  onBack: () => void;
}

export function PeriodHistoryView({
  summaries,
  activePeriodStart,
  onSelectPeriod,
  onBack,
}: PeriodHistoryViewProps) {
  return (
    <section aria-label="Geçmiş aylar" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#111827]">
            Geçmiş Aylar
          </h1>
          <p className="text-xs text-[#6B7280]">
            Detaylarını görmek için bir döneme dokunun.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-white px-3 text-xs font-medium text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Takvime Dön
        </button>
      </div>

      <div className="space-y-2.5">
        {summaries.map((item) => {
          const isCurrent = item.period.startDate === activePeriodStart;
          return (
            <button
              key={item.period.startDate}
              type="button"
              onClick={() => onSelectPeriod(item.period.startDate)}
              className={`flex w-full items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-left shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition active:scale-[0.99] ${
                isCurrent ? 'border-[#111827]' : 'border-[#E7E5E0] hover:border-[#D1CFC7]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-[#111827]">
                    {item.period.label}
                  </p>
                  {isCurrent && (
                    <span className="rounded-md bg-[#F3F2EE] px-1.5 py-0.5 text-[10px] font-medium text-[#4B5563]">
                      Seçili
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280] tabular-nums">
                  <span className="text-[#059669]">
                    {formatDecimal(item.totalOvertimeHours)} saat mesai (
                    {formatCurrency(item.totalOvertimePay)})
                  </span>
                  {item.totalDeductionAmount > 0 && (
                    <span className="text-[#E11D48]">
                      -{formatCurrency(item.totalDeductionAmount)} kesinti
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span className="text-base font-semibold text-[#111827] tabular-nums">
                  {formatCurrency(item.grandTotal)}
                </span>
                <ChevronRight
                  className="h-4 w-4 text-[#9CA3AF]"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
