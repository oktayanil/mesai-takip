import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  computeDailyWage,
  computeWorkEntryValues,
  getEffectiveCompensation,
  getPeriodForDate,
  getTodayISO,
  isEmptyWorkEntry,
  roundCurrency,
} from '../domain/payroll';
import {
  DEFAULT_WORK_DAYS,
  dateStringSchema,
  normalizeWorkDays,
  profileInputSchema,
  workEntryInputSchema,
  type Profile,
  type ProfileInput,
  type RestDayPayMode,
  type WageHistoryRecord,
  type WorkEntry,
  type WorkEntryInput,
} from '../domain/schema';
import { getActiveProfileId, hashPin, setActiveProfileId } from './pin';

export const DB_NAME = 'mesai-db';
export const DB_VERSION = 2;

export interface MesaiDBSchema extends DBSchema {
  profiles: {
    key: string;
    value: Profile;
  };
  wage_history: {
    key: string;
    value: WageHistoryRecord;
    indexes: {
      by_profile: string;
      by_profile_date: [string, string];
    };
  };
  work_entries: {
    key: string;
    value: WorkEntry;
    indexes: {
      by_profile: string;
      by_profile_date: [string, string];
    };
  };
}

let dbPromise: Promise<IDBPDatabase<MesaiDBSchema>> | null = null;

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sameWorkDays(a: readonly number[], b: readonly number[]): boolean {
  const na = normalizeWorkDays(a);
  const nb = normalizeWorkDays(b);
  return na.length === nb.length && na.every((v, idx) => v === nb[idx]);
}

