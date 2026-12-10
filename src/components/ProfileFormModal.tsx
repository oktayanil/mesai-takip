import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeDailyWage,
  countPaidBaseDaysInPeriod,
  getPeriodForDate,
  getTodayISO,
  roundCurrency,
} from '../domain/payroll';
import {
  AVATAR_COLORS,
  DEFAULT_WORK_DAYS,
  normalizeWorkDays,
  pinCodeSchema,
  profileInputSchema,
  type Profile,
  type ProfileInput,
  type RestDayPayMode,
} from '../domain/schema';
import {
  formatCurrency,
  formatDecimal,
  getProfileInitial,
  parseLocaleNumber,
} from '../lib/format';
import type { ProfileUpdateInput } from '../storage/db';

const TOTAL_STEPS = 6;
const STEP_LABELS = ['Ad', 'Ücret', 'Saat', 'Günler', 'Mesai', 'Son'] as const;
const QUICK_DAILY_HOURS = [8, 9, 10, 12] as const;
const QUICK_MULTIPLIERS = [1, 1.5, 2] as const;
const WEEKDAY_BUTTONS = [
  { idx: 0, label: 'Pzt' },
  { idx: 1, label: 'Sal' },
  { idx: 2, label: 'Çar' },
  { idx: 3, label: 'Per' },
  { idx: 4, label: 'Cum' },
  { idx: 5, label: 'Cmt' },
  { idx: 6, label: 'Paz' },
] as const;

interface ProfileFormModalProps {
  mode: 'create' | 'edit';
  initialProfile?: Profile;
  todayISO?: string;
  onCreate?: (input: ProfileInput) => Promise<void>;
  onUpdate?: (id: string, patch: ProfileUpdateInput) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
}

