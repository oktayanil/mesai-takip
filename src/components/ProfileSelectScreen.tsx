import { Download, Lock, Plus } from 'lucide-react';
import type { Profile } from '../domain/schema';
import { getProfileInitial } from '../lib/format';

interface ProfileSelectScreenProps {
  profiles: Profile[];
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onSelectProfile: (profile: Profile) => void;
  onCreateNew: () => void;
}

export function ProfileSelectScreen({
  profiles,
  canInstallApp = false,
  onInstallApp,
  onSelectProfile,
  onCreateNew,
}: ProfileSelectScreenProps) {
  return (
    <main className="safe-pt safe-pb safe-px flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] text-[#111827]">
      <div className="w-full max-w-md py-6">
        <header className="mb-10 text-center">
          <p className="text-xs font-medium tracking-[0.18em] text-[#6B7280] uppercase">
            Mesai Takip
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#111827]">
            {profiles.length === 0 ? 'Hoş Geldiniz' : 'Kim giriş yapıyor?'}
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            {profiles.length === 0
              ? 'Aylık mesai ve yevmiye takibine başlamak için ilk profili oluşturun.'
              : 'Devam etmek için profilinizi seçin veya yeni profil ekleyin.'}
          </p>
        </header>

        {profiles.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E5E0] bg-white p-6 text-center shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <Plus className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="mb-5 text-sm leading-relaxed text-[#6B7280]">
              Tüm kayıtlar yalnızca bu cihazda saklanır; internet bağlantısı
              olmadan da her zaman kullanabilirsiniz.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 py-3 text-sm font-medium text-white transition active:scale-[0.98] hover:bg-[#1F2937]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              İlk Profili Oluştur
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectProfile(profile)}
                className="group flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#E7E5E0] bg-white p-4 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition active:scale-[0.97] hover:border-[#D1CFC7]"
              >
                <div className="relative">
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-semibold text-white shadow-xs transition group-hover:scale-[1.03]"
                    style={{ backgroundColor: profile.avatarColor }}
                  >
                    {getProfileInitial(profile.name)}
                  </div>
                  {profile.pinHash !== null && (
                    <span
                      aria-label="PIN korumalı"
                      title="PIN korumalı"
                      className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-[#E7E5E0] bg-white text-[#111827] shadow-xs"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <span className="max-w-full truncate text-sm font-medium text-[#111827]">
                  {profile.name}
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={onCreateNew}
              className="flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#D1CFC7] bg-transparent p-4 text-[#6B7280] transition active:scale-[0.97] hover:border-[#9CA3AF] hover:bg-white/70 hover:text-[#111827]"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3F2EE] text-[#6B7280]">
                <Plus className="h-7 w-7" aria-hidden="true" />
              </div>
              <span className="text-sm font-medium">Yeni Profil Ekle</span>
            </button>
          </div>
        )}

        {canInstallApp && onInstallApp && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={onInstallApp}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[#E7E5E0] bg-white px-5 py-2.5 text-xs font-semibold text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition active:scale-[0.98] hover:border-[#D1CFC7]"
            >
              <Download
                className="h-4 w-4 text-[#059669]"
                aria-hidden="true"
              />
              Uygulamayı Telefona Yükle
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