export function migrateLegacyProfileRecord(raw: Record<string, unknown>): Profile {
  const dailyWorkHours =
    typeof raw.dailyWorkHours === 'number' && raw.dailyWorkHours >= 0.5
      ? raw.dailyWorkHours
      : 8;
  const legacyDailyWage =
    typeof raw.dailyWage === 'number' && raw.dailyWage >= 0 ? raw.dailyWage : 0;
  const legacyHourlyOvertime =
    typeof raw.hourlyOvertimeRate === 'number' && raw.hourlyOvertimeRate >= 0
      ? raw.hourlyOvertimeRate
      : 0;
  const hourlyRate =
    typeof raw.hourlyRate === 'number' && raw.hourlyRate >= 0
      ? raw.hourlyRate
      : legacyDailyWage > 0
        ? roundCurrency(legacyDailyWage / dailyWorkHours)
        : legacyHourlyOvertime;
  const dailyWage =
    typeof raw.hourlyRate === 'number'
      ? computeDailyWage(hourlyRate, dailyWorkHours)
      : legacyDailyWage;

  const workDaysOfWeek = Array.isArray(raw.workDaysOfWeek)
    ? normalizeWorkDays(raw.workDaysOfWeek as number[])
    : [...DEFAULT_WORK_DAYS];
  const restDayPayMode: RestDayPayMode =
    raw.restDayPayMode === 'fixed_30_days' ||
    raw.restDayPayMode === 'workdays_only' ||
    raw.restDayPayMode === 'all_days'
      ? raw.restDayPayMode
      : 'fixed_30_days';

  return {
    id: String(raw.id),
    name: String(raw.name),
    avatarColor: String(raw.avatarColor ?? '#0F766E'),
    pinHash: typeof raw.pinHash === 'string' ? raw.pinHash : null,
    hourlyRate,
    dailyWorkHours,
    dailyWage,
    workDaysOfWeek: workDaysOfWeek.length > 0 ? workDaysOfWeek : [...DEFAULT_WORK_DAYS],
    restDayPayMode,
    weekdayMultiplier:
      typeof raw.weekdayMultiplier === 'number' ? raw.weekdayMultiplier : 1.5,
    saturdayMultiplier:
      typeof raw.saturdayMultiplier === 'number' ? raw.saturdayMultiplier : 1.5,
    sundayMultiplier:
      typeof raw.sundayMultiplier === 'number' ? raw.sundayMultiplier : 2,
    holidayMultiplier:
      typeof raw.holidayMultiplier === 'number' ? raw.holidayMultiplier : 2,
    cutoffDay: typeof raw.cutoffDay === 'number' ? raw.cutoffDay : 1,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
}

export function migrateLegacyWageHistoryRecord(
  raw: Record<string, unknown>,
  profileMap: ReadonlyMap<string, Profile>,
): WageHistoryRecord {
  const profile = profileMap.get(String(raw.profileId));
  const dailyWorkHours =
    typeof raw.dailyWorkHours === 'number' && raw.dailyWorkHours >= 0.5
      ? raw.dailyWorkHours
      : profile?.dailyWorkHours ?? 8;
  const dailyWage =
    typeof raw.dailyWage === 'number' && raw.dailyWage >= 0
      ? raw.dailyWage
      : profile?.dailyWage ?? 0;
  const hourlyRate =
    typeof raw.hourlyRate === 'number' && raw.hourlyRate >= 0
      ? raw.hourlyRate
      : dailyWage > 0
        ? roundCurrency(dailyWage / dailyWorkHours)
        : profile?.hourlyRate ?? 0;
  const workDaysOfWeek = Array.isArray(raw.workDaysOfWeek)
    ? normalizeWorkDays(raw.workDaysOfWeek as number[])
    : [...(profile?.workDaysOfWeek ?? DEFAULT_WORK_DAYS)];
  const restDayPayMode: RestDayPayMode =
    raw.restDayPayMode === 'fixed_30_days' ||
    raw.restDayPayMode === 'workdays_only' ||
    raw.restDayPayMode === 'all_days'
      ? raw.restDayPayMode
      : profile?.restDayPayMode ?? 'fixed_30_days';

  return {
    id: String(raw.id),
    profileId: String(raw.profileId),
    effectiveFrom: String(raw.effectiveFrom),
    hourlyRate,
    dailyWorkHours,
    dailyWage,
    workDaysOfWeek: workDaysOfWeek.length > 0 ? workDaysOfWeek : [...DEFAULT_WORK_DAYS],
    restDayPayMode,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

export function getDb(): Promise<IDBPDatabase<MesaiDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<MesaiDBSchema>(DB_NAME, DB_VERSION, {
      async upgrade(db, oldVersion, _newVersion, tx) {
        if (!db.objectStoreNames.contains('profiles')) {
          db.createObjectStore('profiles', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('wage_history')) {
          const store = db.createObjectStore('wage_history', { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
          store.createIndex('by_profile_date', ['profileId', 'effectiveFrom'], {
            unique: true,
          });
        }
        if (!db.objectStoreNames.contains('work_entries')) {
          const store = db.createObjectStore('work_entries', { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
          store.createIndex('by_profile_date', ['profileId', 'workDate'], {
            unique: true,
          });
        }

        if (oldVersion > 0 && oldVersion < 2) {
          const profileStore = tx.objectStore('profiles');
          const rawProfiles = (await profileStore.getAll()) as unknown as Record<
            string,
            unknown
          >[];
          const migratedMap = new Map<string, Profile>();
          for (const rawProfile of rawProfiles) {
            const migrated = migrateLegacyProfileRecord(rawProfile);
            migratedMap.set(migrated.id, migrated);
            await profileStore.put(migrated);
          }

          const wageStore = tx.objectStore('wage_history');
          const rawHistory = (await wageStore.getAll()) as unknown as Record<
            string,
            unknown
          >[];
          for (const rawWh of rawHistory) {
            const migratedWh = migrateLegacyWageHistoryRecord(rawWh, migratedMap);
            await wageStore.put(migratedWh);
          }
        }
      },
    });
  }
  return dbPromise;
}

export async function closeDb(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}

export async function resetDbForTests(): Promise<void> {
  await closeDb();
  await deleteDB(DB_NAME);
}

export async function listProfiles(): Promise<Profile[]> {
  const db = await getDb();
  const profiles = await db.getAll('profiles');
  return profiles.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getProfile(id: string): Promise<Profile | undefined> {
  const db = await getDb();
  return db.get('profiles', id);
}

export async function createProfile(input: ProfileInput): Promise<Profile> {
  const parsed = profileInputSchema.parse(input);
  const now = new Date().toISOString();
  const id = generateId();
  const pinHash =
    parsed.pin && parsed.pin.length === 4 ? await hashPin(parsed.pin) : null;
  const dailyWage = computeDailyWage(parsed.hourlyRate, parsed.dailyWorkHours);

  const profile: Profile = {
    id,
    name: parsed.name,
    avatarColor: parsed.avatarColor,
    pinHash,
    hourlyRate: parsed.hourlyRate,
    dailyWorkHours: parsed.dailyWorkHours,
    dailyWage,
    workDaysOfWeek: parsed.workDaysOfWeek,
    restDayPayMode: parsed.restDayPayMode,
    weekdayMultiplier: parsed.weekdayMultiplier,
    saturdayMultiplier: parsed.saturdayMultiplier,
    sundayMultiplier: parsed.sundayMultiplier,
    holidayMultiplier: parsed.holidayMultiplier,
    cutoffDay: parsed.cutoffDay,
    createdAt: now,
    updatedAt: now,
  };

  const initialWage: WageHistoryRecord = {
    id: generateId(),
    profileId: id,
    effectiveFrom: '1970-01-01',
    hourlyRate: profile.hourlyRate,
    dailyWorkHours: profile.dailyWorkHours,
    dailyWage: profile.dailyWage,
    workDaysOfWeek: profile.workDaysOfWeek,
    restDayPayMode: profile.restDayPayMode,
    createdAt: now,
  };

  const db = await getDb();
  const tx = db.transaction(['profiles', 'wage_history'], 'readwrite');
  await tx.objectStore('profiles').put(profile);
  await tx.objectStore('wage_history').put(initialWage);
  await tx.done;

  return profile;
}

export interface ProfileUpdateInput {
  name?: string;
  avatarColor?: string;
  hourlyRate?: number;
  dailyWorkHours?: number;
  workDaysOfWeek?: number[];
  restDayPayMode?: RestDayPayMode;
  weekdayMultiplier?: number;
  saturdayMultiplier?: number;
  sundayMultiplier?: number;
  holidayMultiplier?: number;
  cutoffDay?: number;
  pinAction?: 'keep' | 'set' | 'remove';
  newPin?: string;
}

export async function updateProfile(
  id: string,
  patch: ProfileUpdateInput,
  referenceDateISO: string = getTodayISO(),
): Promise<Profile> {
  const db = await getDb();
  const existing = await db.get('profiles', id);
  if (!existing) {
    throw new Error('Profil bulunamadı.');
  }

  let nextPinHash = existing.pinHash;
  if (patch.pinAction === 'remove') {
    nextPinHash = null;
  } else if (patch.pinAction === 'set') {
    if (!patch.newPin) {
      throw new Error('Yeni 4 haneli PIN kodu giriniz.');
    }
    nextPinHash = await hashPin(patch.newPin);
  }

  const candidate = profileInputSchema.parse({
    name: patch.name ?? existing.name,
    avatarColor: patch.avatarColor ?? existing.avatarColor,
    hourlyRate: patch.hourlyRate ?? existing.hourlyRate,
    dailyWorkHours: patch.dailyWorkHours ?? existing.dailyWorkHours,
    workDaysOfWeek: patch.workDaysOfWeek ?? existing.workDaysOfWeek,
    restDayPayMode: patch.restDayPayMode ?? existing.restDayPayMode,
    weekdayMultiplier: patch.weekdayMultiplier ?? existing.weekdayMultiplier,
    saturdayMultiplier: patch.saturdayMultiplier ?? existing.saturdayMultiplier,
    sundayMultiplier: patch.sundayMultiplier ?? existing.sundayMultiplier,
    holidayMultiplier: patch.holidayMultiplier ?? existing.holidayMultiplier,
    cutoffDay: patch.cutoffDay ?? existing.cutoffDay,
  });

  const now = new Date().toISOString();
  const dailyWage = computeDailyWage(
    candidate.hourlyRate,
    candidate.dailyWorkHours,
  );

  const updated: Profile = {
    ...existing,
    name: candidate.name,
    avatarColor: candidate.avatarColor,
    pinHash: nextPinHash,
    hourlyRate: candidate.hourlyRate,
    dailyWorkHours: candidate.dailyWorkHours,
    dailyWage,
    workDaysOfWeek: candidate.workDaysOfWeek,
    restDayPayMode: candidate.restDayPayMode,
    weekdayMultiplier: candidate.weekdayMultiplier,
    saturdayMultiplier: candidate.saturdayMultiplier,
    sundayMultiplier: candidate.sundayMultiplier,
    holidayMultiplier: candidate.holidayMultiplier,
    cutoffDay: candidate.cutoffDay,
    updatedAt: now,
  };

  const formulaChanged =
    updated.hourlyRate !== existing.hourlyRate ||
    updated.dailyWorkHours !== existing.dailyWorkHours ||
    updated.restDayPayMode !== existing.restDayPayMode ||
    !sameWorkDays(updated.workDaysOfWeek, existing.workDaysOfWeek);

  const activePeriod = getPeriodForDate(referenceDateISO, updated.cutoffDay);

  const tx = db.transaction(['profiles', 'wage_history'], 'readwrite');
  await tx.objectStore('profiles').put(updated);

  if (formulaChanged) {
    const wageStore = tx.objectStore('wage_history');
    const existingForPeriod = await wageStore
      .index('by_profile_date')
      .get([id, activePeriod.startDate]);

    const record: WageHistoryRecord = existingForPeriod
      ? {
          ...existingForPeriod,
          hourlyRate: updated.hourlyRate,
          dailyWorkHours: updated.dailyWorkHours,
          dailyWage: updated.dailyWage,
          workDaysOfWeek: updated.workDaysOfWeek,
          restDayPayMode: updated.restDayPayMode,
        }
      : {
          id: generateId(),
          profileId: id,
          effectiveFrom: activePeriod.startDate,
          hourlyRate: updated.hourlyRate,
          dailyWorkHours: updated.dailyWorkHours,
          dailyWage: updated.dailyWage,
          workDaysOfWeek: updated.workDaysOfWeek,
          restDayPayMode: updated.restDayPayMode,
          createdAt: now,
        };
    await wageStore.put(record);
  }

  await tx.done;
  return updated;
}

export async function deleteProfile(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['profiles', 'wage_history', 'work_entries'],
    'readwrite',
  );

  await tx.objectStore('profiles').delete(id);

  const wageKeys = await tx
    .objectStore('wage_history')
    .index('by_profile')
    .getAllKeys(id);
  for (const key of wageKeys) {
    await tx.objectStore('wage_history').delete(key);
  }

  const entryKeys = await tx
    .objectStore('work_entries')
    .index('by_profile')
    .getAllKeys(id);
  for (const key of entryKeys) {
    await tx.objectStore('work_entries').delete(key);
  }

  await tx.done;

  if (getActiveProfileId() === id) {
    setActiveProfileId(null);
  }
}

export async function getWageHistoryForProfile(
  profileId: string,
): Promise<WageHistoryRecord[]> {
  const db = await getDb();
  const records = await db
    .getAllFromIndex('wage_history', 'by_profile', profileId);
  return records.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

export async function getWorkEntriesForProfile(
  profileId: string,
): Promise<WorkEntry[]> {
  const db = await getDb();
  const entries = await db
    .getAllFromIndex('work_entries', 'by_profile', profileId);
  return entries.sort((a, b) => a.workDate.localeCompare(b.workDate));
}

export async function saveWorkEntry(
  profileId: string,
  workDate: string,
  input: WorkEntryInput,
): Promise<WorkEntry | null> {
  dateStringSchema.parse(workDate);
  const parsedInput = workEntryInputSchema.parse(input);

  const db = await getDb();
  const profile = await db.get('profiles', profileId);
  if (!profile) {
    throw new Error('Profil bulunamadı.');
  }

  const wageHistory = await getWageHistoryForProfile(profileId);
  const effectiveComp = getEffectiveCompensation(
    workDate,
    wageHistory,
    profile,
  );

  const computed = computeWorkEntryValues(
    profile,
    workDate,
    parsedInput,
    effectiveComp,
  );

  const tx = db.transaction('work_entries', 'readwrite');
  const store = tx.objectStore('work_entries');
  const existing = await store
    .index('by_profile_date')
    .get([profileId, workDate]);

  if (isEmptyWorkEntry(computed)) {
    if (existing) {
      await store.delete(existing.id);
    }
    await tx.done;
    return null;
  }

  const now = new Date().toISOString();
  const entry: WorkEntry = {
    id: existing?.id ?? generateId(),
    profileId,
    workDate,
    ...computed,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await store.put(entry);
  await tx.done;
  return entry;
}

export async function deleteWorkEntry(
  profileId: string,
  workDate: string,
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('work_entries', 'readwrite');
  const store = tx.objectStore('work_entries');
  const existing = await store
    .index('by_profile_date')
    .get([profileId, workDate]);
  if (existing) {
    await store.delete(existing.id);
  }
  await tx.done;
}
