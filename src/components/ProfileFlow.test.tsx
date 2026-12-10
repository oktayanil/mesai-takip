import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProfile, resetDbForTests } from '../storage/db';
import { PinPadModal } from './PinPadModal';
import { ProfileFormModal } from './ProfileFormModal';
import { ProfileSelectScreen } from './ProfileSelectScreen';

describe('Profil seçim, adım adım kayıt sihirbazı ve PIN bileşenleri', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetDbForTests();
  });

  it('boş durumda karşılama ekranı ve ilk profil butonunu gösterir', () => {
    render(
      <ProfileSelectScreen
        profiles={[]}
        onSelectProfile={vi.fn()}
        onCreateNew={vi.fn()}
      />,
    );

    expect(screen.getByText('Hoş Geldiniz')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /İlk Profili Oluştur/i }),
    ).toBeInTheDocument();
  });

  it('kayıtlı profilleri kart olarak ve PIN kilit simgesiyle listeler', async () => {
    const user1 = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
      pin: '1234',
    });
    const user2 = await createProfile({
      name: 'Ayşe',
      hourlyRate: 120,
      dailyWorkHours: 8,
    });

    const onSelect = vi.fn();
    render(
      <ProfileSelectScreen
        profiles={[user1, user2]}
        onSelectProfile={onSelect}
        onCreateNew={vi.fn()}
      />,
    );

    expect(screen.getByText('Ahmet')).toBeInTheDocument();
    expect(screen.getByText('Ayşe')).toBeInTheDocument();
    expect(screen.getByLabelText('PIN korumalı')).toBeInTheDocument();
    expect(screen.getByText('Yeni Profil Ekle')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByText('Ayşe'));
    expect(onSelect).toHaveBeenCalledWith(user2);
  });

  it('PIN ekranında yanlış PIN girilince uyarı verir, doğru PIN ile giriş yapar', async () => {
    const user1 = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
      pin: '2580',
    });

    const onSuccess = vi.fn();
    render(
      <PinPadModal profile={user1} onSuccess={onSuccess} onClose={vi.fn()} />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '1' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'PIN kodu hatalı',
    );
    expect(onSuccess).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '8' }));
    await user.click(screen.getByRole('button', { name: '0' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(user1);
    });
  });

  it('6 adımlı kayıt sihirbazında yevmiyeden saatlik ücret hesaplayarak tüm formül değişkenleriyle profil oluşturur', async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <ProfileFormModal
        mode="create"
        todayISO="2026-12-10"
        onCreate={onCreate}
        onClose={onClose}
      />,
    );

    const user = userEvent.setup();

    // Adım 1: Boş ad doğrulaması sonra ad girme
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Profil adı boş olamaz.',
    );
    await user.type(screen.getByLabelText('Profil Adı'), 'Ahmet');
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 2: Yevmiyeden saatlik ücret hesaplama yardımcısı (1200 / 8 = 150)
    await user.click(
      screen.getByRole('button', {
        name: /Saatlik ücretimi bilmiyorum/i,
      }),
    );
    await user.type(screen.getByLabelText('Günlük Yevmiye (₺)'), '1200');
    await user.click(
      screen.getByRole('button', { name: /Saatlik Ücreti Hesapla ve Uygula/i }),
    );
    expect(screen.getByLabelText(/Normal Saatlik Ücret/i)).toHaveValue('150');
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 3: Günlük çalışma saati -> 1 günlük yevmiye önizlemesi ₺1.200
    expect(screen.getByTestId('wizard-daily-wage-preview')).toHaveTextContent(
      '₺1.200',
    );
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 4: Haftalık çalışma düzeni (6 gün Pzt-Cmt seç)
    await user.click(screen.getByRole('button', { name: /6 gün/i }));
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 5: Fazla mesai katsayıları (canlı ₺225 önizlemesi)
    expect(screen.getAllByText(/1 saat = ₺225/i).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 6: Kesim günü ve PIN olmadan tamamla
    await user.click(
      screen.getByRole('button', { name: /Profili Oluştur ve Başla/i }),
    );

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Ahmet',
          hourlyRate: 150,
          dailyWorkHours: 8,
          workDaysOfWeek: [0, 1, 2, 3, 4, 5],
          restDayPayMode: 'fixed_30_days',
          weekdayMultiplier: 1.5,
          saturdayMultiplier: 1.5,
          sundayMultiplier: 2,
          holidayMultiplier: 2,
          cutoffDay: 1,
          pin: null,
        }),
      );
    });
    expect(onClose).toHaveBeenCalled();
  });
});
