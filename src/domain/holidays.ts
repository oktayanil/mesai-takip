const FIXED_HOLIDAYS: Readonly<Record<string, string>> = {
  '01-01': 'Yılbaşı',
  '04-23': 'Ulusal Egemenlik ve Çocuk Bayramı',
  '05-01': 'Emek ve Dayanışma Günü',
  '05-19': "Atatürk'ü Anma, Gençlik ve Spor Bayramı",
  '07-15': 'Demokrasi ve Millî Birlik Günü',
  '08-30': 'Zafer Bayramı',
  '10-29': 'Cumhuriyet Bayramı',
};

// 2025-2035 Türkiye resmi dini bayram günleri (Ramazan Bayramı 3 gün, Kurban Bayramı 4 gün)
const RELIGIOUS_HOLIDAYS: Readonly<Record<string, string>> = {
  // 2025
  '2025-03-30': 'Ramazan Bayramı 1. Gün',
  '2025-03-31': 'Ramazan Bayramı 2. Gün',
  '2025-04-01': 'Ramazan Bayramı 3. Gün',
  '2025-06-06': 'Kurban Bayramı 1. Gün',
  '2025-06-07': 'Kurban Bayramı 2. Gün',
  '2025-06-08': 'Kurban Bayramı 3. Gün',
  '2025-06-09': 'Kurban Bayramı 4. Gün',
  // 2026
  '2026-03-20': 'Ramazan Bayramı 1. Gün',
  '2026-03-21': 'Ramazan Bayramı 2. Gün',
  '2026-03-22': 'Ramazan Bayramı 3. Gün',
  '2026-05-27': 'Kurban Bayramı 1. Gün',
  '2026-05-28': 'Kurban Bayramı 2. Gün',
  '2026-05-29': 'Kurban Bayramı 3. Gün',
  '2026-05-30': 'Kurban Bayramı 4. Gün',
  // 2027
  '2027-03-09': 'Ramazan Bayramı 1. Gün',
  '2027-03-10': 'Ramazan Bayramı 2. Gün',
  '2027-03-11': 'Ramazan Bayramı 3. Gün',
  '2027-05-16': 'Kurban Bayramı 1. Gün',
  '2027-05-17': 'Kurban Bayramı 2. Gün',
  '2027-05-18': 'Kurban Bayramı 3. Gün',
  '2027-05-19': 'Kurban Bayramı 4. Gün',
  // 2028
  '2028-02-26': 'Ramazan Bayramı 1. Gün',
  '2028-02-27': 'Ramazan Bayramı 2. Gün',
  '2028-02-28': 'Ramazan Bayramı 3. Gün',
  '2028-05-05': 'Kurban Bayramı 1. Gün',
  '2028-05-06': 'Kurban Bayramı 2. Gün',
  '2028-05-07': 'Kurban Bayramı 3. Gün',
  '2028-05-08': 'Kurban Bayramı 4. Gün',
  // 2029
  '2029-02-14': 'Ramazan Bayramı 1. Gün',
  '2029-02-15': 'Ramazan Bayramı 2. Gün',
  '2029-02-16': 'Ramazan Bayramı 3. Gün',
  '2029-04-24': 'Kurban Bayramı 1. Gün',
  '2029-04-25': 'Kurban Bayramı 2. Gün',
  '2029-04-26': 'Kurban Bayramı 3. Gün',
  '2029-04-27': 'Kurban Bayramı 4. Gün',
  // 2030
  '2030-02-04': 'Ramazan Bayramı 1. Gün',
  '2030-02-05': 'Ramazan Bayramı 2. Gün',
  '2030-02-06': 'Ramazan Bayramı 3. Gün',
  '2030-04-13': 'Kurban Bayramı 1. Gün',
  '2030-04-14': 'Kurban Bayramı 2. Gün',
  '2030-04-15': 'Kurban Bayramı 3. Gün',
  '2030-04-16': 'Kurban Bayramı 4. Gün',
  // 2031
  '2031-01-24': 'Ramazan Bayramı 1. Gün',
  '2031-01-25': 'Ramazan Bayramı 2. Gün',
  '2031-01-26': 'Ramazan Bayramı 3. Gün',
  '2031-04-02': 'Kurban Bayramı 1. Gün',
  '2031-04-03': 'Kurban Bayramı 2. Gün',
  '2031-04-04': 'Kurban Bayramı 3. Gün',
  '2031-04-05': 'Kurban Bayramı 4. Gün',
  // 2032
  '2032-01-13': 'Ramazan Bayramı 1. Gün',
  '2032-01-14': 'Ramazan Bayramı 2. Gün',
  '2032-01-15': 'Ramazan Bayramı 3. Gün',
  '2032-03-22': 'Kurban Bayramı 1. Gün',
  '2032-03-23': 'Kurban Bayramı 2. Gün',
  '2032-03-24': 'Kurban Bayramı 3. Gün',
  '2032-03-25': 'Kurban Bayramı 4. Gün',
  // 2033
  '2033-01-02': 'Ramazan Bayramı 1. Gün',
  '2033-01-03': 'Ramazan Bayramı 2. Gün',
  '2033-01-04': 'Ramazan Bayramı 3. Gün',
  '2033-03-11': 'Kurban Bayramı 1. Gün',
  '2033-03-12': 'Kurban Bayramı 2. Gün',
  '2033-03-13': 'Kurban Bayramı 3. Gün',
  '2033-03-14': 'Kurban Bayramı 4. Gün',
  '2033-12-23': 'Ramazan Bayramı 1. Gün',
  '2033-12-24': 'Ramazan Bayramı 2. Gün',
  '2033-12-25': 'Ramazan Bayramı 3. Gün',
  // 2034
  '2034-03-01': 'Kurban Bayramı 1. Gün',
  '2034-03-02': 'Kurban Bayramı 2. Gün',
  '2034-03-03': 'Kurban Bayramı 3. Gün',
  '2034-03-04': 'Kurban Bayramı 4. Gün',
  '2034-12-12': 'Ramazan Bayramı 1. Gün',
  '2034-12-13': 'Ramazan Bayramı 2. Gün',
  '2034-12-14': 'Ramazan Bayramı 3. Gün',
  // 2035
  '2035-02-18': 'Kurban Bayramı 1. Gün',
  '2035-02-19': 'Kurban Bayramı 2. Gün',
  '2035-02-20': 'Kurban Bayramı 3. Gün',
  '2035-02-21': 'Kurban Bayramı 4. Gün',
  '2035-12-01': 'Ramazan Bayramı 1. Gün',
  '2035-12-02': 'Ramazan Bayramı 2. Gün',
  '2035-12-03': 'Ramazan Bayramı 3. Gün',
};

export function getTurkishHolidayName(dateStr: string): string | null {
  if (dateStr.length < 10) return null;
  const religious = RELIGIOUS_HOLIDAYS[dateStr];
  if (religious) return religious;
  const monthDay = dateStr.slice(5, 10);
  return FIXED_HOLIDAYS[monthDay] ?? null;
}

export function isTurkishPublicHoliday(dateStr: string): boolean {
  return getTurkishHolidayName(dateStr) !== null;
}
