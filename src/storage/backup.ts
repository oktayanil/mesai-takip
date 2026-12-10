import {
  backupPayloadSchema,
  legacyBackupV1Schema,
  type BackupPayload,
  type Profile,
} from '../domain/schema';
import { getTodayISO } from '../domain/payroll';
import {
  getDb,
  migrateLegacyProfileRecord,
  migrateLegacyWageHistoryRecord,
} from './db';
import { getActiveProfileId, setActiveProfileId } from './pin';

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      return await navigator.storage.persist();
    }
    return false;
  } catch {
    return false;
  }
}

export function formatBackupFilename(date: Date = new Date()): string {
  return `mesai-yedek-${getTodayISO(date)}.json`;
}

export async function exportBackup(): Promise<BackupPayload> {
  const db = await getDb();
  const tx = db.transaction(
    ['profiles', 'wage_history', 'work_entries'],
    'readonly',
  );
  const [profiles, wageHistory, workEntries] = await Promise.all([
    tx.objectStore('profiles').getAll(),
    tx.objectStore('wage_history').getAll(),
    tx.objectStore('work_entries').getAll(),
  ]);
  await tx.done;

  return {
    version: 2,
    app: 'mesai-takip',
    exportedAt: new Date().toISOString(),
    data: {
      profiles,
      wageHistory,
      workEntries,
    },
  };
}

export function parseAndValidateBackup(rawJson: string): BackupPayload {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    throw new Error(
      'Geçersiz JSON dosyası. Lütfen geçerli bir Mesai Takip yedeği seçin.',
    );
  }

  let payload: BackupPayload;
  const v2 = backupPayloadSchema.safeParse(parsedJson);
  if (v2.success) {
    payload = v2.data;
  } else {
    const v1 = legacyBackupV1Schema.safeParse(parsedJson);
    if (!v1.success) {
      throw new Error(
        'Yedek dosyası beklenen Mesai Takip biçimine uymuyor. Mevcut veriler değiştirilmedi.',
      );
    }
    const profileMap = new Map<string, Profile>();
    const migratedProfiles = v1.data.data.profiles.map((p) => {
      const migrated = migrateLegacyProfileRecord(
        p as unknown as Record<string, unknown>,
      );
      profileMap.set(migrated.id, migrated);
      return migrated;
    });
    const migratedHistory = v1.data.data.wageHistory.map((wh) =>
      migrateLegacyWageHistoryRecord(
        wh as unknown as Record<string, unknown>,
        profileMap,
      ),
    );
    payload = {
      version: 2,
      app: 'mesai-takip',
      exportedAt: v1.data.exportedAt,
      data: {
        profiles: migratedProfiles,
        wageHistory: migratedHistory,
        workEntries: v1.data.data.workEntries,
      },
    };
  }

  const profileIds = new Set<string>();
  for (const profile of payload.data.profiles) {
    if (profileIds.has(profile.id)) {
      throw new Error('Yedek dosyasında yinelenen profil kimliği bulundu.');
    }
    profileIds.add(profile.id);
  }

  for (const wh of payload.data.wageHistory) {
    if (!profileIds.has(wh.profileId)) {
      throw new Error(
        'Yedek dosyasında eşleşmeyen yevmiye geçmişi kaydı bulundu.',
      );
    }
  }

  for (const entry of payload.data.workEntries) {
    if (!profileIds.has(entry.profileId)) {
      throw new Error('Yedek dosyasında eşleşmeyen çalışma kaydı bulundu.');
    }
  }

  return payload;
}

export async function importBackup(rawJson: string): Promise<BackupPayload> {
  const payload = parseAndValidateBackup(rawJson);
  const db = await getDb();

  const tx = db.transaction(
    ['profiles', 'wage_history', 'work_entries'],
    'readwrite',
  );

  const profileStore = tx.objectStore('profiles');
  const wageStore = tx.objectStore('wage_history');
  const entryStore = tx.objectStore('work_entries');

  await Promise.all([
    profileStore.clear(),
    wageStore.clear(),
    entryStore.clear(),
  ]);

  for (const profile of payload.data.profiles) {
    await profileStore.put(profile);
  }
  for (const wh of payload.data.wageHistory) {
    await wageStore.put(wh);
  }
  for (const entry of payload.data.workEntries) {
    await entryStore.put(entry);
  }

  await tx.done;

  const activeId = getActiveProfileId();
  if (activeId && !payload.data.profiles.some((p) => p.id === activeId)) {
    setActiveProfileId(null);
  }

  return payload;
}
