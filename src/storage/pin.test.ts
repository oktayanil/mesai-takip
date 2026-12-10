import { beforeEach, describe, expect, it } from 'vitest';
import {
  getActiveProfileId,
  hashPin,
  setActiveProfileId,
  verifyPin,
} from './pin';

describe('Web Crypto PIN koruması ve aktif profil oturumu', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('4 haneli PIN kodunu tuzlayarak hashler ve doğru PIN ile doğrular', async () => {
    const hash1 = await hashPin('1974');
    const hash2 = await hashPin('1974');

    expect(hash1).toMatch(/^pbkdf2:100000:[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(hash1).not.toBe(hash2);
    expect(await verifyPin('1974', hash1)).toBe(true);
    expect(await verifyPin('1974', hash2)).toBe(true);
  });

  it('yanlış veya geçersiz PIN girişlerini reddeder', async () => {
    const hash = await hashPin('2468');
    expect(await verifyPin('2469', hash)).toBe(false);
    expect(await verifyPin('123', hash)).toBe(false);
    expect(await verifyPin('abcd', hash)).toBe(false);
    expect(await verifyPin('2468', 'bozuk-hash')).toBe(false);
  });

  it('4 haneli olmayan PIN hashleme girişiminde hata fırlatır', async () => {
    await expect(hashPin('12')).rejects.toThrow();
    await expect(hashPin('12a4')).rejects.toThrow();
  });

  it('aktif profil kimliğini localStorage içinde saklar ve temizler', () => {
    expect(getActiveProfileId()).toBeNull();
    setActiveProfileId('profile-1');
    expect(getActiveProfileId()).toBe('profile-1');
    setActiveProfileId(null);
    expect(getActiveProfileId()).toBeNull();
  });
});
