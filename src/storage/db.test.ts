import { beforeEach, describe, expect, it } from 'vitest';
import {
  calculatePeriodSummary,
  getPeriodForDate,
} from '../domain/payroll';
import {
  createProfile,
  deleteProfile,
  deleteWorkEntry,
  getProfile,
  getWageHistoryForProfile,
  getWorkEntriesForProfile,
  listProfiles,
  resetDbForTests,
  saveWorkEntry,
  updateProfile,
} from './db';
import { getActiveProfileId, setActiveProfileId, verifyPin } from './pin';

describe('IndexedDB v2 (mesai-db) veri katmanı', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetDbForTests();
  });

  it('saatlik ücretten günlük yevmiyeyi türetir, başlangıç düzen geçmişini ve PIN hashini kaydeder', async () => {
    const created = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
      workDaysOfWeek: [0, 1, 2, 3, 4],
      restDayPayMode: 'workdays_only',
      weekdayMultiplier: 1.5,
      saturdayMultiplier: 1.5,
      sundayMultiplier: 2,
      holidayMultiplier: 2,
      cutoffDay: 15,
      pin: '1234',
    });

    expect(created.name).toBe('Ahmet');
    expect(created.dailyWage).toBe(1200);
    expect(created.pinHash).not.toBeNull();
    expect(await verifyPin('1234', created.pinHash!)).toBe(true);

    const profiles = await listProfiles();
    expect(profiles).toHaveLength(1);

    const history = await getWageHistoryForProfile(created.id);
    expect(history).toHaveLength(1);
    expect(history[0].effectiveFrom).toBe('1970-01-01');
    expect(history[0].dailyWage).toBe(1200);
    expect(history[0].workDaysOfWeek).toEqual([0, 1, 2, 3, 4]);
  });

  it('iş değişikliği veya zam sonrası geçmiş ayın eski çalışma düzeni ve mesai tutarlarını korur', async () => {
    const profile = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
      workDaysOfWeek: [0, 1, 2, 3, 4, 5], // 6 gün
      restDayPayMode: 'workdays_only',
      weekdayMultiplier: 1.5,
      cutoffDay: 1,
    });

    await saveWorkEntry(profile.id, '2026-11-10', {
      overtimeHours: 2,
      note: 'kasım mesaisi',
    });

    const updated = await updateProfile(
      profile.id,
      {
        hourlyRate: 200,
        dailyWorkHours: 9,
        workDaysOfWeek: [0, 1, 2, 3, 4], // yeni iş yeri: 5 gün
      },
      '2026-12-05',
    );

    await saveWorkEntry(updated.id, '2026-12-10', {
      overtimeHours: 2,
    });

    const wageHistory = await getWageHistoryForProfile(updated.id);
    const entries = await getWorkEntriesForProfile(updated.id);

    expect(wageHistory).toHaveLength(2);
    expect(wageHistory[1].effectiveFrom).toBe('2026-12-01');
    expect(wageHistory[1].dailyWage).toBe(1800);
    expect(wageHistory[1].workDaysOfWeek).toEqual([0, 1, 2, 3, 4]);

    const novSummary = calculatePeriodSummary(
      updated,
      getPeriodForDate('2026-11-15', 1),
      wageHistory,
      entries,
    );
    const decSummary = calculatePeriodSummary(
      updated,
      getPeriodForDate('2026-12-10', 1),
      wageHistory,
      entries,
    );

    expect(novSummary.baseDayCount).toBe(25); // 25 iş günü (6 günlük düzen)
    expect(novSummary.grossBaseWage).toBe(30000); // 25 × 1200
    expect(novSummary.totalOvertimePay).toBe(450); // 2 × 150 × 1.5
    expect(decSummary.baseDayCount).toBe(23); // 23 iş günü (5 günlük düzen)
    expect(decSummary.grossBaseWage).toBe(41400); // 23 × 1800
    expect(decSummary.totalOvertimePay).toBe(600); // 2 × 200 × 1.5
  });

  it('tam gün kesintide mevcut mesaiyi sıfırlar ve gün temizlendiğinde kaydı siler', async () => {
    const profile = await createProfile({
      name: 'Ayşe',
      hourlyRate: 120,
      dailyWorkHours: 8,
      weekdayMultiplier: 1.5,
    });

    const overtime = await saveWorkEntry(profile.id, '2026-12-10', {
      overtimeHours: 3,
      note: 'sayım',
    });
    expect(overtime?.overtimePay).toBe(540); // 3 × 120 × 1.5

    const absent = await saveWorkEntry(profile.id, '2026-12-10', {
      overtimeHours: 3,
      deductionType: 'full_day',
    });
    expect(absent?.overtimeHours).toBe(0);
    expect(absent?.overtimePay).toBe(0);
    expect(absent?.deductionDays).toBe(1);
    expect(absent?.deductionAmount).toBe(960); // 120 × 8

    await deleteWorkEntry(profile.id, '2026-12-10');
    expect(await getWorkEntriesForProfile(profile.id)).toHaveLength(0);
  });

  it('profil silindiğinde ilişkili yevmiye geçmişi ve mesai kayıtlarını cascade siler', async () => {
    const profile = await createProfile({
      name: 'Silinecek',
      hourlyRate: 150,
      dailyWorkHours: 8,
    });
    setActiveProfileId(profile.id);
    await saveWorkEntry(profile.id, '2026-12-10', { overtimeHours: 2 });

    await deleteProfile(profile.id);

    expect(await getProfile(profile.id)).toBeUndefined();
    expect(await getWageHistoryForProfile(profile.id)).toHaveLength(0);
    expect(await getWorkEntriesForProfile(profile.id)).toHaveLength(0);
    expect(getActiveProfileId()).toBeNull();
  });
});
