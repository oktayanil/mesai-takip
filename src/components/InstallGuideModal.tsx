import { MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface InstallGuideModalProps {
  isIos: boolean;
  onClose: () => void;
}

export function InstallGuideModal({ isIos, onClose }: InstallGuideModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/40 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="safe-pb w-full max-w-md rounded-t-3xl border border-[#E7E5E0] bg-[#FAF9F6] shadow-xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E7E5E0] px-5 py-4">
          <div className="flex items-center gap-2">
            <Smartphone
              className="h-5 w-5 text-[#059669]"
              aria-hidden="true"
            />
            <h2
              id="install-guide-title"
              className="text-base font-semibold text-[#111827]"
            >
              Uygulamayı Telefona Yükle
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#EFECE6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {isIos ? (
            <>
              <p className="text-xs leading-relaxed text-[#6B7280]">
                iPhone&apos;da uygulamayı ana ekrana eklemek için Safari&apos;de
                şu 3 adımı izleyin:
              </p>

              <ol className="space-y-3 rounded-2xl border border-[#E7E5E0] bg-white p-4 text-sm text-[#111827]">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                    1
                  </span>
                  <span className="leading-snug">
                    Alttaki{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold">
                      Paylaş <Share className="inline h-4 w-4 text-[#059669]" />
                    </strong>{' '}
                    simgesine dokunun.
                  </span>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                    2
                  </span>
                  <span className="leading-snug">
                    Aşağı kaydırıp{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold">
                      Ana Ekrana Ekle{' '}
                      <PlusSquare className="inline h-4 w-4 text-[#059669]" />
                    </strong>{' '}
                    seçeneğine dokunun.
                  </span>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                    3
                  </span>
                  <span className="leading-snug">
                    Sağ üstteki <strong>Ekle</strong> butonuna dokunun. Artık
                    internet olmadan da tam ekran açılır.
                  </span>
                </li>
              </ol>
            </>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-[#6B7280]">
                Tarayıcınızdan ana ekrana uygulama olarak eklemek için şu
                adımları izleyebilirsiniz:
              </p>

              <ol className="space-y-3 rounded-2xl border border-[#E7E5E0] bg-white p-4 text-sm text-[#111827]">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                    1
                  </span>
                  <span className="leading-snug">
                    Tarayıcı menüsünü açın (Android Chrome&apos;da sağ üstteki{' '}
                    <strong className="inline-flex items-center font-semibold">
                      <MoreVertical className="inline h-4 w-4 text-[#059669]" />
                    </strong>
                    , iPhone Safari&apos;de alttaki{' '}
                    <strong className="inline-flex items-center gap-0.5 font-semibold">
                      Paylaş <Share className="inline h-3.5 w-3.5 text-[#059669]" />
                    </strong>
                    ).
                  </span>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                    2
                  </span>
                  <span className="leading-snug">
                    <strong>&quot;Uygulamayı yükle&quot;</strong> veya{' '}
                    <strong>&quot;Ana ekrana ekle&quot;</strong> seçeneğine
                    dokunup onaylayın.
                  </span>
                </li>
              </ol>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full rounded-xl bg-[#111827] text-sm font-medium text-white transition active:scale-[0.98]"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
}
