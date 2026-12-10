import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react';
import { getTurkishHolidayName } from '../domain/holidays';
import {
  computeWorkEntryValues,
  getDayTypeLabel,
  getDefaultMultiplierForDayType,
  isPaidBaseDayForDate,
  isScheduledWorkDayForDate,
  resolveDayType,
} from '../domain/payroll';
import {
  workEntryInputSchema,
  type CompensationSnapshot,
  type DeductionType,
  type Profile,
  type WorkEntry,
  type WorkEntryInput,
} from '../domain/schema';
import {
  formatCurrency,
  formatDecimal,
  formatFullDateTR,
  parseLocaleNumber,
} from '../lib/format';

const QUICK_HOURS = [1, 1.5, 2, 3, 4] as const;

interface DayEntrySheetProps {
  profile: Profile;
  workDate: string;
  effectiveComp: CompensationSnapshot;
  existingEntry?: WorkEntry;
  onSave: (workDate: string, input: WorkEntryInput) => Promise<void>;
  onClear: (workDate: string) => Promise<void>;
  onClose: () => void;
}

export function DayEntrySheet({
  profile,
  workDate,
  effectiveComp,
  existingEntry,
  onSave,
  onClear,
  onClose,
}: DayEntrySheetProps) {
  const autoHolidayName = getTurkishHolidayName(workDate);
  const isWorkDay = isScheduledWorkDayForDate(workDate, effectiveComp);
  const isPaidBaseDay = isPaidBaseDayForDate(workDate, effectiveComp);

  const [hoursStr, setHoursStr] = useState(
    existingEntry && existingEntry.overtimeHours > 0
      ? String(existingEntry.overtimeHours)
      : '',
  );
  const [deductionType, setDeductionType] = useState<DeductionType>(
    existingEntry?.deductionType ?? 'none',
  );
  const [customDeductionStr, setCustomDeductionStr] = useState(
    existingEntry?.deductionType === 'custom'
      ? String(existingEntry.deductionAmount)
      : '',
  );
  const [isHolidayOverride, setIsHolidayOverride] = useState<boolean | null>(
    existingEntry?.isHolidayOverride ?? null,
  );

  const resolvedDayType = resolveDayType(workDate, isHolidayOverride);
  const defaultMultiplier = getDefaultMultiplierForDayType(
    profile,
    resolvedDayType,
  );

  const initialCustomMult =
    existingEntry && existingEntry.appliedMultiplier !== defaultMultiplier
      ? String(existingEntry.appliedMultiplier)
      : '';
  const initialCustomRate =
    existingEntry && existingEntry.appliedHourlyRate !== effectiveComp.hourlyRate
      ? String(existingEntry.appliedHourlyRate)
      : '';

  const [customMultStr, setCustomMultStr] = useState(initialCustomMult);
  const [customRateStr, setCustomRateStr] = useState(initialCustomRate);
  const [note, setNote] = useState(existingEntry?.note ?? '');
  const [showOverrides, setShowOverrides] = useState(
    Boolean(
      initialCustomMult || initialCustomRate || isHolidayOverride !== null,
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isFullDayAbsent = deductionType === 'full_day';

  const parsedHours = hoursStr.trim() === '' ? 0 : parseLocaleNumber(hoursStr);
  const parsedCustomMult =
    customMultStr.trim() === '' ? null : parseLocaleNumber(customMultStr);
  const parsedCustomRate =
    customRateStr.trim() === '' ? null : parseLocaleNumber(customRateStr);
  const parsedCustomDeduction =
    customDeductionStr.trim() === ''
      ? 0
      : parseLocaleNumber(customDeductionStr);

  const safeHours =
    !Number.isNaN(parsedHours) && parsedHours >= 0 && parsedHours <= 24
      ? parsedHours
      : 0;
  const safeCustomMult =
    parsedCustomMult !== null &&
    !Number.isNaN(parsedCustomMult) &&
    parsedCustomMult >= 0
      ? parsedCustomMult
      : null;
  const safeCustomRate =
    parsedCustomRate !== null &&
    !Number.isNaN(parsedCustomRate) &&
    parsedCustomRate >= 0
      ? parsedCustomRate
      : null;
  const safeCustomDeduction =
    !Number.isNaN(parsedCustomDeduction) && parsedCustomDeduction >= 0
      ? parsedCustomDeduction
      : 0;

  const preview = computeWorkEntryValues(
    profile,
    workDate,
    {
      overtimeHours: isFullDayAbsent ? 0 : safeHours,
      isHolidayOverride,
      customHourlyRate: safeCustomRate,
      customMultiplier: safeCustomMult,
      deductionType,
      customDeductionAmount: safeCustomDeduction,
      note,
    },
    effectiveComp,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isFullDayAbsent && Number.isNaN(parsedHours)) {
      setError('Geçerli bir mesai saati girin (0 - 24).');
      return;
    }
    if (
      (parsedCustomMult !== null && Number.isNaN(parsedCustomMult)) ||
      (parsedCustomRate !== null && Number.isNaN(parsedCustomRate))
    ) {
      setError('Özel katsayı ve saatlik ücret sayısal olmalıdır.');
      return;
    }
    if (deductionType === 'custom' && Number.isNaN(parsedCustomDeduction)) {
      setError('Özel kesinti tutarı için geçerli bir sayı girin.');
      return;
    }

    const input: WorkEntryInput = {
      overtimeHours: isFullDayAbsent ? 0 : parsedHours,
      isHolidayOverride,
      customHourlyRate: parsedCustomRate,
      customMultiplier: parsedCustomMult,
      deductionType,
      customDeductionAmount:
        deductionType === 'custom' ? parsedCustomDeduction : null,
      note: note.trim() === '' ? null : note.trim(),
    };

    const validated = workEntryInputSchema.safeParse(input);
    if (!validated.success) {
      setError(validated.error.issues[0]?.message ?? 'Bilgileri kontrol edin.');
      return;
    }

    setSaving(true);
    try {
      await onSave(workDate, validated.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Kayıt sırasında hata oluştu.',
      );
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      await onClear(workDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Temizleme başarısız.');
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-sheet-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/40 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="safe-pb flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-[#E7E5E0] bg-[#FAF9F6] shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between border-b border-[#E7E5E0] px-5 py-4">
          <div>
            <h2
              id="day-sheet-title"
              className="text-base font-semibold text-[#111827]"
            >
              {formatFullDateTR(workDate)}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                  resolvedDayType === 'holiday'
                    ? 'bg-[#FFFBEB] text-[#B45309]'
                    : 'bg-[#EFECE6] text-[#4B5563]'
                }`}
              >
                {getDayTypeLabel(resolvedDayType)} ·{' '}
                {formatDecimal(preview.appliedMultiplier)}x
              </span>
              {!isWorkDay && (
                <span className="inline-flex items-center rounded-lg bg-[#F3F2EE] px-2 py-0.5 text-[11px] font-medium text-[#6B7280]">
                  Normal Tatil Günü
                </span>
              )}
              {autoHolidayName && isHolidayOverride !== false && (
                <span className="text-[11px] text-[#B45309]">
                  {autoHolidayName}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#EFECE6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="overflow-y-auto px-5 py-4"
        >
          <div className="space-y-4">
            {/* Mesai Girişi */}
            <div className={isFullDayAbsent ? 'opacity-50' : ''}>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="overtime-hours-input"
                  className="text-xs font-medium text-[#6B7280]"
                >
                  {isWorkDay ? 'Fazla Mesai Süresi (Saat)' : 'Çalışılan Mesai Süresi (Saat)'}
                </label>
                {isFullDayAbsent && (
                  <span className="text-[11px] font-medium text-[#E11D48]">
                    Tam gün kesintide mesai eklenemez
                  </span>
                )}
              </div>

              {!isWorkDay && (
                <button
                  type="button"
                  disabled={isFullDayAbsent}
                  onClick={() =>
                    setHoursStr(
                      !isFullDayAbsent &&
                        safeHours === effectiveComp.dailyWorkHours &&
                        hoursStr !== ''
                        ? ''
                        : String(effectiveComp.dailyWorkHours),
                    )
                  }
                  className={`mb-2 min-h-[44px] w-full rounded-xl border text-xs font-semibold transition active:scale-[0.98] ${
                    !isFullDayAbsent &&
                    safeHours === effectiveComp.dailyWorkHours &&
                    hoursStr !== ''
                      ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#E7E5E0] bg-white text-[#111827]'
                  }`}
                >
                  Tam Vardiya ({formatDecimal(effectiveComp.dailyWorkHours)} saat)
                </button>
              )}

              <div className="mb-2.5 grid grid-cols-5 gap-2">
                {QUICK_HOURS.map((h) => {
                  const active =
                    !isFullDayAbsent && safeHours === h && hoursStr !== '';
                  return (
                    <button
                      key={h}
                      type="button"
                      disabled={isFullDayAbsent}
                      onClick={() => setHoursStr(active ? '' : String(h))}
                      className={`min-h-[44px] rounded-xl border text-sm font-medium transition active:scale-95 disabled:cursor-not-allowed ${
                        active
                          ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                          : 'border-[#E7E5E0] bg-white text-[#111827]'
                      }`}
                    >
                      {formatDecimal(h)}s
                    </button>
                  );
                })}
              </div>

              <input
                id="overtime-hours-input"
                type="text"
                inputMode="decimal"
                disabled={isFullDayAbsent}
                value={isFullDayAbsent ? '' : hoursStr}
                onChange={(e) => setHoursStr(e.target.value)}
                placeholder="Örn. 2,5 (0 - 24 saat)"
                className="min-h-[46px] w-full rounded-xl border border-[#E7E5E0] bg-white px-3.5 text-sm text-[#111827] outline-none focus:border-[#111827] disabled:bg-[#F3F2EE]"
              />
            </div>

            {/* Gün Özelinde Katsayı / Resmi Tatil */}
            <div>
              <button
                type="button"
                onClick={() => setShowOverrides((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[#E7E5E0] bg-white px-3.5 text-xs font-medium text-[#111827]"
              >
                <span>Bu güne özel katsayı, ücret veya resmi tatil</span>
                {showOverrides ? (
                  <ChevronUp className="h-4 w-4 text-[#6B7280]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#6B7280]" />
                )}
              </button>

              {showOverrides && (
                <div className="mt-2 space-y-3 rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
                  <div>
                    <span className="mb-1.5 block text-xs text-[#6B7280]">
                      Resmi Tatil Durumu
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { value: null, label: 'Otomatik' },
                        { value: true, label: 'Resmi Tatil' },
                        { value: false, label: 'Normal Gün' },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setIsHolidayOverride(opt.value)}
                          className={`min-h-[44px] rounded-xl border px-2 text-xs font-medium ${
                            isHolidayOverride === opt.value
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="day-custom-mult"
                        className="mb-1 block text-xs text-[#6B7280]"
                      >
                        Özel Katsayı
                      </label>
                      <input
                        id="day-custom-mult"
                        type="text"
                        inputMode="decimal"
                        value={customMultStr}
                        onChange={(e) => setCustomMultStr(e.target.value)}
                        placeholder={`Varsayılan ${formatDecimal(defaultMultiplier)}`}
                        className="min-h-[44px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 text-sm text-[#111827]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="day-custom-rate"
                        className="mb-1 block text-xs text-[#6B7280]"
                      >
                        Özel Saatlik (₺)
                      </label>
                      <input
                        id="day-custom-rate"
                        type="text"
                        inputMode="decimal"
                        value={customRateStr}
                        onChange={(e) => setCustomRateStr(e.target.value)}
                        placeholder={`Varsayılan ${formatDecimal(effectiveComp.hourlyRate)}`}
                        className="min-h-[44px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 text-sm text-[#111827]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Gitmedi / Kesinti */}
            <div>
              <span className="mb-2 block text-xs font-medium text-[#6B7280]">
                İşe Gitmeme / Ücret Kesintisi
              </span>

              {!isPaidBaseDay ? (
                <div className="space-y-2">
                  <p className="rounded-xl border border-[#E7E5E0] bg-white px-3.5 py-2.5 text-xs text-[#6B7280]">
                    Bu gün normal tatil gününüz olduğu için maaş kesintisi
                    gerekmez; işe gittiyseniz yukarıdan mesai saati girebilirsiniz.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'none', label: 'Kesinti Yok' },
                      { id: 'custom', label: 'Özel Kesinti Tutarı' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDeductionType(opt.id as DeductionType)}
                        className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                          deductionType === opt.id
                            ? opt.id === 'none'
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E11D48] bg-[#FFF1F2] text-[#BE123C]'
                            : 'border-[#E7E5E0] bg-white text-[#111827]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'none', label: 'Kesinti Yok (Tam Gün)' },
                    { id: 'full_day', label: 'Tam Gün Kesinti (-1g)' },
                    { id: 'half_day', label: 'Yarım Gün (-0,5g)' },
                    { id: 'custom', label: 'Özel Kesinti Tutarı' },
                  ].map((opt) => {
                    const selected = deductionType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setDeductionType(opt.id as DeductionType);
                          if (opt.id === 'full_day') {
                            setHoursStr('');
                          }
                        }}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition active:scale-[0.98] ${
                          selected
                            ? opt.id === 'none'
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E11D48] bg-[#FFF1F2] text-[#BE123C]'
                            : 'border-[#E7E5E0] bg-white text-[#111827]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {deductionType === 'custom' && (
                <div className="mt-2.5">
                  <label
                    htmlFor="custom-deduction-input"
                    className="mb-1 block text-xs text-[#6B7280]"
                  >
                    Kesinti Tutarı (₺)
                  </label>
                  <input
                    id="custom-deduction-input"
                    type="text"
                    inputMode="decimal"
                    value={customDeductionStr}
                    onChange={(e) => setCustomDeductionStr(e.target.value)}
                    placeholder="Örn. 350"
                    className="min-h-[46px] w-full rounded-xl border border-[#E7E5E0] bg-white px-3.5 text-sm text-[#111827] outline-none focus:border-[#E11D48]"
                  />
                </div>
              )}
            </div>

            {/* Kısa Not */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="day-note-input"
                  className="text-xs font-medium text-[#6B7280]"
                >
                  Kısa Not (İsteğe Bağlı)
                </label>
                <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                  {note.length}/200
                </span>
              </div>
              <input
                id="day-note-input"
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Örn. gece vardiyası, sayım"
                className="min-h-[46px] w-full rounded-xl border border-[#E7E5E0] bg-white px-3.5 text-sm text-[#111827] outline-none focus:border-[#111827]"
              />
            </div>

            {/* Canlı Gün Önizlemesi */}
            <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5 text-xs">
              <p className="font-medium text-[#6B7280]">Gün Özeti Önizleme</p>
              <div className="mt-2 space-y-1.5 tabular-nums">
                {preview.overtimeHours > 0 && (
                  <div className="flex items-center justify-between text-[#047857]">
                    <span>
                      Mesai ({formatDecimal(preview.overtimeHours)}s ×{' '}
                      {formatCurrency(preview.appliedHourlyRate)} ×{' '}
                      {formatDecimal(preview.appliedMultiplier)})
                    </span>
                    <span className="font-semibold">
                      +{formatCurrency(preview.overtimePay)}
                    </span>
                  </div>
                )}
                {preview.deductionAmount > 0 && (
                  <div className="flex items-center justify-between text-[#E11D48]">
                    <span>Ücret Kesintisi</span>
                    <span className="font-semibold">
                      -{formatCurrency(preview.deductionAmount)}
                    </span>
                  </div>
                )}
                {preview.overtimeHours === 0 && preview.deductionAmount === 0 && (
                  <p className="text-[#6B7280]">
                    {isPaidBaseDay
                      ? `Normal tam gün (${formatCurrency(effectiveComp.dailyWage)} yevmiye).`
                      : 'Normal tatil günü (kesinti veya mesai yok).'}
                  </p>
                )}
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#E11D48]"
              >
                {error}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              {existingEntry && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleClear()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-white px-4 text-xs font-medium text-[#6B7280] transition hover:text-[#111827]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Günü Temizle
                </button>
              )}

              <button
                type="submit"
                disabled={saving}
                className="min-h-[48px] flex-1 rounded-xl bg-[#111827] px-4 py-3 text-sm font-medium text-white transition active:scale-[0.98] disabled:opacity-50"
              >
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
