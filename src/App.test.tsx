import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { createProfile, resetDbForTests, saveWorkEntry } from './storage/db';

describe('Uçtan uca uygulama akışı (App)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetDbForTests();
  });

  it('6 adımlı sihirbazla profil oluşturur, mesai ve kesinti girince canlı istatistikleri anında günceller', async () => {
    render(<App todayISO="2026-12-10" />);

    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: /İlk Profili Oluştur/i }),
    );

    // Adım 1: Profil Adı
    await user.type(screen.getByLabelText('Profil Adı'), 'Ahmet');
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 2: Saatlik ücret = 150 TL
    await user.type(screen.getByLabelText(/Normal Saatlik Ücret/i), '150');
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 3: Günlük saat = 8s (yevmiye = 1200 TL)
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 4: 5 gün (Pzt-Cum) + sadece çalışma günleri (Aralık 2026: 23 iş günü = ₺27.600)
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 5: Katsayılar (varsayılan hafta içi 1.5x)
    await user.click(screen.getByRole('button', { name: /Devam Et/i }));

    // Adım 6: Tamamla
    await user.click(
      screen.getByRole('button', { name: /Profili Oluştur ve Başla/i }),
    );

    expect(await screen.findByTestId('grand-total')).toHaveTextContent(
      '₺27.600',
    );

    // 10 Aralık'a 2 saat hafta içi mesai (+450 TL) ekle
    const dec10 = document.querySelector('button[data-date="2026-12-10"]')!;
    await user.click(dec10);
    await user.click(screen.getByRole('button', { name: '2s' }));
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(screen.getByTestId('grand-total')).toHaveTextContent('₺28.050');
    });
    expect(screen.getByTestId('overtime-pay')).toHaveTextContent('₺450');

    // 11 Aralık'a tam gün kesinti (-1.200 TL) ekle
    const dec11 = document.querySelector('button[data-date="2026-12-11"]')!;
    await user.click(dec11);
    await user.click(
      screen.getByRole('button', { name: /Tam Gün Kesinti/i }),
    );
    await user.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(screen.getByTestId('grand-total')).toHaveTextContent('₺26.850');
    });
    expect(screen.getByTestId('deduction-total')).toHaveTextContent('-₺1.200');
  });

  it('Geçmiş Aylar görünümünden geçmiş bir dönemi açar ve Profil Değiştir ile çıkış yapar', async () => {
    const user1 = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
      workDaysOfWeek: [0, 1, 2, 3, 4],
      restDayPayMode: 'workdays_only',
      weekdayMultiplier: 1.5,
    });
    // Kasım 2026: 21 iş günü (21 × 1200 = 25.200) + 15 Kas Pazar 4s (4 × 150 × 2 = 1.200) = 26.400
    await saveWorkEntry(user1.id, '2026-11-15', { overtimeHours: 4 });

    render(<App todayISO="2026-12-10" />);

    const user = userEvent.setup();
    await user.click(await screen.findByText('Ahmet'));

    expect(await screen.findByText('Aralık 2026')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Geçmiş Aylar/i }));
    expect(await screen.findByText('Kasım 2026')).toBeInTheDocument();

    await user.click(screen.getByText('Kasım 2026'));
    expect(await screen.findByTestId('overtime-pay')).toHaveTextContent('₺1.200');
    expect(screen.getByTestId('grand-total')).toHaveTextContent('₺26.400');

    await user.click(screen.getByRole('button', { name: 'Profil Değiştir' }));
    expect(await screen.findByText('Kim giriş yapıyor?')).toBeInTheDocument();
  });
});
