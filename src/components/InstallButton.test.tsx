import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { BeforeInstallPromptEvent } from '../hooks/usePwaInstall';
import { resetDbForTests } from '../storage/db';

describe('Uygulamayı Telefona Yükle (PWA Kurulum Butonu)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetDbForTests();
  });

  it('Android beforeinstallprompt olayında butona tıklanınca yerel yükleme penceresini açar', async () => {
    render(<App todayISO="2026-12-10" />);
    const installBtn = await screen.findByRole('button', {
      name: /Uygulamayı Telefona Yükle/i,
    });

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const fakeEvent = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;
    Object.assign(fakeEvent, {
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    });

    act(() => {
      window.dispatchEvent(fakeEvent);
    });

    const user = userEvent.setup();
    await user.click(installBtn);

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
    });

    // Kabul edildikten sonra buton otomatik gizlenmelidir
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Uygulamayı Telefona Yükle/i }),
      ).not.toBeInTheDocument();
    });
  });

  it('yerel yükleme olayı yokken (iPhone Safari gibi) butona tıklanınca kurulum rehberi açılır', async () => {
    render(<App todayISO="2026-12-10" />);
    const installBtn = await screen.findByRole('button', {
      name: /Uygulamayı Telefona Yükle/i,
    });

    const user = userEvent.setup();
    await user.click(installBtn);

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      /Uygulamayı Telefona Yükle/i,
    );
    expect(screen.getByRole('button', { name: 'Anladım' })).toBeInTheDocument();
  });
});
