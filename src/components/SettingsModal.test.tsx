import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exportBackup } from '../storage/backup';
import {
  createProfile,
  listProfiles,
  resetDbForTests,
  saveWorkEntry,
} from '../storage/db';
import { SettingsModal } from './SettingsModal';

describe('Ayarlar ve Yedekleme arayüzü (SettingsModal)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetDbForTests();
  });

  it('geçersiz JSON dosyası seçildiğinde mevcut verileri koruyup hata gösterir', async () => {
    const profile = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
    });

    render(
      <SettingsModal
        profile={profile}
        onEditProfile={vi.fn()}
        onBackupRestored={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const fileInput = screen.getByLabelText('JSON yedek dosyası seç');
    const badFile = new File(['{bozuk'], 'bozuk.json', {
      type: 'application/json',
    });
    Object.defineProperty(badFile, 'text', {
      value: () => Promise.resolve('{bozuk'),
    });

    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Geçersiz JSON dosyası/i,
    );
    expect(await listProfiles()).toHaveLength(1);
  });

  it('geçerli JSON yedeğini onay alarak geri yükler ve iPhone Ana Ekrana Ekle kartını gösterir', async () => {
    const user1 = await createProfile({
      name: 'Ahmet',
      hourlyRate: 150,
      dailyWorkHours: 8,
    });
    await saveWorkEntry(user1.id, '2026-12-10', { overtimeHours: 3 });

    const snapshot = JSON.stringify(await exportBackup());
    await resetDbForTests();

    const user2 = await createProfile({
      name: 'Ayşe',
      hourlyRate: 120,
      dailyWorkHours: 8,
    });

    const onBackupRestored = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsModal
        profile={user2}
        onEditProfile={vi.fn()}
        onBackupRestored={onBackupRestored}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Uygulamayı Telefona Yükle')).toBeInTheDocument();

    const fileInput = screen.getByLabelText('JSON yedek dosyası seç');
    const goodFile = new File([snapshot], 'mesai-yedek-2026-12-10.json', {
      type: 'application/json',
    });
    Object.defineProperty(goodFile, 'text', {
      value: () => Promise.resolve(snapshot),
    });

    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    expect(
      await screen.findByText(/1 profil ve 1 günlük kayıt bulunuyor/i),
    ).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Evet, Geri Yükle' }));

    await waitFor(() => {
      expect(onBackupRestored).toHaveBeenCalled();
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Yedek başarıyla geri yüklendi.',
    );

    const restored = await listProfiles();
    expect(restored).toHaveLength(1);
    expect(restored[0].name).toBe('Ahmet');
  });
});
