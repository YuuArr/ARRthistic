import { describe, expect, it } from 'vitest';
import { muatBawaan } from '../../src/efek/bawaan';
import { KELOMPOK } from '../../src/efek/format';
import { bacaCube } from '../../src/efek/cube';

describe('efek bawaan', () => {
  const { efek, galat } = muatBawaan();

  it('bawaan_valid_dan_unik', () => {
    expect(galat).toEqual([]);
    expect(efek.length).toBeGreaterThan(0);
    expect(new Set(efek.map((e) => e.id)).size).toBe(efek.length);
    expect(new Set(efek.map((e) => e.nama.toLowerCase())).size).toBe(efek.length);
    for (const e of efek) expect(e.sinonim.length, e.id).toBeGreaterThanOrEqual(2);
  });

  it('lut_film_t3mujinpack_utuh_dan_sumbunya_benar', () => {
    const film = efek.filter((e) => e.shader?.includes('t3mujinpack'));
    expect(film.length).toBe(51);
    for (const e of film) {
      const l = bacaCube(e.lut ?? '');
      expect(l.ukuran, e.id).toBe(17);
      const n = l.ukuran - 1;
      const px = (r: number, g: number, b: number) => {
        const i = ((b * l.ukuran + g) * l.ukuran + r) * 3;
        return [l.data[i], l.data[i + 1], l.data[i + 2]];
      };
      const [mr, mg, mb] = px(n, 0, 0);
      const [br, bg, bb] = px(0, 0, n);
      if (e.id.startsWith('film-') && Math.abs(mr - mg) < 0.01 && Math.abs(mg - mb) < 0.01) {
        // hitam putih: merah dan biru sama-sama abu-abu
        expect(Math.abs(br - bb), e.id).toBeLessThan(0.01);
      } else {
        expect(mr, e.id).toBeGreaterThan(Math.max(mg, mb) + 0.5);
        expect(bb, e.id).toBeGreaterThan(Math.max(br, bg) + 0.5);
      }
      const [pr, pg, pb] = px(n, n, n);
      // Putih tetap terang. Portra NC asli memang berhenti di ±0,89.
      expect(Math.min(pr, pg, pb), e.id).toBeGreaterThan(0.85);
    }
  });

  it('koreksi_warna_setara_lumetri_dasar', () => {
    const k = efek.find((e) => e.id === 'koreksi-warna')!;
    const ids = k.parameter.map((p) => p.id);
    // id lama tetap agar proyek lama terbuka sama persis
    for (const id of ['eksposur', 'kontras', 'saturasi', 'suhu', 'tint']) expect(ids).toContain(id);
    for (const id of ['sorotan', 'bayangan', 'putih', 'hitam', 'vibrance']) expect(ids).toContain(id);
    expect(k.sinonim).toContain('lumetri');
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
