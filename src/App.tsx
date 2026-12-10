import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildPeriodHistory,
  calculatePeriodSummary,
  getEffectiveCompensation,
  getPeriodForDate,
  getTodayISO,
  shiftPeriod,
} from './domain/payroll';
import type {
  Profile,
  ProfileInput,
  WageHistoryRecord,
  WorkEntry,
  WorkEntryInput,
} from './domain/schema';
import { DayEntrySheet } from './components/DayEntrySheet';
import { InstallGuideModal } from './components/InstallGuideModal';
import { PeriodCalendar } from './components/PeriodCalendar';
import { PeriodHistoryView } from './components/PeriodHistoryView';
import { PeriodSummaryCard } from './components/PeriodSummaryCard';
import { PinPadModal } from './components/PinPadModal';
import { ProfileFormModal } from './components/ProfileFormModal';
import { ProfileSelectScreen } from './components/ProfileSelectScreen';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { usePwaInstall } from './hooks/usePwaInstall';
import { requestPersistentStorage } from './storage/backup';
import {
  createProfile,
  deleteProfile,
  deleteWorkEntry,
  getWageHistoryForProfile,
  getWorkEntriesForProfile,
  listProfiles,
  saveWorkEntry,
  updateProfile,
  type ProfileUpdateInput,
} from './storage/db';
import { getActiveProfileId, setActiveProfileId } from './storage/pin';

interface AppProps {
  todayISO?: string;
}

