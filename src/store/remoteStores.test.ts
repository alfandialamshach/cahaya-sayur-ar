import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePartnerStore } from './partnerStore';
import { usePromoStore } from './promoStore';
import { useStoreSettings } from './settingsStore';
import { useToastStore } from './toastStore';

const ok = (data: unknown) => ({ ok: true, json: async () => ({ data }) });
const fail = (error: string) => ({ ok: false, json: async () => ({ error }) });

beforeEach(() => {
  usePartnerStore.setState({ partners: [] });
  usePromoStore.setState({ promos: [] });
  useToastStore.setState({ toasts: [] });
});
afterEach(() => vi.restoreAllMocks());

describe('usePartnerStore', () => {
  it('load mengisi daftar dari server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok([{ id: 1, name: 'A', category: 'Warung & Resto' }])));
    await usePartnerStore.getState().load();
    expect(usePartnerStore.getState().partners).toHaveLength(1);
  });

  it('load gagal mempertahankan daftar lama', async () => {
    usePartnerStore.setState({ partners: [{ id: 9, name: 'Lama', category: 'Warung & Resto' }] });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await usePartnerStore.getState().load();
    expect(usePartnerStore.getState().partners[0].name).toBe('Lama');
  });

  it('addPartner gagal: mengembalikan false dan menampilkan pesan server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail('nama mitra wajib diisi')));
    const result = await usePartnerStore.getState().addPartner({ name: '', category: 'Warung & Resto' });
    expect(result).toBe(false);
    expect(useToastStore.getState().toasts[0].message).toBe('nama mitra wajib diisi');
  });

  it('updatePartner mengirim objek lengkap (gabungan data lama dan baru)', async () => {
    usePartnerStore.setState({ partners: [{ id: 5, name: 'Lama', category: 'Warung & Resto', description: 'd' }] });
    const fetchMock = vi.fn().mockResolvedValue(ok([]));
    vi.stubGlobal('fetch', fetchMock);
    await usePartnerStore.getState().updatePartner(5, { name: 'Baru' });
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toMatchObject({ name: 'Baru', description: 'd', category: 'Warung & Resto' });
  });
});

describe('usePromoStore', () => {
  it('addPromoCode mengirim kode huruf besar tanpa spasi', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok([]));
    vi.stubGlobal('fetch', fetchMock);
    await usePromoStore.getState().addPromoCode({
      code: '  hemat5 ',
      discountType: 'fixed',
      discountValue: 5000,
      minSubtotal: 0,
      isActive: true,
      description: '',
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).code).toBe('HEMAT5');
  });
});

describe('useStoreSettings', () => {
  it('load menerapkan status toko dari server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ isClosed: true, closedNotice: 'libur', reopenDate: '' })));
    await useStoreSettings.getState().load();
    expect(useStoreSettings.getState()).toMatchObject({ isClosed: true, closedNotice: 'libur' });
  });
});
