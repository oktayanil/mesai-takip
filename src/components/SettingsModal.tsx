import { useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  Share,
  Smartphone,
  Upload,
  UserCog,
  X,
} from 'lucide-react';
import type { BackupPayload, Profile } from '../domain/schema';
import {
  exportBackup,
  formatBackupFilename,
  importBackup,
  parseAndValidateBackup,
} from '../storage/backup';

interface SettingsModalProps {
  profile: Profile;
  canInstallApp?: boolean;
  hasNativeInstallPrompt?: boolean;
  onInstallApp?: () => void;
  onEditProfile: () => void;
  onBackupRestored: () => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  profile,
  canInstallApp = true,
  hasNativeInstallPrompt = false,
  onInstallApp,
  onEditProfile,
  onBackupRestored,
  onClose,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    raw: string;
    payload: BackupPayload;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const payload = await exportBackup();
      const json = JSON.stringify(payload, null, 2);
      const filename = formatBackupFilename();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setStatusMessage(`Yedek dosyası indirildi (${filename}).`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Yedek dışa aktarılamadı.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setPendingRestore(null);

    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const payload = parseAndValidateBackup(raw);
      setPendingRestore({ raw, payload });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Yedek dosyası okunamadı. Mevcut veriler değiştirilmedi.',
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      await importBackup(pendingRestore.raw);
      setPendingRestore(null);
      await onBackupRestored();
      setStatusMessage('Yedek başarıyla geri yüklendi.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Geri yükleme başarısız oldu.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/40 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="safe-pb flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-[#E7E5E0] bg-[#FAF9F6] shadow-xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E7E5E0] px-5 py-4">
          <h2
            id="settings-modal-title"
            className="text-base font-semibold text-[#111827]"
          >
            Ayarlar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#EFECE6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5">
          {/* Profil Düzenleme */}
          <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#111827]">
                  {profile.name}
                </p>
                <p className="text-xs text-[#6B7280]">
                  Yevmiye, mesai katsayıları, kesim günü ve PIN
                </p>
              </div>
              <button
                type="button"
                onClick={onEditProfile}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 text-xs font-medium text-[#111827] transition active:scale-95"
              >
                <UserCog className="h-4 w-4" aria-hidden="true" />
                Profili Düzenle
              </button>
            </div>
          </div>

          {/* Yedekleme ve Aktarım */}
          <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4">
            <h3 className="text-sm font-semibold text-[#111827]">
              Yedekleme ve Aktarım
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
              Tüm profiller ve kayıtlar yalnızca bu cihazda saklanır. Telefon
              değiştirmek veya güvenle saklamak için JSON yedeği alabilirsiniz.
            </p>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExport()}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-3 text-xs font-medium text-white transition active:scale-[0.98] disabled:opacity-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Yedeği İndir
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 text-xs font-medium text-[#111827] transition active:scale-[0.98] disabled:opacity-50"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Yedekten Geri Yükle
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label="JSON yedek dosyası seç"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />

            {pendingRestore && (
              <div className="mt-3 space-y-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
                <p className="text-xs font-medium text-[#92400E]">
                  Bu yedekte {pendingRestore.payload.data.profiles.length} profil
                  ve {pendingRestore.payload.data.workEntries.length} günlük
                  kayıt bulunuyor. Mevcut verilerin üzerine yazılsın mı?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="min-h-[44px] rounded-xl border border-[#E7E5E0] bg-white text-xs font-medium text-[#111827]"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmRestore()}
                    className="min-h-[44px] rounded-xl bg-[#111827] text-xs font-medium text-white"
                  >
                    Evet, Geri Yükle
                  </button>
                </div>
              </div>
            )}

            {statusMessage && (
              <p
                role="status"
                className="mt-3 rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#047857]"
              >
                {statusMessage}
              </p>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#E11D48]"
              >
                {errorMessage}
              </p>
            )}
          </div>

          {/* Telefona Uygulama Olarak Ekleme */}
          <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4">
            <div className="flex items-center gap-2">
              <Smartphone
                className="h-4 w-4 text-[#059669]"
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-[#111827]">
                Uygulamayı Telefona Yükle
              </h3>
            </div>

            {canInstallApp ? (
              <>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
                  Ana ekrana ekleyerek internet olmadan ve tam ekran uygulama
                  gibi kullanabilirsiniz (iPhone ve Android uyumlu).
                </p>

                {onInstallApp && (
                  <button
                    type="button"
                    onClick={onInstallApp}
                    className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white transition active:scale-[0.98]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {hasNativeInstallPrompt
                      ? 'Şimdi Uygulama Olarak Yükle'
                      : 'Nasıl Yüklenir? (iPhone & Android)'}
                  </button>
                )}

                <ol className="mt-3 space-y-1.5 border-t border-[#F0EFEA] pt-3 text-xs leading-relaxed text-[#6B7280]">
                  <li className="flex items-start gap-2">
                    <span className="font-semibold text-[#111827]">iPhone:</span>
                    <span>
                      Safari&apos;de{' '}
                      <span className="inline-flex items-center gap-0.5 font-medium text-[#111827]">
                        Paylaş <Share className="inline h-3 w-3" />
                      </span>{' '}
                      → <strong className="font-medium text-[#111827]">Ana Ekrana Ekle</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold text-[#111827]">Android:</span>
                    <span>
                      Chrome&apos;da sağ üst{' '}
                      <strong className="font-medium text-[#111827]">⋮</strong> →{' '}
                      <strong className="font-medium text-[#111827]">
                        Uygulamayı yükle
                      </strong>
                      .
                    </span>
                  </li>
                </ol>
              </>
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-[#047857]">
                Uygulama telefonunuza kurulu ve tam ekran modunda çalışıyor.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
