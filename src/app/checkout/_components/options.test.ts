import { describe, expect, it } from 'vitest';
import { validateRecipient, type RecipientForm } from './options';

const valid: RecipientForm = {
  fullName: 'Budi',
  whatsapp: '081329990699',
  address: 'Jl. Mawar 1',
  subDistrict: 'Wangon',
  city: 'Banyumas',
  notes: '',
  zoneId: 'wangon-kota',
};

describe('validateRecipient', () => {
  it('formulir lengkap valid', () => {
    expect(validateRecipient(valid)).toEqual({});
  });

  it('bidang wajib kosong atau hanya spasi menghasilkan galat per bidang', () => {
    const e = validateRecipient({ ...valid, fullName: '  ', address: '', subDistrict: ' ', city: '' });
    expect(Object.keys(e).sort()).toEqual(['address', 'city', 'fullName', 'subDistrict']);
  });

  it.each(['081329990699', '+6281329990699', '6281329990699', '0813-2999-0699'])('nomor WA %s diterima', (wa) => {
    expect(validateRecipient({ ...valid, whatsapp: wa }).whatsapp).toBeUndefined();
  });

  it.each(['', '0813', 'abcdef', '08132999069912345678'])('nomor WA "%s" ditolak', (wa) => {
    expect(validateRecipient({ ...valid, whatsapp: wa }).whatsapp).toBeTruthy();
  });
});
