import { History, Settings, Users } from 'lucide-react';
import type { Profile } from '../domain/schema';
import { getProfileInitial } from '../lib/format';

interface TopBarProps {
  profile: Profile;
  activeTab: 'calendar' | 'history';
  onSwitchProfile: () => void;
  onToggleHistory: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  profile,
  activeTab,
  onSwitchProfile,
  onToggleHistory,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="safe-pt sticky top-0 z-30 border-b border-[#E7E5E0]/80 bg-[#FAF9F6]/92 backdrop-blur-md">
      <div className="safe-px mx-auto flex max-w-lg items-center justify-between pb-3">
        <button
          type="button"
          onClick={onSwitchProfile}
          title="Profil Değiştir"
          aria-label="Profil Değiştir"
          className="flex min-h-[44px] items-center gap-2.5 rounded-xl pr-2 text-left transition active:scale-[0.98]"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
            style={{ backgroundColor: profile.avatarColor }}
          >
            {getProfileInitial(profile.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-[#111827]">
              {profile.name}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-[#6B7280]">
              <Users className="h-3 w-3" aria-hidden="true" />
              Profil Değiştir
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleHistory}
            aria-pressed={activeTab === 'history'}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-[0.97] ${
              activeTab === 'history'
                ? 'border-[#111827] bg-[#111827] text-white'
                : 'border-[#E7E5E0] bg-white text-[#111827]'
            }`}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            <span>Geçmiş Aylar</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ayarlar"
            title="Ayarlar"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E7E5E0] bg-white text-[#111827] transition active:scale-[0.97]"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
