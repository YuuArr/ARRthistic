import { beforeEach, describe, expect, it } from 'vitest';
import { aturUkuran, bacaTataLetak, pindahKe, simpanTataLetak, sembunyikan, slotDari, TATA_BAWAAN, terlihat } from '../../src/ui/tata-letak';

const isi = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => isi.get(k) ?? null,
  setItem: (k: string, v: string) => void isi.set(k, v),
  removeItem: (k: string) => void isi.delete(k),
  clear: () => isi.clear(),
  key: () => null,
  length: 0,
} as Storage;

describe('tata letak', () => {
  beforeEach(() => isi.clear());

  it('pindah_menukar_dengan_panel_di_tujuan', () => {
    const t = pindahKe(TATA_BAWAAN, 'timeline', 'kiri');
    expect(t.slot).toEqual({ kiri: 'timeline', tengah: 'pratinjau', kanan: 'pengaturan', bawah: 'bahan' });
    expect(slotDari(t, 'bahan')).toBe('bawah');
    expect(pindahKe(t, 'timeline', 'kiri')).toBe(t); // sudah di sana
  });

  it('ukuran_dijepit', () => {
    expect(aturUkuran(TATA_BAWAAN, 'kiri', 10).kiri).toBe(160);
    expect(aturUkuran(TATA_BAWAAN, 'kanan', 5000).kanan).toBe(560);
    expect(aturUkuran(TATA_BAWAAN, 'bawah', 300).bawah).toBe(300);
    expect(aturUkuran(TATA_BAWAAN, 'bawah', 20).bawah).toBe(140);
  });

  it('sembunyi_hanya_bahan_dan_pengaturan', () => {
    const t = sembunyikan(TATA_BAWAAN, 'bahan', true);
    expect(terlihat(t, 'bahan')).toBe(false);
    expect(sembunyikan(t, 'bahan', false).sembunyi).toEqual([]);
    expect(sembunyikan(TATA_BAWAAN, 'pratinjau', true)).toBe(TATA_BAWAAN);
    expect(sembunyikan(TATA_BAWAAN, 'timeline', true)).toBe(TATA_BAWAAN);
  });

  it('simpan_baca_dan_data_rusak_kembali_bawaan', () => {
    const t = aturUkuran(pindahKe(TATA_BAWAAN, 'bahan', 'kanan'), 'kiri', 300);
    simpanTataLetak(t);
    expect(bacaTataLetak()).toEqual(t);
    isi.set('arrthistic.tataLetak', '{rusak');
    expect(bacaTataLetak()).toEqual(TATA_BAWAAN);
    // Panel dobel / hilang → bawaan.
    isi.set('arrthistic.tataLetak', JSON.stringify({ ...TATA_BAWAAN, slot: { kiri: 'bahan', tengah: 'bahan', kanan: 'pengaturan', bawah: 'timeline' } }));
    expect(bacaTataLetak()).toEqual(TATA_BAWAAN);
  });
});
