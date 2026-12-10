import { z } from 'zod';

export const AVATAR_COLORS = [
  '#0F766E',
  '#1D4ED8',
  '#B45309',
  '#7C3AED',
  '#BE123C',
  '#334155',
] as const;

export const DEFAULT_WORK_DAYS: number[] = [0, 1, 2, 3, 4];

export const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidISODate(value: string): boolean {
  if (!DATE_ISO_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function normalizeWorkDays(days: readonly number[]): number[] {
  return Array.from(new Set(days)).sort((a, b) => a - b);
}

export const dateStringSchema = z
  .string()
  .refine(isValidISODate, 'Geçerli bir tarih (YYYY-AA-GG) giriniz.');

export const pinCodeSchema = z
  .string()
  .regex(/^\d{4}$/, 'PIN kodu 4 haneli rakamlardan oluşmalıdır.');

export const dayTypeSchema = z.enum(['weekday', 'saturday', 'sunday', 'holiday']);
export type DayType = z.infer<typeof dayTypeSchema>;

export const deductionTypeSchema = z.enum(['none', 'full_day', 'half_day', 'custom']);
export type DeductionType = z.infer<typeof deductionTypeSchema>;

export const restDayPayModeSchema = z.enum([
  'fixed_30_days',
  'all_days',
  'workdays_only',
]);
export type RestDayPayMode = z.infer<typeof restDayPayModeSchema>;

export const workDaysOfWeekSchema = z
  .array(z.number().int().min(0).max(6))
  .transform(normalizeWorkDays)
  .refine((arr) => arr.length >= 1, 'Haftada en az 1 çalışma günü seçmelisiniz.');

export const profileSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, 'Profil adı boş olamaz.')
    .max(50, 'Profil adı en fazla 50 karakter olabilir.'),
  avatarColor: z.string().min(1),
  pinHash: z.string().nullable(),
  hourlyRate: z.number().finite().min(0, 'Saatlik ücret negatif olamaz.'),
  dailyWorkHours: z
    .number()
    .finite()
    .min(0.5, 'Günlük çalışma saati en az 0,5 saat olmalıdır.')
    .max(24, 'Günlük çalışma saati en fazla 24 saat olabilir.'),
  dailyWage: z.number().finite().min(0, 'Günlük yevmiye negatif olamaz.'),
  workDaysOfWeek: workDaysOfWeekSchema,
  restDayPayMode: restDayPayModeSchema,
  weekdayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.'),
  saturdayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.'),
  sundayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.'),
  holidayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.'),
  cutoffDay: z
    .number()
    .int('Kesim günü tam sayı olmalıdır.')
    .min(1, 'Kesim günü 1 ile 28 arasında olmalıdır.')
    .max(28, 'Kesim günü 1 ile 28 arasında olmalıdır.'),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type Profile = z.infer<typeof profileSchema>;

export const profileInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Profil adı boş olamaz.')
    .max(50, 'Profil adı en fazla 50 karakter olabilir.'),
  avatarColor: z.string().min(1).default(AVATAR_COLORS[0]),
  pin: z.union([pinCodeSchema, z.literal(''), z.null()]).optional(),
  hourlyRate: z.number().finite().min(0, 'Saatlik ücret negatif olamaz.'),
  dailyWorkHours: z
    .number()
    .finite()
    .min(0.5, 'Günlük çalışma saati en az 0,5 saat olmalıdır.')
    .max(24, 'Günlük çalışma saati en fazla 24 saat olabilir.')
    .default(8),
  workDaysOfWeek: workDaysOfWeekSchema.default(DEFAULT_WORK_DAYS),
  restDayPayMode: restDayPayModeSchema.default('fixed_30_days'),
  weekdayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.')
    .default(1.5),
  saturdayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.')
    .default(1.5),
  sundayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.')
    .default(2),
  holidayMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.')
    .default(2),
  cutoffDay: z
    .number()
    .int('Kesim günü tam sayı olmalıdır.')
    .min(1, 'Kesim günü 1 ile 28 arasında olmalıdır.')
    .max(28, 'Kesim günü 1 ile 28 arasında olmalıdır.')
    .default(1),
});

export type ProfileInput = z.input<typeof profileInputSchema>;

export const wageHistorySchema = z.object({
  id: z.string().min(1),
  profileId: z.string().min(1),
  effectiveFrom: dateStringSchema,
  hourlyRate: z.number().finite().min(0),
  dailyWorkHours: z.number().finite().min(0.5).max(24),
  dailyWage: z.number().finite().min(0),
  workDaysOfWeek: workDaysOfWeekSchema,
  restDayPayMode: restDayPayModeSchema,
  createdAt: z.string().min(1),
});

