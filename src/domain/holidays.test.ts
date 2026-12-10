import { describe, expect, it } from 'vitest';
import { getTurkishHolidayName, isTurkishPublicHoliday } from './holidays';

describe('Türkiye resmi tatil takvimi', () => {
  it('sabit ulusal bayramları herhangi bir yıl için tanır', () => {
    expect(getTurkishHolidayName('2026-01-01')).toBe('Yılbaşı');
    expect(getTurkishHolidayName('2026-04-23')).toBe(
      'Ulusal Egemenlik ve Çocuk Bayramı',
    );
    expect(getTurkishHolidayName('2026-05-01')).toBe('Emek ve Dayanışma Günü');
    expect(getTurkishHolidayName('2026-05-19')).toBe(
      "Atatürk'ü Anma, Gençlik ve Spor Bayramı",
    );
    expect(getTurkishHolidayName('2026-07-15')).toBe(
      'Demokrasi ve Millî Birlik Günü',
    );
    expect(getTurkishHolidayName('2026-08-30')).toBe('Zafer Bayramı');
    expect(getTurkishHolidayName('2026-10-29')).toBe('Cumhuriyet Bayramı');
    expect(isTurkishPublicHoliday('2038-10-29')).toBe(true);
  });

  it('2025-2035 aralığındaki dini bayram tarihlerini tanır', () => {
    expect(getTurkishHolidayName('2026-03-20')).toBe('Ramazan Bayramı 1. Gün');
    expect(getTurkishHolidayName('2026-05-27')).toBe('Kurban Bayramı 1. Gün');
    expect(getTurkishHolidayName('2026-05-30')).toBe('Kurban Bayramı 4. Gün');
    expect(isTurkishPublicHoliday('2035-12-03')).toBe(true);
  });

  it('sıradan bir çalışma günü için null döner', () => {
    expect(getTurkishHolidayName('2026-12-10')).toBeNull();
    expect(isTurkishPublicHoliday('2026-12-10')).toBe(false);
  });
});
