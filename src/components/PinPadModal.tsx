import { useCallback, useEffect, useState } from 'react';
import { Delete, X } from 'lucide-react';
import type { Profile } from '../domain/schema';
import { getProfileInitial } from '../lib/format';
import { verifyPin } from '../storage/pin';

interface PinPadModalProps {
  profile: Profile;
  onSuccess: (profile: Profile) => void;
  onClose: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinPadModal({ profile, onSuccess, onClose }: PinPadModalProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleDigit = useCallback(
    async (digit: string) => {
      if (checking || digits.length >= 4) return;
      const next = digits + digit;
      setDigits(next);
      setError(null);

      if (next.length === 4) {
        setChecking(true);
        try {
          const valid =
            profile.pinHash !== null && (await verifyPin(next, profile.pinHash));
          if (valid) {
            onSuccess(profile);
          } else {
            setError('PIN kodu hatalı. Tekrar deneyin.');
            setDigits('');
          }
        } finally {
          setChecking(false);
        }
      }
    },
    [checking, digits, onSuccess, profile],
  );

  const handleBackspace = useCallback(() => {
    if (checking) return;
    setDigits((prev) => prev.slice(0, -1));
    setError(null);
  }, [checking]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        void handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleDigit, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/40 p-4 backdrop-blur-[2px]"
    >
      <div className="safe-pb w-full max-w-xs rounded-3xl border border-[#E7E5E0] bg-[#FAF9F6] p-6 shadow-xl">
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#6B7280] transition hover:bg-[#EFECE6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-semibold text-white"
            style={{ backgroundColor: profile.avatarColor }}
          >
            {getProfileInitial(profile.name)}
          </div>
          <h2
            id="pin-modal-title"
            className="mt-3 text-lg font-semibold text-[#111827]"
          >
            {profile.name}
          </h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            4 haneli PIN kodunuzu girin
          </p>

          <div
            className="mt-6 flex items-center justify-center gap-3"
            aria-label="PIN haneleri"
          >
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full border transition ${
                  idx < digits.length
                    ? 'border-[#111827] bg-[#111827]'
                    : error
                      ? 'border-[#E11D48] bg-transparent'
                      : 'border-[#D1CFC7] bg-white'
                }`}
              />
            ))}
          </div>

          <div className="mt-3 min-h-[20px]">
            {error && (
              <p role="alert" className="text-xs font-medium text-[#E11D48]">
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={checking}
              onClick={() => void handleDigit(digit)}
              className="flex h-14 items-center justify-center rounded-2xl border border-[#E7E5E0] bg-white text-xl font-medium text-[#111827] transition active:scale-95 active:bg-[#F3F2EE]"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="flex h-14 items-center justify-center rounded-2xl text-xs font-medium text-[#6B7280] transition hover:bg-[#EFECE6]"
          >
            İptal
          </button>
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleDigit('0')}
            className="flex h-14 items-center justify-center rounded-2xl border border-[#E7E5E0] bg-white text-xl font-medium text-[#111827] transition active:scale-95 active:bg-[#F3F2EE]"
          >
            0
          </button>
          <button
            type="button"
            disabled={checking}
            onClick={handleBackspace}
            aria-label="Sil"
            className="flex h-14 items-center justify-center rounded-2xl text-[#6B7280] transition active:scale-95 hover:bg-[#EFECE6] hover:text-[#111827]"
          >
            <Delete className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