export type WageHistoryRecord = z.infer<typeof wageHistorySchema>;

export const workEntrySchema = z.object({
  id: z.string().min(1),
  profileId: z.string().min(1),
  workDate: dateStringSchema,
  overtimeHours: z
    .number()
    .finite()
    .min(0, 'Mesai saati 0 ile 24 arasında olmalıdır.')
    .max(24, 'Mesai saati 0 ile 24 arasında olmalıdır.'),
  dayType: dayTypeSchema,
  isHolidayOverride: z.boolean().nullable(),
  appliedHourlyRate: z.number().finite().min(0),
  appliedMultiplier: z.number().finite().min(0).max(10),
  overtimePay: z.number().finite().min(0),
  deductionType: deductionTypeSchema,
  deductionDays: z.number().finite().min(0).max(1),
  deductionAmount: z.number().finite().min(0),
  note: z
    .string()
    .max(200, 'Not en fazla 200 karakter olabilir.')
    .nullable(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type WorkEntry = z.infer<typeof workEntrySchema>;

export const workEntryInputSchema = z.object({
  overtimeHours: z
    .number()
    .finite()
    .min(0, 'Mesai saati 0 ile 24 arasında olmalıdır.')
    .max(24, 'Mesai saati 0 ile 24 arasında olmalıdır.')
    .default(0),
  isHolidayOverride: z.boolean().nullable().default(null),
  customHourlyRate: z
    .number()
    .finite()
    .min(0, 'Saatlik ücret negatif olamaz.')
    .nullable()
    .optional(),
  customMultiplier: z
    .number()
    .finite()
    .min(0, 'Katsayı negatif olamaz.')
    .max(10, 'Katsayı en fazla 10 olabilir.')
    .nullable()
    .optional(),
  deductionType: deductionTypeSchema.default('none'),
  customDeductionAmount: z
    .number()
    .finite()
    .min(0, 'Kesinti tutarı negatif olamaz.')
    .nullable()
    .optional(),
  note: z
    .string()
    .trim()
    .max(200, 'Not en fazla 200 karakter olabilir.')
    .nullable()
    .optional(),
});

export type WorkEntryInput = z.input<typeof workEntryInputSchema>;

export interface CompensationSnapshot {
  hourlyRate: number;
  dailyWorkHours: number;
  dailyWage: number;
  workDaysOfWeek: number[];
  restDayPayMode: RestDayPayMode;
}

export interface PeriodRange {
  startDate: string;
  endDate: string;
  totalDays: number;
  label: string;
}

export interface PeriodSummary {
  period: PeriodRange;
  baseDayCount: number;
  grossBaseWage: number;
  totalDeductionAmount: number;
  totalDeductionDays: number;
  deductionEntryCount: number;
  workedDays: number;
  netBaseWage: number;
  totalOvertimeHours: number;
  overtimeDayCount: number;
  totalOvertimePay: number;
  grandTotal: number;
}

export const backupPayloadSchema = z.object({
  version: z.literal(2),
  app: z.literal('mesai-takip'),
  exportedAt: z.string().min(1),
  data: z.object({
    profiles: z.array(profileSchema),
    wageHistory: z.array(wageHistorySchema),
    workEntries: z.array(workEntrySchema),
  }),
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;

// Eski v1 yedek dosyalarıyla geriye dönük uyumluluk şeması
export const legacyProfileV1Schema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  avatarColor: z.string().min(1),
  pinHash: z.string().nullable(),
  dailyWage: z.number().finite().min(0),
  hourlyOvertimeRate: z.number().finite().min(0),
  weekdayMultiplier: z.number().finite().min(0).max(10),
  saturdayMultiplier: z.number().finite().min(0).max(10),
  sundayMultiplier: z.number().finite().min(0).max(10),
  holidayMultiplier: z.number().finite().min(0).max(10),
  cutoffDay: z.number().int().min(1).max(28),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const legacyWageHistoryV1Schema = z.object({
  id: z.string().min(1),
  profileId: z.string().min(1),
  effectiveFrom: dateStringSchema,
  dailyWage: z.number().finite().min(0),
  createdAt: z.string().min(1),
});

export const legacyBackupV1Schema = z.object({
  version: z.literal(1),
  app: z.literal('mesai-takip'),
  exportedAt: z.string().min(1),
  data: z.object({
    profiles: z.array(legacyProfileV1Schema),
    wageHistory: z.array(legacyWageHistoryV1Schema),
    workEntries: z.array(workEntrySchema),
  }),
});
