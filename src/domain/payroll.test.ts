import { describe, expect, it } from 'vitest';
import {
  buildPeriodHistory,
  calculatePeriodSummary,
  computeDailyWage,
  computeWorkEntryValues,
  countPaidBaseDaysInPeriod,
  getEffectiveCompensation,
  getPeriodForDate,
  isEmptyWorkEntry,
  resolveDayType,
  shiftPeriod,
} from './payroll';
import type { Profile, WageHistoryRecord, WorkEntry } from './schema';

const fiveDayProfile: Profile = {
  id: 'p1',
  name: 'Ahmet',
  avatarColor: '#0F766E',
  pinHash: null,
  hourlyRate: 150,
  dailyWorkHours: 8,
  dailyWage: 1200,
  workDaysOfWeek: [0, 1, 2, 3, 4], // Pzt-Cum
  restDayPayMode: 'workdays_only',
  weekdayMultiplier: 1.5,
  saturdayMultiplier: 1.5,
  sundayMultiplier: 2,
  holidayMultiplier: 2,
  cutoffDay: 1,
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
};

const fiveDayHistory: WageHistoryRecord[] = [
  {
    id: 'wh1',
    profileId: 'p1',
    effectiveFrom: '1970-01-01',
    hourlyRate: 150,
    dailyWorkHours: 8,
    dailyWage: 1200,
    workDaysOfWeek: [0, 1, 2, 3, 4],
    restDayPayMode: 'workdays_only',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

describe('Özel maaş kesim gününe göre dönem aralığı', () => {
  it('kesim günü 1 olduğunda standart takvim ayını hesaplar', () => {
    const period = getPeriodForDate('2026-12-10', 1);
    expect(period.startDate).toBe('2026-12-01');
    expect(period.endDate).toBe('2026-12-31');
    expect(period.totalDays).toBe(31);
    expect(period.label).toBe('Aralık 2026');
  });

  it('kesim günü 15 olduğunda ayın 15inden öncesini bir önceki aydan başlatır', () => {
    const period = getPeriodForDate('2026-12-10', 15);
    expect(period.startDate).toBe('2026-11-15');
    expect(period.endDate).toBe('2026-12-14');
    expect(period.totalDays).toBe(30);
  });

  it('kesim gününde yeni döneme geçer ve yıl sınırını doğru yönetir', () => {
    const period = getPeriodForDate('2026-12-15', 15);
    expect(period.startDate).toBe('2026-12-15');
    expect(period.endDate).toBe('2027-01-14');
    expect(period.totalDays).toBe(31);
  });

  it('önceki ve sonraki dönem geçişlerini doğru kaydırır', () => {
    const prev = shiftPeriod('2026-12-15', 15, -1);
    expect(prev.startDate).toBe('2026-11-15');
    expect(prev.endDate).toBe('2026-12-14');

    const next = shiftPeriod('2026-12-15', 15, 1);
    expect(next.startDate).toBe('2027-01-15');
    expect(next.endDate).toBe('2027-02-14');
  });
});

describe('Saatlik ücret, günlük saat, katsayı ve kesinti formülü', () => {
  it('saatlik ücret × günlük çalışma saatinden günlük yevmiyeyi türetir', () => {
    expect(computeDailyWage(150, 8)).toBe(1200);
    expect(computeDailyWage(175.5, 9)).toBe(1579.5);
  });

  it('hafta içi, Cumartesi, Pazar ve resmi tatil türlerini doğru belirler', () => {
    expect(resolveDayType('2026-12-09', null)).toBe('weekday');
    expect(resolveDayType('2026-12-12', null)).toBe('saturday');
    expect(resolveDayType('2026-12-13', null)).toBe('sunday');
    expect(resolveDayType('2026-10-29', null)).toBe('holiday');
    expect(resolveDayType('2026-12-09', true)).toBe('holiday');
    expect(resolveDayType('2026-10-29', false)).toBe('weekday');
  });

  it('hafta içi ve Pazar mesaisini saatlik ücret × katsayı üzerinden hesaplar', () => {
    const comp = getEffectiveCompensation(
      '2026-12-09',
      fiveDayHistory,
      fiveDayProfile,
    );
    const wednesday = computeWorkEntryValues(
      fiveDayProfile,
      '2026-12-09',
      { overtimeHours: 2 },
      comp,
    );
    expect(wednesday.appliedHourlyRate).toBe(150);
    expect(wednesday.appliedMultiplier).toBe(1.5);
    expect(wednesday.overtimePay).toBe(450);

    const sunday = computeWorkEntryValues(
      fiveDayProfile,
      '2026-12-13',
      { overtimeHours: 8 },
      comp,
    );
    expect(sunday.dayType).toBe('sunday');
    expect(sunday.appliedMultiplier).toBe(2);
    expect(sunday.overtimePay).toBe(2400);
  });

  it('tam gün kesintide mesaiyi sıfırlar ve 1 günlük yevmiye keser', () => {
    const comp = getEffectiveCompensation(
      '2026-12-14',
      fiveDayHistory,
      fiveDayProfile,
    );
    const absent = computeWorkEntryValues(
      fiveDayProfile,
      '2026-12-14',
      { overtimeHours: 4, deductionType: 'full_day' },
      comp,
    );
    expect(absent.overtimeHours).toBe(0);
    expect(absent.overtimePay).toBe(0);
    expect(absent.deductionDays).toBe(1);
    expect(absent.deductionAmount).toBe(1200);

    const empty = computeWorkEntryValues(fiveDayProfile, '2026-12-14', {}, comp);
    expect(isEmptyWorkEntry(empty)).toBe(true);
  });
});

describe('Uyarlanabilir çalışma düzenine göre dönem hak ediş hesabı', () => {
  it('her ay sabit 30 gün kuralında 28, 30 ve 31 günlük ayların tamamını sabit 30 gün üzerinden hesaplar', () => {
    const fixed30Profile: Profile = {
      ...fiveDayProfile,
      hourlyRate: 125,
      dailyWorkHours: 8,
      dailyWage: 1000,
      restDayPayMode: 'fixed_30_days',
    };
    const fixed30History: WageHistoryRecord[] = [
      {
        ...fiveDayHistory[0],
        hourlyRate: 125,
        dailyWorkHours: 8,
        dailyWage: 1000,
        restDayPayMode: 'fixed_30_days',
      },
    ];

    const febPeriod = getPeriodForDate('2026-02-10', 1); // 28 gün
    const decPeriod = getPeriodForDate('2026-12-10', 1); // 31 gün

    expect(countPaidBaseDaysInPeriod(febPeriod, fixed30Profile)).toBe(30);
    expect(countPaidBaseDaysInPeriod(decPeriod, fixed30Profile)).toBe(30);

    const febSummary = calculatePeriodSummary(
      fixed30Profile,
      febPeriod,
      fixed30History,
      [],
    );
    const decSummary = calculatePeriodSummary(
      fixed30Profile,
      decPeriod,
      fixed30History,
      [
        {
          id: 'e-abs',
          profileId: 'p1',
          workDate: '2026-12-11',
          overtimeHours: 0,
          dayType: 'weekday',
          isHolidayOverride: null,
          appliedHourlyRate: 125,
          appliedMultiplier: 1.5,
          overtimePay: 0,
          deductionType: 'full_day',
          deductionDays: 1,
          deductionAmount: 1000,
          note: null,
          createdAt: '2026-12-11T18:00:00.000Z',
          updatedAt: '2026-12-11T18:00:00.000Z',
        },
        {
          id: 'e-ot',
          profileId: 'p1',
          workDate: '2026-12-12',
          overtimeHours: 2,
          dayType: 'saturday',
          isHolidayOverride: null,
          appliedHourlyRate: 125,
          appliedMultiplier: 1.5,
          overtimePay: 375,
          deductionType: 'none',
          deductionDays: 0,
          deductionAmount: 0,
          note: null,
          createdAt: '2026-12-12T18:00:00.000Z',
          updatedAt: '2026-12-12T18:00:00.000Z',
        },
      ],
    );

    expect(febSummary.baseDayCount).toBe(30);
    expect(febSummary.grossBaseWage).toBe(30000);
    expect(febSummary.grandTotal).toBe(30000);

    expect(decSummary.baseDayCount).toBe(30);
    expect(decSummary.grossBaseWage).toBe(30000);
    expect(decSummary.workedDays).toBe(29);
    expect(decSummary.netBaseWage).toBe(29000);
    expect(decSummary.totalDeductionAmount).toBe(1000);
    expect(decSummary.totalOvertimePay).toBe(375);
    expect(decSummary.grandTotal).toBe(29375);
  });

  it('sadece çalışma günleri (haftada 5 gün) kuralıyla yalnızca iş günlerini maaşa sayar', () => {
    const decPeriod = getPeriodForDate('2026-12-10', 1); // Aralık 2026: 23 iş günü (Pzt-Cum)
    expect(countPaidBaseDaysInPeriod(decPeriod, fiveDayProfile)).toBe(23);

    const entries: WorkEntry[] = [
      {
        id: 'e1',
        profileId: 'p1',
        workDate: '2026-12-12', // Cumartesi (tatil günü mesai)
        overtimeHours: 8,
        dayType: 'saturday',
        isHolidayOverride: null,
        appliedHourlyRate: 150,
        appliedMultiplier: 1.5,
        overtimePay: 1800,
        deductionType: 'none',
        deductionDays: 0,
        deductionAmount: 0,
        note: 'hafta sonu vardiyası',
        createdAt: '2026-12-12T18:00:00.000Z',
        updatedAt: '2026-12-12T18:00:00.000Z',
      },
    ];

    const summary = calculatePeriodSummary(
      fiveDayProfile,
      decPeriod,
      fiveDayHistory,
      entries,
    );
    expect(summary.baseDayCount).toBe(23);
    expect(summary.workedDays).toBe(23);
    expect(summary.grossBaseWage).toBe(27600); // 23 × 1200
    expect(summary.totalOvertimePay).toBe(1800);
    expect(summary.grandTotal).toBe(29400);
  });

  it('tüm ay dahil (hafta tatili ücretli) kuralında tüm günleri sayar ve kesintileri düşer', () => {
    const allDaysProfile: Profile = {
      ...fiveDayProfile,
      hourlyRate: 125,
      dailyWorkHours: 8,
      dailyWage: 1000,
      restDayPayMode: 'all_days',
    };
    const allDaysHistory: WageHistoryRecord[] = [
      {
        ...fiveDayHistory[0],
        hourlyRate: 125,
        dailyWorkHours: 8,
        dailyWage: 1000,
        restDayPayMode: 'all_days',
      },
    ];
    const novPeriod = getPeriodForDate('2026-11-10', 1); // 30 gün

    const entries: WorkEntry[] = [
      {
        id: 'e1',
        profileId: 'p1',
        workDate: '2026-11-05',
        overtimeHours: 0,
        dayType: 'weekday',
        isHolidayOverride: null,
        appliedHourlyRate: 125,
        appliedMultiplier: 1.5,
        overtimePay: 0,
        deductionType: 'full_day',
        deductionDays: 1,
        deductionAmount: 1000,
        note: null,
        createdAt: '2026-11-05T18:00:00.000Z',
        updatedAt: '2026-11-05T18:00:00.000Z',
      },
      {
        id: 'e2',
        profileId: 'p1',
        workDate: '2026-11-06',
        overtimeHours: 0,
        dayType: 'weekday',
        isHolidayOverride: null,
        appliedHourlyRate: 125,
        appliedMultiplier: 1.5,
        overtimePay: 0,
        deductionType: 'half_day',
        deductionDays: 0.5,
        deductionAmount: 500,
        note: null,
        createdAt: '2026-11-06T18:00:00.000Z',
        updatedAt: '2026-11-06T18:00:00.000Z',
      },
      {
        id: 'e3',
        profileId: 'p1',
        workDate: '2026-11-08',
        overtimeHours: 4,
        dayType: 'sunday',
        isHolidayOverride: null,
        appliedHourlyRate: 125,
        appliedMultiplier: 2,
        overtimePay: 1000,
        deductionType: 'none',
        deductionDays: 0,
        deductionAmount: 0,
        note: null,
        createdAt: '2026-11-08T18:00:00.000Z',
        updatedAt: '2026-11-08T18:00:00.000Z',
      },
    ];

    const summary = calculatePeriodSummary(
      allDaysProfile,
      novPeriod,
      allDaysHistory,
      entries,
    );
    expect(summary.baseDayCount).toBe(30);
    expect(summary.workedDays).toBe(28.5);
    expect(summary.netBaseWage).toBe(28500);
    expect(summary.totalDeductionAmount).toBe(1500);
    expect(summary.totalOvertimePay).toBe(1000);
    expect(summary.grandTotal).toBe(29500);
  });

  it('iş değişikliği veya zam sonrasında geçmiş ayın eski çalışma düzenini ve ücretini korur', () => {
    // Kasım: 6 gün (Pzt-Cmt, 25 iş günü), 150 TL × 8s = 1200 TL
    // Aralık: yeni iş yeri -> 5 gün (Pzt-Cum, 23 iş günü), 200 TL × 9s = 1800 TL
    const newJobProfile: Profile = {
      ...fiveDayProfile,
      hourlyRate: 200,
      dailyWorkHours: 9,
      dailyWage: 1800,
      workDaysOfWeek: [0, 1, 2, 3, 4],
      restDayPayMode: 'workdays_only',
    };
    const jobChangeHistory: WageHistoryRecord[] = [
      {
        id: 'wh1',
        profileId: 'p1',
        effectiveFrom: '1970-01-01',
        hourlyRate: 150,
        dailyWorkHours: 8,
        dailyWage: 1200,
        workDaysOfWeek: [0, 1, 2, 3, 4, 5], // 6 gün
        restDayPayMode: 'workdays_only',
        createdAt: '2026-11-01T08:00:00.000Z',
      },
      {
        id: 'wh2',
        profileId: 'p1',
        effectiveFrom: '2026-12-01',
        hourlyRate: 200,
        dailyWorkHours: 9,
        dailyWage: 1800,
        workDaysOfWeek: [0, 1, 2, 3, 4], // 5 gün
        restDayPayMode: 'workdays_only',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
    ];

    const novPeriod = getPeriodForDate('2026-11-15', 1); // 25 Pzt-Cmt günü
    const decPeriod = getPeriodForDate('2026-12-10', 1); // 23 Pzt-Cum günü

    const novSummary = calculatePeriodSummary(
      newJobProfile,
      novPeriod,
      jobChangeHistory,
      [],
    );
    const decSummary = calculatePeriodSummary(
      newJobProfile,
      decPeriod,
      jobChangeHistory,
      [],
    );

    expect(novSummary.baseDayCount).toBe(25);
    expect(novSummary.grossBaseWage).toBe(30000); // 25 × 1200
    expect(decSummary.baseDayCount).toBe(23);
    expect(decSummary.grossBaseWage).toBe(41400); // 23 × 1800

    const history = buildPeriodHistory(
      newJobProfile,
      jobChangeHistory,
      [],
      '2026-12-10',
    );
    expect(history).toHaveLength(2);
    expect(history[0].period.label).toBe('Aralık 2026');
    expect(history[1].period.label).toBe('Kasım 2026');
  });
});
