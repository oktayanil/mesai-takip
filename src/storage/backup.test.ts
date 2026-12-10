import { beforeEach, describe, expect, it } from 'vitest';
import {
  exportBackup,
  formatBackupFilename,
  importBackup,
  parseAndValidateBackup,
} from './backup';
import {
  createProfile,
  getWageHistoryForProfile,
  getWorkEntriesForProfile,
  listProfiles,
  resetDbForTests,
  saveWorkEntry,
} from './db';

describe('JSON yedekleme (v2 + v1 geriye uyumlu) ve atomik geri yükleme', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetDbForTests();
  });

  it('tarih damgalı yedek dosya adını üretir', () => {
    const filename = formatBackupFilename(new Date(2026, 11, 10));
    expect(filename).toBe('mesai-yedek-2026-12-10.json');
  });

  it('tüm verileri v2 olarak dışa aktarır ve temiz veritabanına atomik geri yükler', async () => {
    const user1 = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
      workDaysOfWeek: [0, 1, 2, 3, 4],
      restDayPayMode: 'workdays_only',
    });
    await saveWorkEntry(user1.id, '2026-12-10', {
      overtimeHours: 2.5,
      note: 'gece vardiyası',
    });

    const snapshot = await exportBackup();
    expect(snapshot.version).toBe(2);
    expect(snapshot.app).toBe('mesai-takip');
    expect(snapshot.data.profiles).toHaveLength(1);
    expect(snapshot.data.wageHistory).toHaveLength(1);
    expect(snapshot.data.workEntries).toHaveLength(1);

    const rawJson = JSON.stringify(snapshot);
    await resetDbForTests();
    expect(await listProfiles()).toHaveLength(0);

    await importBackup(rawJson);

    const restoredProfiles = await listProfiles();
    expect(restoredProfiles).toHaveLength(1);
    expect(restoredProfiles[0].name).toBe('Ahmet');
    expect(restoredProfiles[0].hourlyRate).toBe(150);
    expect(await getWageHistoryForProfile(user1.id)).toHaveLength(1);
    const restoredEntries = await getWorkEntriesForProfile(user1.id);
    expect(restoredEntries).toHaveLength(1);
    expect(restoredEntries[0].note).toBe('gece vardiyası');
  });

  it('eski v1 yedek dosyasını otomatik v2 biçimine yükselterek geri yükler', async () => {
    const legacyV1 = JSON.stringify({
      version: 1,
      app: 'mesai-takip',
      exportedAt: '2026-12-10T09:00:00.000Z',
      data: {
        profiles: [
          {
            id: 'legacy-1',
            name: 'Eski Profil',
            avatarColor: '#0F766E',
            pinHash: null,
            dailyWage: 1200,
            hourlyOvertimeRate: 200,
            weekdayMultiplier: 1,
            saturdayMultiplier: 1.5,
            sundayMultiplier: 2,
            holidayMultiplier: 2,
            cutoffDay: 1,
            createdAt: '2026-11-01T08:00:00.000Z',
            updatedAt: '2026-11-01T08:00:00.000Z',
          },
        ],
        wageHistory: [
          {
            id: 'wh-legacy-1',
            profileId: 'legacy-1',
            effectiveFrom: '1970-01-01',
            dailyWage: 1200,
            createdAt: '2026-11-01T08:00:00.000Z',
          },
        ],
        workEntries: [],
      },
    });

    await importBackup(legacyV1);
    const profiles = await listProfiles();
    expect(profiles).toHaveLength(1);
    expect(profiles[0].hourlyRate).toBe(150);
    expect(profiles[0].dailyWorkHours).toBe(8);
    expect(profiles[0].restDayPayMode).toBe('fixed_30_days');
  });

  it('bozuk veya şemaya uymayan yedek yüklendiğinde mevcut verileri değiştirmeden reddeder', async () => {
    const user2 = await createProfile({
      name: 'Ayşe',
      hourlyRate: 120,
      dailyWorkHours: 8,
    });
    await saveWorkEntry(user2.id, '2026-12-08', { overtimeHours: 1.5 });

    await expect(importBackup('{bozuk-json')).rejects.toThrow(/Geçersiz JSON/);
    await expect(
      importBackup(JSON.stringify({ version: 99, foo: 'bar' })),
    ).rejects.toThrow(/beklenen Mesai Takip biçimine uymuyor/);

    const invalidRef = JSON.stringify({
      version: 2,
      app: 'mesai-takip',
      exportedAt: '2026-12-10T10:00:00.000Z',
      data: {
        profiles: [],
        wageHistory: [
          {
            id: 'wh1',
            profileId: 'olmayan-id',
            effectiveFrom: '1970-01-01',
            hourlyRate: 150,
            dailyWorkHours: 8,
            dailyWage: 1200,
            workDaysOfWeek: [0, 1, 2, 3, 4],
            restDayPayMode: 'workdays_only',
            createdAt: '2026-12-10T10:00:00.000Z',
          },
        ],
        workEntries: [],
      },
    });
    expect(() => parseAndValidateBackup(invalidRef)).toThrow(/eşleşmeyen/);

    const profiles = await listProfiles();
    expect(profiles).toHaveLength(1);
    expect(profiles[0].name).toBe('Ayşe');
    expect(await getWorkEntriesForProfile(user2.id)).toHaveLength(1);
  });
});
