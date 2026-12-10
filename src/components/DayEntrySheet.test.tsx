import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type {
  CompensationSnapshot,
  Profile,
  WorkEntry,
} from '../domain/schema';
import { DayEntrySheet } from './DayEntrySheet';

const profile: Profile = {
  id: 'p1',
  name: 'Ahmet',
  avatarColor: '#0F766E',
  pinHash: null,
  hourlyRate: 150,
  dailyWorkHours: 8,
  dailyWage: 1200,
  workDaysOfWeek: [0, 1, 2, 3, 4],
  restDayPayMode: 'workdays_only',
  weekdayMultiplier: 1.5,
  saturdayMultiplier: 1.5,
  sundayMultiplier: 2,
  holidayMultiplier: 2,
  cutoffDay: 1,
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
};

const comp: CompensationSnapshot = {
  hourlyRate: 150,
  dailyWorkHours: 8,
  dailyWage: 1200,
  workDaysOfWeek: [0, 1, 2, 3, 4],
  restDayPayMode: 'workdays_only',
};

describe('Gün düzenleme çekmecesi (DayEntrySheet)', () => {
  it('hızlı saat butonu ve kısa not ile mesai kaydeder', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <DayEntrySheet
        profile={profile}
        workDate="2026-12-09"
        effectiveComp={comp}
        onSave={onSave}
        onClear={vi.fn()}
        onClose={onClose}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '2s' }));
    await user.type(screen.getByLabelText(/Kısa Not/i), 'gece vardiyası');
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        '2026-12-09',
        expect.objectContaining({
          overtimeHours: 2,
          deductionType: 'none',
          note: 'gece vardiyası',
        }),
      );
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('tatil gününde Tam Vardiya hızlı butonunu gösterir ve tek dokunuşla 8 saat mesai kaydeder', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <DayEntrySheet
        profile={profile}
        workDate="2026-12-12" // Cumartesi (tatil günü)
        effectiveComp={comp}
        onSave={onSave}
        onClear={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Normal Tatil Günü')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', { name: /Tam Vardiya \(8 saat\)/i }),
    );
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        '2026-12-12',
        expect.objectContaining({
          overtimeHours: 8,
        }),
      );
    });
  });

  it('24 saatten büyük mesai girişini Türkçe hata ile reddeder', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <DayEntrySheet
        profile={profile}
        workDate="2026-12-09"
        effectiveComp={comp}
        onSave={onSave}
        onClear={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Mesai Süresi/i), '25');
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mesai saati 0 ile 24 arasında olmalıdır.',
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('tam gün kesinti seçildiğinde mesai girişini kilitler ve Günü Temizle aksiyonunu destekler', async () => {
    const existing: WorkEntry = {
      id: 'e1',
      profileId: 'p1',
      workDate: '2026-12-10',
      overtimeHours: 3,
      dayType: 'weekday',
      isHolidayOverride: null,
      appliedHourlyRate: 150,
      appliedMultiplier: 1.5,
      overtimePay: 675,
      deductionType: 'none',
      deductionDays: 0,
      deductionAmount: 0,
      note: null,
      createdAt: '2026-12-10T18:00:00.000Z',
      updatedAt: '2026-12-10T18:00:00.000Z',
    };
    const onClear = vi.fn().mockResolvedValue(undefined);

    render(
      <DayEntrySheet
        profile={profile}
        workDate="2026-12-10"
        effectiveComp={comp}
        existingEntry={existing}
        onSave={vi.fn()}
        onClear={onClear}
        onClose={vi.fn()}
      />,
    );

    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', { name: /Tam Gün Kesinti/i }),
    );
    expect(screen.getByLabelText(/Mesai Süresi/i)).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Günü Temizle/i }));
    await waitFor(() => {
      expect(onClear).toHaveBeenCalledWith('2026-12-10');
    });
  });

  it('resmi tatil gününde otomatik Resmi Tatil katsayısını önerir ve özel katsayı girişine izin verir', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <DayEntrySheet
        profile={profile}
        workDate="2026-10-29"
        effectiveComp={comp}
        onSave={onSave}
        onClear={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/Resmi Tatil · 2x/i)).toBeInTheDocument();
    expect(screen.getByText('Cumhuriyet Bayramı')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', {
        name: /Bu güne özel katsayı, ücret veya resmi tatil/i,
      }),
    );
    await user.type(screen.getByLabelText('Özel Katsayı'), '1,75');
    await user.click(screen.getByRole('button', { name: '2s' }));
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        '2026-10-29',
        expect.objectContaining({
          overtimeHours: 2,
          customMultiplier: 1.75,
        }),
      );
    });
  });
});