export function App({ todayISO: injectedTodayISO }: AppProps) {
  const todayISO = injectedTodayISO ?? getTodayISO();

  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [wageHistory, setWageHistory] = useState<WageHistoryRecord[]>([]);
  const [entries, setEntries] = useState<WorkEntry[]>([]);

  const [periodStart, setPeriodStart] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'calendar' | 'history'>('calendar');

  const [pinTarget, setPinTarget] = useState<Profile | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const pwaInstall = usePwaInstall();

  const handleInstallApp = async () => {
    if (pwaInstall.hasNativePrompt) {
      await pwaInstall.triggerNativeInstall();
      return;
    }
    setShowSettingsModal(false);
    setShowInstallGuide(true);
  };

  const loadProfileData = useCallback(
    async (profile: Profile, preservePeriodStart?: string) => {
      const [wh, workEntries] = await Promise.all([
        getWageHistoryForProfile(profile.id),
        getWorkEntriesForProfile(profile.id),
      ]);
      setActiveProfile(profile);
      setWageHistory(wh);
      setEntries(workEntries);
      if (preservePeriodStart) {
        setPeriodStart(preservePeriodStart);
      } else {
        const current = getPeriodForDate(todayISO, profile.cutoffDay);
        setPeriodStart(current.startDate);
      }
    },
    [todayISO],
  );

  const hydrateApp = useCallback(async () => {
    const allProfiles = await listProfiles();
    setProfiles(allProfiles);
    const savedId = getActiveProfileId();
    const matched = savedId
      ? allProfiles.find((p) => p.id === savedId) ?? null
      : null;

    if (matched) {
      await loadProfileData(matched);
    } else {
      setActiveProfile(null);
      setWageHistory([]);
      setEntries([]);
    }
    setLoading(false);
  }, [loadProfileData]);

  useEffect(() => {
    void requestPersistentStorage();
    void hydrateApp();
  }, [hydrateApp]);

  const currentPeriodRange = useMemo(() => {
    if (!activeProfile) return null;
    return getPeriodForDate(todayISO, activeProfile.cutoffDay);
  }, [activeProfile, todayISO]);

  const activePeriod = useMemo(() => {
    if (!activeProfile) return null;
    const anchor =
      periodStart || getPeriodForDate(todayISO, activeProfile.cutoffDay).startDate;
    return getPeriodForDate(anchor, activeProfile.cutoffDay);
  }, [activeProfile, periodStart, todayISO]);

  const activeSummary = useMemo(() => {
    if (!activeProfile || !activePeriod) return null;
    return calculatePeriodSummary(
      activeProfile,
      activePeriod,
      wageHistory,
      entries,
    );
  }, [activeProfile, activePeriod, wageHistory, entries]);

  const periodHistory = useMemo(() => {
    if (!activeProfile) return [];
    return buildPeriodHistory(activeProfile, wageHistory, entries, todayISO);
  }, [activeProfile, wageHistory, entries, todayISO]);

  const handleSelectProfileCard = async (profile: Profile) => {
    if (profile.pinHash !== null) {
      setPinTarget(profile);
      return;
    }
    setActiveProfileId(profile.id);
    setActiveTab('calendar');
    await loadProfileData(profile);
  };

  const handlePinSuccess = async (profile: Profile) => {
    setPinTarget(null);
    setActiveProfileId(profile.id);
    setActiveTab('calendar');
    await loadProfileData(profile);
  };

  const handleCreateProfile = async (input: ProfileInput) => {
    const created = await createProfile(input);
    const updatedList = await listProfiles();
    setProfiles(updatedList);
    setActiveProfileId(created.id);
    setActiveTab('calendar');
    await loadProfileData(created);
  };

  const handleUpdateProfile = async (id: string, patch: ProfileUpdateInput) => {
    const updated = await updateProfile(id, patch, todayISO);
    const updatedList = await listProfiles();
    setProfiles(updatedList);
    const nextPeriod = getPeriodForDate(todayISO, updated.cutoffDay);
    await loadProfileData(
      updated,
      patch.cutoffDay !== undefined && patch.cutoffDay !== activeProfile?.cutoffDay
        ? nextPeriod.startDate
        : periodStart,
    );
  };

  const handleDeleteProfile = async (id: string) => {
    await deleteProfile(id);
    setShowEditProfileModal(false);
    setShowSettingsModal(false);
    setActiveProfile(null);
    setWageHistory([]);
    setEntries([]);
    setProfiles(await listProfiles());
  };

  const handleSwitchProfile = () => {
    setActiveProfileId(null);
    setActiveProfile(null);
    setSelectedDate(null);
    setShowSettingsModal(false);
    setShowEditProfileModal(false);
    setActiveTab('calendar');
  };

  const handleSaveEntry = async (workDate: string, input: WorkEntryInput) => {
    if (!activeProfile) return;
    await saveWorkEntry(activeProfile.id, workDate, input);
    setEntries(await getWorkEntriesForProfile(activeProfile.id));
  };

  const handleClearEntry = async (workDate: string) => {
    if (!activeProfile) return;
    await deleteWorkEntry(activeProfile.id, workDate);
    setEntries(await getWorkEntriesForProfile(activeProfile.id));
  };

  const handlePrevPeriod = () => {
    if (!activeProfile || !activePeriod) return;
    const prev = shiftPeriod(activePeriod.startDate, activeProfile.cutoffDay, -1);
    setPeriodStart(prev.startDate);
  };

  const handleNextPeriod = () => {
    if (!activeProfile || !activePeriod) return;
    const next = shiftPeriod(activePeriod.startDate, activeProfile.cutoffDay, 1);
    setPeriodStart(next.startDate);
  };

  const handleJumpToday = () => {
    if (!currentPeriodRange) return;
    setPeriodStart(currentPeriodRange.startDate);
  };

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF9F6] text-sm text-[#6B7280]">
        Yükleniyor...
      </main>
    );
  }

  if (!activeProfile || !activePeriod || !activeSummary) {
    return (
      <>
        <ProfileSelectScreen
          profiles={profiles}
          canInstallApp={pwaInstall.canShowInstallButton}
          onInstallApp={() => void handleInstallApp()}
          onSelectProfile={(p) => void handleSelectProfileCard(p)}
          onCreateNew={() => setShowCreateModal(true)}
        />

        {pinTarget && (
          <PinPadModal
            profile={pinTarget}
            onSuccess={(p) => void handlePinSuccess(p)}
            onClose={() => setPinTarget(null)}
          />
        )}

        {showCreateModal && (
          <ProfileFormModal
            mode="create"
            todayISO={todayISO}
            onCreate={handleCreateProfile}
            onClose={() => setShowCreateModal(false)}
          />
        )}

        {showInstallGuide && (
          <InstallGuideModal
            isIos={pwaInstall.isIos}
            onClose={() => setShowInstallGuide(false)}
          />
        )}
      </>
    );
  }

  const selectedEntry = selectedDate
    ? entries.find((e) => e.workDate === selectedDate)
    : undefined;
  const selectedEffectiveComp = selectedDate
    ? getEffectiveCompensation(selectedDate, wageHistory, activeProfile)
    : getEffectiveCompensation(todayISO, wageHistory, activeProfile);

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-[#111827]">
      <TopBar
        profile={activeProfile}
        activeTab={activeTab}
        onSwitchProfile={handleSwitchProfile}
        onToggleHistory={() =>
          setActiveTab((tab) => (tab === 'history' ? 'calendar' : 'history'))
        }
        onOpenSettings={() => setShowSettingsModal(true)}
      />

      <main className="safe-px safe-pb mx-auto max-w-lg space-y-4 pt-4">
        {activeTab === 'calendar' ? (
          <>
            <PeriodSummaryCard
              summary={activeSummary}
              isCurrentPeriod={
                currentPeriodRange?.startDate === activePeriod.startDate
              }
              onPrevPeriod={handlePrevPeriod}
              onNextPeriod={handleNextPeriod}
              onJumpToday={handleJumpToday}
            />

            <PeriodCalendar
              profile={activeProfile}
              wageHistory={wageHistory}
              period={activePeriod}
              entries={entries}
              todayISO={todayISO}
              onSelectDate={(dateStr) => setSelectedDate(dateStr)}
            />
          </>
        ) : (
          <PeriodHistoryView
            summaries={periodHistory}
            activePeriodStart={activePeriod.startDate}
            onSelectPeriod={(start) => {
              setPeriodStart(start);
              setActiveTab('calendar');
            }}
            onBack={() => setActiveTab('calendar')}
          />
        )}
      </main>

      {selectedDate && (
        <DayEntrySheet
          profile={activeProfile}
          workDate={selectedDate}
          effectiveComp={selectedEffectiveComp}
          existingEntry={selectedEntry}
          onSave={handleSaveEntry}
          onClear={handleClearEntry}
          onClose={() => setSelectedDate(null)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          profile={activeProfile}
          canInstallApp={pwaInstall.canShowInstallButton}
          hasNativeInstallPrompt={pwaInstall.hasNativePrompt}
          onInstallApp={() => void handleInstallApp()}
          onEditProfile={() => {
            setShowSettingsModal(false);
            setShowEditProfileModal(true);
          }}
          onBackupRestored={async () => {
            await hydrateApp();
          }}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showInstallGuide && (
        <InstallGuideModal
          isIos={pwaInstall.isIos}
          onClose={() => setShowInstallGuide(false)}
        />
      )}

      {showEditProfileModal && (
        <ProfileFormModal
          mode="edit"
          initialProfile={activeProfile}
          todayISO={todayISO}
          onUpdate={handleUpdateProfile}
          onDelete={handleDeleteProfile}
          onClose={() => setShowEditProfileModal(false)}
        />
      )}
    </div>
  );
}
