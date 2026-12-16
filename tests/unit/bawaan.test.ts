import { describe, expect, it } from 'vitest';
import { muatBawaan } from '../../src/efek/bawaan';
import { KELOMPOK } from '../../src/efek/format';

describe('efek bawaan', () => {
  const { efek, galat } = muatBawaan();

  it('bawaan_valid_dan_unik', () => {
    expect(galat).toEqual([]);
    expect(efek.length).toBeGreaterThan(0);
    expect(new Set(efek.map((e) => e.id)).size).toBe(efek.length);
    expect(new Set(efek.map((e) => e.nama.toLowerCase())).size).toBe(efek.length);
    for (const e of efek) expect(e.sinonim.length, e.id).toBeGreaterThanOrEqual(2);
  });

  it('resep_hanya_merujuk_efek_yang_ada', () => {
    const ids = new Set(efek.map((e) => e.id));
    for (const e of efek) for (const r of e.resep ?? []) expect(ids.has(r.efekId), `${e.id} → ${r.efekId}`).toBe(true);
  });

  it('berkas_di_folder_kelompoknya', () => {
    for (const e of efek) expect(KELOMPOK).toContain(e.kelompok);
  });
});

describe('jumlah efek per kelompok', () => {
  const { efek } = muatBawaan();
  const jumlah = (k: string) => efek.filter((e) => e.kelompok === k).length;
  it('kelompok_gerak_minimal', () => expect(jumlah('gerak')).toBeGreaterThanOrEqual(20));
  it('kelompok_fokus_minimal', () => expect(jumlah('fokus')).toBeGreaterThanOrEqual(10));
  it('kelompok_warna_minimal', () => expect(jumlah('warna')).toBeGreaterThanOrEqual(30));
  it('kelompok_tekstur_minimal', () => expect(jumlah('tekstur')).toBeGreaterThanOrEqual(20));
  it('kelompok_transisi_minimal', () => expect(jumlah('transisi')).toBeGreaterThanOrEqual(25));
  it('kelompok_teks_minimal', () => expect(jumlah('teks')).toBeGreaterThanOrEqual(15));
  it('lut_bawaan_ringkas', () => {
    for (const e of efek.filter((x) => x.lut)) expect(e.lut!.length, e.id).toBeLessThan(150_000);
  });
});