export function ProfileFormModal({
  mode,
  initialProfile,
  todayISO: injectedTodayISO,
  onCreate,
  onUpdate,
  onDelete,
  onClose,
}: ProfileFormModalProps) {
  const todayISO = injectedTodayISO ?? getTodayISO();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [avatarColor, setAvatarColor] = useState<string>(
    initialProfile?.avatarColor ?? AVATAR_COLORS[0],
  );

  // Adım 2: Saatlik ücret (+ isteğe bağlı hesaplama yardımcısı)
  const [hourlyRateStr, setHourlyRateStr] = useState(
    initialProfile ? String(initialProfile.hourlyRate) : '',
  );
  const [showRateHelper, setShowRateHelper] = useState(false);
  const [helperMode, setHelperMode] = useState<'daily' | 'monthly'>('daily');
  const [helperAmountStr, setHelperAmountStr] = useState('');
  const [helperDivisorStr, setHelperDivisorStr] = useState('8');

  // Adım 3: Günlük normal çalışma saati
  const [dailyHoursStr, setDailyHoursStr] = useState(
    initialProfile ? String(initialProfile.dailyWorkHours) : '8',
  );

  // Adım 4: Haftalık çalışma günleri ve tatil maaş kuralı
  const [workDays, setWorkDays] = useState<number[]>(
    initialProfile?.workDaysOfWeek
      ? [...initialProfile.workDaysOfWeek]
      : [...DEFAULT_WORK_DAYS],
  );
  const [restDayPayMode, setRestDayPayMode] = useState<RestDayPayMode>(
    initialProfile?.restDayPayMode ?? 'fixed_30_days',
  );

  // Adım 5: Mesai katsayıları
  const [weekdayMultStr, setWeekdayMultStr] = useState(
    initialProfile ? String(initialProfile.weekdayMultiplier) : '1.5',
  );
  const [saturdayMultStr, setSaturdayMultStr] = useState(
    initialProfile ? String(initialProfile.saturdayMultiplier) : '1.5',
  );
  const [sundayMultStr, setSundayMultStr] = useState(
    initialProfile ? String(initialProfile.sundayMultiplier) : '2',
  );
  const [holidayMultStr, setHolidayMultStr] = useState(
    initialProfile ? String(initialProfile.holidayMultiplier) : '2',
  );

  // Adım 6: Kesim günü ve PIN
  const [customCutoffEnabled, setCustomCutoffEnabled] = useState(
    Boolean(initialProfile && initialProfile.cutoffDay !== 1),
  );
  const [cutoffDayStr, setCutoffDayStr] = useState(
    initialProfile ? String(initialProfile.cutoffDay) : '1',
  );
  const [wantPinOnCreate, setWantPinOnCreate] = useState(false);
  const [pinMode, setPinMode] = useState<'keep' | 'set' | 'remove'>(
    mode === 'edit' ? 'keep' : 'set',
  );
  const [pinValue, setPinValue] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsedHourlyRate =
    hourlyRateStr.trim() === '' ? 0 : parseLocaleNumber(hourlyRateStr);
  const safeHourlyRate =
    !Number.isNaN(parsedHourlyRate) && parsedHourlyRate >= 0
      ? parsedHourlyRate
      : 0;

  const parsedDailyHours = parseLocaleNumber(dailyHoursStr);
  const safeDailyHours =
    !Number.isNaN(parsedDailyHours) &&
    parsedDailyHours >= 0.5 &&
    parsedDailyHours <= 24
      ? parsedDailyHours
      : 8;

  const derivedDailyWage = computeDailyWage(safeHourlyRate, safeDailyHours);

  const parsedCutoffPreview = useMemo(() => {
    if (!customCutoffEnabled) return 1;
    const n = Number(cutoffDayStr.trim());
    return Number.isInteger(n) && n >= 1 && n <= 28 ? n : 1;
  }, [customCutoffEnabled, cutoffDayStr]);

  const currentPeriodPreview = useMemo(
    () => getPeriodForDate(todayISO, parsedCutoffPreview),
    [todayISO, parsedCutoffPreview],
  );

  const workdaysCountThisMonth = useMemo(
    () =>
      countPaidBaseDaysInPeriod(currentPeriodPreview, {
        workDaysOfWeek: workDays,
        restDayPayMode: 'workdays_only',
      }),
    [currentPeriodPreview, workDays],
  );

  const allDaysCountThisMonth = currentPeriodPreview.totalDays;

  const toggleWorkDay = (dayIdx: number) => {
    setError(null);
    setWorkDays((prev) => {
      if (prev.includes(dayIdx)) {
        return prev.filter((d) => d !== dayIdx);
      }
      return normalizeWorkDays([...prev, dayIdx]);
    });
  };

  const applyRateHelper = () => {
    setError(null);
    const amount = parseLocaleNumber(helperAmountStr);
    const divisor = parseLocaleNumber(helperDivisorStr);
    if (Number.isNaN(amount) || amount < 0 || Number.isNaN(divisor) || divisor <= 0) {
      setError('Hesaplama için geçerli pozitif sayılar girin.');
      return;
    }
    const computedHourly = roundCurrency(amount / divisor);
    setHourlyRateStr(String(computedHourly));
    if (helperMode === 'daily' && divisor >= 0.5 && divisor <= 24) {
      setDailyHoursStr(String(divisor));
    }
    setShowRateHelper(false);
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 0) {
      if (name.trim().length === 0) return 'Profil adı boş olamaz.';
      if (name.trim().length > 50) return 'Profil adı en fazla 50 karakter olabilir.';
    }
    if (targetStep === 1) {
      const val = hourlyRateStr.trim() === '' ? Number.NaN : parseLocaleNumber(hourlyRateStr);
      if (Number.isNaN(val) || val < 0) {
        return 'Lütfen geçerli bir saatlik ücret girin (0 veya daha büyük).';
      }
    }
    if (targetStep === 2) {
      const val = parseLocaleNumber(dailyHoursStr);
      if (Number.isNaN(val) || val < 0.5 || val > 24) {
        return 'Günlük çalışma saati 0,5 ile 24 arasında olmalıdır.';
      }
    }
    if (targetStep === 3) {
      if (workDays.length === 0) {
        return 'Haftada en az 1 çalışma günü seçmelisiniz.';
      }
    }
    if (targetStep === 4) {
      const mults = [
        parseLocaleNumber(weekdayMultStr),
        parseLocaleNumber(saturdayMultStr),
        parseLocaleNumber(sundayMultStr),
        parseLocaleNumber(holidayMultStr),
      ];
      if (mults.some((m) => Number.isNaN(m) || m < 0 || m > 10)) {
        return 'Tüm mesai katsayıları 0 ile 10 arasında sayısal değer olmalıdır.';
      }
    }
    if (targetStep === 5) {
      const cutoff = customCutoffEnabled ? Number(cutoffDayStr.trim()) : 1;
      if (!Number.isInteger(cutoff) || cutoff < 1 || cutoff > 28) {
        return 'Kesim günü 1 ile 28 arasında olmalıdır.';
      }
      if (mode === 'create' && wantPinOnCreate) {
        const pinCheck = pinCodeSchema.safeParse(pinValue.trim());
        if (!pinCheck.success) {
          return pinCheck.error.issues[0]?.message ?? 'PIN 4 haneli olmalıdır.';
        }
      }
      if (mode === 'edit' && pinMode === 'set') {
        const pinCheck = pinCodeSchema.safeParse(pinValue.trim());
        if (!pinCheck.success) {
          return pinCheck.error.issues[0]?.message ?? 'PIN 4 haneli olmalıdır.';
        }
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
  };

  const handlePrev = () => {
    setError(null);
    if (step === 0) {
      onClose();
    } else {
      setStep((s) => Math.max(0, s - 1));
    }
  };

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);

    for (let s = 0; s < TOTAL_STEPS; s += 1) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }

    const cutoffDay = customCutoffEnabled ? Number(cutoffDayStr.trim()) : 1;
    const baseValidation = profileInputSchema.safeParse({
      name,
      avatarColor,
      hourlyRate: parseLocaleNumber(hourlyRateStr),
      dailyWorkHours: parseLocaleNumber(dailyHoursStr),
      workDaysOfWeek: workDays,
      restDayPayMode,
      weekdayMultiplier: parseLocaleNumber(weekdayMultStr),
      saturdayMultiplier: parseLocaleNumber(saturdayMultStr),
      sundayMultiplier: parseLocaleNumber(sundayMultStr),
      holidayMultiplier: parseLocaleNumber(holidayMultStr),
      cutoffDay,
      pin: mode === 'create' && wantPinOnCreate ? pinValue.trim() : null,
    });

    if (!baseValidation.success) {
      setError(baseValidation.error.issues[0]?.message ?? 'Bilgileri kontrol edin.');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create' && onCreate) {
        await onCreate({
          ...baseValidation.data,
          pin: wantPinOnCreate ? pinValue.trim() : null,
        });
      } else if (mode === 'edit' && initialProfile && onUpdate) {
        await onUpdate(initialProfile.id, {
          name: baseValidation.data.name,
          avatarColor: baseValidation.data.avatarColor,
          hourlyRate: baseValidation.data.hourlyRate,
          dailyWorkHours: baseValidation.data.dailyWorkHours,
          workDaysOfWeek: baseValidation.data.workDaysOfWeek,
          restDayPayMode: baseValidation.data.restDayPayMode,
          weekdayMultiplier: baseValidation.data.weekdayMultiplier,
          saturdayMultiplier: baseValidation.data.saturdayMultiplier,
          sundayMultiplier: baseValidation.data.sundayMultiplier,
          holidayMultiplier: baseValidation.data.holidayMultiplier,
          cutoffDay: baseValidation.data.cutoffDay,
          pinAction: pinMode,
          newPin: pinMode === 'set' ? pinValue.trim() : undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Kaydederken bir sorun oluştu.',
      );
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialProfile || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(initialProfile.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Profil silinirken bir hata oluştu.',
      );
      setSaving(false);
    }
  };

  const renderMultiplierRow = (
    id: string,
    title: string,
    valueStr: string,
    onChange: (val: string) => void,
  ) => {
    const parsed = parseLocaleNumber(valueStr);
    const safeMult = !Number.isNaN(parsed) && parsed >= 0 ? parsed : 0;
    const hourlyPreview = roundCurrency(safeHourlyRate * safeMult);

    return (
      <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="text-sm font-medium text-[#111827]"
          >
            {title}
          </label>
          <span className="rounded-lg bg-[#ECFDF5] px-2 py-0.5 text-xs font-semibold text-[#047857] tabular-nums">
            1 saat = {formatCurrency(hourlyPreview)}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {QUICK_MULTIPLIERS.map((m) => {
            const active = !Number.isNaN(parsed) && parsed === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onChange(String(m))}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition active:scale-95 ${
                  active
                    ? 'border-[#111827] bg-[#111827] text-white'
                    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                }`}
              >
                {formatDecimal(m)}x
              </button>
            );
          })}
          <input
            id={id}
            type="text"
            inputMode="decimal"
            aria-label={`${title} özel katsayı`}
            value={valueStr}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Özel"
            className="min-h-[44px] rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-2 text-center text-xs font-medium text-[#111827] outline-none focus:border-[#111827]"
          />
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-wizard-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/40 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="safe-pb flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-3xl border border-[#E7E5E0] bg-[#FAF9F6] shadow-xl sm:rounded-3xl">
        {/* Üst Başlık ve İlerleme */}
        <div className="border-b border-[#E7E5E0] px-5 pt-4 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-[#6B7280]">
                {mode === 'create' ? 'Yeni Profil Kurulumu' : 'Profili Düzenle'}{' '}
                · Adım {step + 1} / {TOTAL_STEPS}
              </p>
              <h2
                id="profile-wizard-title"
                className="text-base font-semibold text-[#111827]"
              >
                {STEP_LABELS[step]}
              </h2>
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

          {/* İlerleme Çubuğu */}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5E0]">
            <div
              className="h-full rounded-full bg-[#111827] transition-all duration-200"
              style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
            />
          </div>

          {/* Düzenleme modunda hızlı adım sekmeleri */}
          {mode === 'edit' && (
            <div className="mt-3 grid grid-cols-6 gap-1">
              {STEP_LABELS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(idx);
                  }}
                  className={`min-h-[36px] rounded-lg text-[11px] font-medium transition ${
                    step === idx
                      ? 'bg-[#111827] text-white'
                      : 'bg-white text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Adım İçeriği */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step < TOTAL_STEPS - 1) {
              handleNext();
            } else {
              void handleSubmit(e);
            }
          }}
          noValidate
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-5 py-5">
            {/* ADIM 1: Ad ve Renk */}
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    Profilinize hangi adı verelim?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Giriş ekranında kolayca seçebilmek için adınızı yazın ve
                    beğendiğiniz bir renk seçin.
                  </p>
                </div>

                <div className="flex justify-center py-2">
                  <div
                    className="flex h-20 w-20 items-center justify-center rounded-3xl text-3xl font-semibold text-white shadow-sm transition"
                    style={{ backgroundColor: avatarColor }}
                  >
                    {getProfileInitial(name)}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="wizard-name"
                    className="mb-1.5 block text-xs font-medium text-[#6B7280]"
                  >
                    Profil Adı
                  </label>
                  <input
                    id="wizard-name"
                    type="text"
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Örn. Ahmet, Ayşe"
                    maxLength={50}
                    className="min-h-[52px] w-full rounded-2xl border border-[#E7E5E0] bg-white px-4 text-base text-[#111827] outline-none focus:border-[#111827]"
                  />
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-[#6B7280]">
                    Profil Rengi
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    {AVATAR_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Renk ${color}`}
                        aria-pressed={avatarColor === color}
                        onClick={() => setAvatarColor(color)}
                        className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
                          avatarColor === color
                            ? 'ring-2 ring-[#111827] ring-offset-2 ring-offset-[#FAF9F6]'
                            : ''
                        }`}
                      >
                        <span
                          className="h-9 w-9 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ADIM 2: Normal Saatlik Ücret */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    Normal saatlik ücretiniz ne kadar?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Normal çalışma saatinizin ücretini girin. Günlük yevmiye ve
                    fazla mesai ücretleri buradan tutarlı biçimde hesaplanır.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="wizard-hourly-rate"
                    className="mb-1.5 block text-xs font-medium text-[#6B7280]"
                  >
                    Normal Saatlik Ücret (₺ / saat)
                  </label>
                  <input
                    id="wizard-hourly-rate"
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    value={hourlyRateStr}
                    onChange={(e) => setHourlyRateStr(e.target.value)}
                    placeholder="Örn. 150"
                    className="min-h-[54px] w-full rounded-2xl border border-[#E7E5E0] bg-white px-4 text-lg font-semibold text-[#111827] outline-none focus:border-[#111827]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowRateHelper((v) => !v);
                    setError(null);
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E7E5E0] bg-white px-3.5 text-xs font-medium text-[#111827]"
                >
                  <Calculator className="h-4 w-4 text-[#059669]" />
                  Saatlik ücretimi bilmiyorum, maaştan veya yevmiyeden hesapla
                </button>

                {showRateHelper && (
                  <div className="space-y-3 rounded-2xl border border-[#E7E5E0] bg-white p-4">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHelperMode('daily');
                          setHelperDivisorStr(dailyHoursStr || '8');
                        }}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                          helperMode === 'daily'
                            ? 'border-[#111827] bg-[#111827] text-white'
                            : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                        }`}
                      >
                        Günlük Yevmiyeden
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHelperMode('monthly');
                          setHelperDivisorStr(
                            String(roundCurrency(safeDailyHours * 30)),
                          );
                        }}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                          helperMode === 'monthly'
                            ? 'border-[#111827] bg-[#111827] text-white'
                            : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                        }`}
                      >
                        Aylık Maaştan
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="helper-amount"
                          className="mb-1 block text-xs text-[#6B7280]"
                        >
                          {helperMode === 'daily'
                            ? 'Günlük Yevmiye (₺)'
                            : 'Aylık Maaş (₺)'}
                        </label>
                        <input
                          id="helper-amount"
                          type="text"
                          inputMode="decimal"
                          value={helperAmountStr}
                          onChange={(e) => setHelperAmountStr(e.target.value)}
                          placeholder={
                            helperMode === 'daily' ? 'Örn. 1200' : 'Örn. 33750'
                          }
                          className="min-h-[44px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 text-sm text-[#111827]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="helper-divisor"
                          className="mb-1 block text-xs text-[#6B7280]"
                        >
                          {helperMode === 'daily'
                            ? 'Günlük Saat'
                            : 'Aylık Toplam Saat'}
                        </label>
                        <input
                          id="helper-divisor"
                          type="text"
                          inputMode="decimal"
                          value={helperDivisorStr}
                          onChange={(e) => setHelperDivisorStr(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 text-sm text-[#111827]"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={applyRateHelper}
                      className="min-h-[44px] w-full rounded-xl bg-[#059669] text-xs font-semibold text-white"
                    >
                      Saatlik Ücreti Hesapla ve Uygula
                    </button>
                  </div>
                )}

                {mode === 'edit' && (
                  <p className="text-xs text-[#6B7280]">
                    Yeni ücret veya çalışma düzeni aktif dönemden itibaren
                    geçerli olur; önceki ayların kayıtları değişmez.
                  </p>
                )}
              </div>
            )}

            {/* ADIM 3: Günlük Normal Çalışma Saati */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    Normal bir günde kaç saat çalışıyorsunuz?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    1 tam günlük normal kazancınız ve işe gitmediğiniz günlerin
                    kesintisi bu süreye göre hesaplanır.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {QUICK_DAILY_HOURS.map((h) => {
                    const active =
                      !Number.isNaN(parsedDailyHours) && parsedDailyHours === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setDailyHoursStr(String(h))}
                        className={`min-h-[54px] rounded-2xl border text-base font-semibold transition active:scale-[0.98] ${
                          active
                            ? 'border-[#111827] bg-[#111827] text-white'
                            : 'border-[#E7E5E0] bg-white text-[#111827]'
                        }`}
                      >
                        {h} saat
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="wizard-daily-hours"
                    className="mb-1.5 block text-xs font-medium text-[#6B7280]"
                  >
                    Farklı bir saat girmek isterseniz
                  </label>
                  <input
                    id="wizard-daily-hours"
                    type="text"
                    inputMode="decimal"
                    value={dailyHoursStr}
                    onChange={(e) => setDailyHoursStr(e.target.value)}
                    placeholder="Örn. 7,5"
                    className="min-h-[48px] w-full rounded-2xl border border-[#E7E5E0] bg-white px-4 text-sm text-[#111827] outline-none focus:border-[#111827]"
                  />
                </div>

                <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                  <p className="text-xs font-medium text-[#047857]">
                    1 Günlük Normal Yevmiyeniz
                  </p>
                  <p
                    data-testid="wizard-daily-wage-preview"
                    className="mt-1 text-2xl font-semibold text-[#065F46] tabular-nums"
                  >
                    {formatCurrency(derivedDailyWage)}
                  </p>
                  <p className="mt-0.5 text-xs text-[#047857] tabular-nums">
                    {formatCurrency(safeHourlyRate)} × {formatDecimal(safeDailyHours)}{' '}
                    saat
                  </p>
                </div>
              </div>
            )}

            {/* ADIM 4: Haftalık Çalışma Günleri ve Tatil Maaş Kuralı */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    Haftada normalde hangi günler çalışıyorsunuz?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Hazır seçeneklerden birine dokunun veya çalıştığınız günleri
                    tek tek işaretleyin.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: '5 gün', sub: 'Pzt–Cum', days: [0, 1, 2, 3, 4] },
                    {
                      label: '6 gün',
                      sub: 'Pzt–Cmt',
                      days: [0, 1, 2, 3, 4, 5],
                    },
                    {
                      label: '7 gün',
                      sub: 'Her gün',
                      days: [0, 1, 2, 3, 4, 5, 6],
                    },
                  ].map((preset) => {
                    const active =
                      workDays.length === preset.days.length &&
                      preset.days.every((d) => workDays.includes(d));
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setWorkDays([...preset.days])}
                        className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border p-2 transition active:scale-95 ${
                          active
                            ? 'border-[#111827] bg-[#111827] text-white'
                            : 'border-[#E7E5E0] bg-white text-[#111827]'
                        }`}
                      >
                        <span className="text-sm font-semibold">
                          {preset.label}
                        </span>
                        <span
                          className={`text-[11px] ${
                            active ? 'text-[#D1D5DB]' : 'text-[#6B7280]'
                          }`}
                        >
                          {preset.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_BUTTONS.map((day) => {
                    const selected = workDays.includes(day.idx);
                    return (
                      <button
                        key={day.label}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleWorkDay(day.idx)}
                        className={`flex min-h-[46px] items-center justify-center rounded-xl border text-xs font-semibold transition active:scale-95 ${
                          selected
                            ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                            : 'border-[#E7E5E0] bg-white text-[#9CA3AF]'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5 pt-1">
                  <p className="text-xs font-semibold text-[#111827]">
                    Aylık temel maaş hangi gün sayısına göre hesaplansın?
                  </p>

                  <button
                    type="button"
                    onClick={() => setRestDayPayMode('fixed_30_days')}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      restDayPayMode === 'fixed_30_days'
                        ? 'border-[#111827] bg-white ring-1 ring-[#111827]'
                        : 'border-[#E7E5E0] bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        Her ay sabit 30 gün
                      </span>
                      <span className="text-xs font-semibold text-[#059669] tabular-nums">
                        30 gün = {formatCurrency(30 * derivedDailyWage)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      28, 30 veya 31 gün farkı olmadan her ay sabit 30 gün
                      üzerinden hesaplanır; gidilmeyen günler kesilir.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRestDayPayMode('all_days')}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      restDayPayMode === 'all_days'
                        ? 'border-[#111827] bg-white ring-1 ring-[#111827]'
                        : 'border-[#E7E5E0] bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        Gerçek gün sayısı (gün farkı dahil)
                      </span>
                      <span className="text-xs font-semibold text-[#059669] tabular-nums">
                        {allDaysCountThisMonth} gün ={' '}
                        {formatCurrency(allDaysCountThisMonth * derivedDailyWage)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Ayın kaç gün çektiğine göre (28, 29, 30 veya 31 gün)
                      hesaplanır; tatil gününde çalışılırsa mesai eklenir.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRestDayPayMode('workdays_only')}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      restDayPayMode === 'workdays_only'
                        ? 'border-[#111827] bg-white ring-1 ring-[#111827]'
                        : 'border-[#E7E5E0] bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        Sadece çalışma günleri
                      </span>
                      <span className="text-xs font-semibold text-[#059669] tabular-nums">
                        {workdaysCountThisMonth} iş günü ={' '}
                        {formatCurrency(workdaysCountThisMonth * derivedDailyWage)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Yalnızca seçtiğiniz haftalık iş günleri maaşa eklenir;
                      tatil gününde işe giderseniz mesai olarak hesaplanır.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* ADIM 5: Fazla Mesai Katsayıları */}
            {step === 4 && (
              <div className="space-y-3.5">
                <div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    Fazla mesai saat ücreti nasıl çarpılsın?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Her gün türü için mesai katsayısını seçin. Normal saatlik
                    ücretiniz ({formatCurrency(safeHourlyRate)}) üzerinden 1
                    saatlik mesai karşılığı anında gösterilir.
                  </p>
                </div>

                {renderMultiplierRow(
                  'mult-weekday',
                  'Hafta İçi Mesai',
                  weekdayMultStr,
                  setWeekdayMultStr,
                )}
                {renderMultiplierRow(
                  'mult-saturday',
                  'Cumartesi Mesai',
                  saturdayMultStr,
                  setSaturdayMultStr,
                )}
                {renderMultiplierRow(
                  'mult-sunday',
                  'Pazar Mesai',
                  sundayMultStr,
                  setSundayMultStr,
                )}
                {renderMultiplierRow(
                  'mult-holiday',
                  'Resmi Tatil Mesai',
                  holidayMultStr,
                  setHolidayMultStr,
                )}
              </div>
            )}

            {/* ADIM 6: Maaş Kesim Günü, İsteğe Bağlı PIN ve Özet */}
            {step === 5 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    Maaş günü ve güvenlik
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Maaş döneminizin başlangıç gününü ve isterseniz 4 haneli
                    giriş şifresini belirleyin.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4">
                  <span className="mb-2 block text-xs font-semibold text-[#111827]">
                    Maaş döneminiz ayın kaçında başlıyor?
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomCutoffEnabled(false);
                        setCutoffDayStr('1');
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                        !customCutoffEnabled
                          ? 'border-[#111827] bg-[#111827] text-white'
                          : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                      }`}
                    >
                      Ayın 1&apos;i (Standart)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomCutoffEnabled(true)}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                        customCutoffEnabled
                          ? 'border-[#111827] bg-[#111827] text-white'
                          : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                      }`}
                    >
                      Başka Bir Gün
                    </button>
                  </div>

                  {customCutoffEnabled && (
                    <div className="mt-3">
                      <label
                        htmlFor="wizard-cutoff"
                        className="mb-1 block text-xs text-[#6B7280]"
                      >
                        Maaş Kesim Günü (1-28)
                      </label>
                      <input
                        id="wizard-cutoff"
                        type="number"
                        min={1}
                        max={28}
                        value={cutoffDayStr}
                        onChange={(e) => setCutoffDayStr(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 text-sm text-[#111827]"
                      />
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4">
                  <span className="mb-2 block text-xs font-semibold text-[#111827]">
                    4 Haneli PIN Koruması (İsteğe Bağlı)
                  </span>

                  {mode === 'create' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setWantPinOnCreate(false);
                            setPinValue('');
                          }}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                            !wantPinOnCreate
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                          }`}
                        >
                          Şifresiz Açılsın
                        </button>
                        <button
                          type="button"
                          onClick={() => setWantPinOnCreate(true)}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                            wantPinOnCreate
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                          }`}
                        >
                          4 Haneli PIN Koy
                        </button>
                      </div>

                      {wantPinOnCreate && (
                        <input
                          id="wizard-pin"
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          aria-label="4 haneli PIN kodu"
                          value={pinValue}
                          onChange={(e) =>
                            setPinValue(
                              e.target.value.replace(/\D/g, '').slice(0, 4),
                            )
                          }
                          placeholder="4 haneli rakam girin"
                          className="min-h-[46px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 text-center text-base tracking-[0.4em] text-[#111827]"
                        />
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPinMode('keep');
                            setPinValue('');
                          }}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                            pinMode === 'keep'
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                          }`}
                        >
                          Mevcut ({initialProfile?.pinHash ? 'PIN Var' : 'PIN Yok'})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPinMode('set')}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                            pinMode === 'set'
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#111827]'
                          }`}
                        >
                          Yeni PIN Belirle
                        </button>
                        {initialProfile?.pinHash && (
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode('remove');
                              setPinValue('');
                            }}
                            className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                              pinMode === 'remove'
                                ? 'border-[#E11D48] bg-[#E11D48] text-white'
                                : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#E11D48]'
                            }`}
                          >
                            PIN&apos;i Kaldır
                          </button>
                        )}
                      </div>

                      {pinMode === 'set' && (
                        <input
                          id="wizard-pin"
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          aria-label="Yeni 4 haneli PIN kodu"
                          value={pinValue}
                          onChange={(e) =>
                            setPinValue(
                              e.target.value.replace(/\D/g, '').slice(0, 4),
                            )
                          }
                          placeholder="Yeni 4 haneli PIN"
                          className="min-h-[46px] w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 text-center text-base tracking-[0.4em] text-[#111827]"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Kurulum Özeti */}
                <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4 text-xs">
                  <p className="font-semibold text-[#111827]">Formül Özeti</p>
                  <ul className="mt-2 space-y-1 text-[#6B7280] tabular-nums">
                    <li>
                      • Normal saatlik:{' '}
                      <strong className="text-[#111827]">
                        {formatCurrency(safeHourlyRate)}
                      </strong>{' '}
                      · Günde{' '}
                      <strong className="text-[#111827]">
                        {formatDecimal(safeDailyHours)} saat
                      </strong>{' '}
                      ({formatCurrency(derivedDailyWage)}/gün)
                    </li>
                    <li>
                      • Haftada{' '}
                      <strong className="text-[#111827]">
                        {workDays.length} gün
                      </strong>{' '}
                      ·{' '}
                      {restDayPayMode === 'fixed_30_days'
                        ? 'Her ay sabit 30 gün üzerinden hesaplanır'
                        : restDayPayMode === 'all_days'
                          ? 'Gerçek ay gün sayısına göre (28-31 gün) hesaplanır'
                          : 'Sadece çalışma günleri maaşa sayılır'}
                    </li>
                    <li>
                      • Katsayılar: Hafta içi {weekdayMultStr}x · Cmt{' '}
                      {saturdayMultStr}x · Paz {sundayMultStr}x · Tatil{' '}
                      {holidayMultStr}x
                    </li>
                  </ul>
                </div>

                {mode === 'edit' && onDelete && (
                  <div className="border-t border-[#E7E5E0] pt-3">
                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-xs font-medium text-[#E11D48]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Profili Sil
                      </button>
                    ) : (
                      <div className="space-y-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3">
                        <p className="text-xs font-medium text-[#9F1239]">
                          Bu profil ve tüm mesai/kesinti kayıtları kalıcı olarak
                          silinecek. Emin misiniz?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="min-h-[44px] rounded-xl border border-[#E7E5E0] bg-white text-xs font-medium text-[#111827]"
                          >
                            Vazgeç
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleDelete()}
                            className="min-h-[44px] rounded-xl bg-[#E11D48] text-xs font-medium text-white"
                          >
                            Evet, Sil
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#E11D48]"
              >
                {error}
              </p>
            )}
          </div>

          {/* Alt Sabit İleri / Geri Çubuğu */}
          <div className="flex items-center gap-2.5 border-t border-[#E7E5E0] bg-[#FAF9F6] px-5 py-3.5">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-white px-4 text-sm font-medium text-[#111827] transition active:scale-[0.98]"
            >
              {step > 0 && <ArrowLeft className="h-4 w-4" aria-hidden="true" />}
              {step === 0 ? 'İptal' : 'Geri'}
            </button>

            {step < TOTAL_STEPS - 1 ? (
              <button
                type="submit"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-4 text-sm font-medium text-white transition active:scale-[0.98]"
              >
                Devam Et
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {saving
                  ? 'Kaydediliyor...'
                  : mode === 'create'
                    ? 'Profili Oluştur ve Başla'
                    : 'Değişiklikleri Kaydet'}
              </button>
            )}

            {mode === 'edit' && step < TOTAL_STEPS - 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSubmit()}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#059669] px-3.5 text-xs font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
              >
                Kaydet
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
