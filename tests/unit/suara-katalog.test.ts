import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KATALOG_SUARA, KATEGORI_SUARA, cariSuara } from '../../src/suara/katalog';

describe('katalog suara efek', () => {
  it('suara_lengkap_unik_dan_berkasnya_ada', () => {
    expect(KATALOG_SUARA.length).toBeGreaterThanOrEqual(50);
    expect(new Set(KATALOG_SUARA.map((s) => s.id)).size).toBe(KATALOG_SUARA.length);
    expect(new Set(KATALOG_SUARA.map((s) => s.nama.toLowerCase())).size).toBe(KATALOG_SUARA.length);
    const kategori = new Set(KATEGORI_SUARA.map((k) => k.id));
    for (const s of KATALOG_SUARA) {
      expect(existsSync(`public/suara/${s.id}.ogg`), s.id).toBe(true);
      expect(kategori.has(s.kategori), s.id).toBe(true);
      expect(s.durasi, s.id).toBeGreaterThan(0);
      expect(s.sinonim.length, s.id).toBeGreaterThanOrEqual(2);
      expect(s.sumber, s.id).toMatch(/^Kenney, /);
    }
    // Tidak ada berkas yatim, dan paket tetap kecil.
    const berkas = readdirSync('public/suara');
    expect(berkas.sort()).toEqual(KATALOG_SUARA.map((s) => `${s.id}.ogg`).sort());
    const total = berkas.reduce((n, f) => n + statSync(`public/suara/${f}`).size, 0);
    expect(total).toBeLessThan(2 * 1024 * 1024);
    expect(existsSync('public/lisensi/kenney-CC0.txt')).toBe(true);
  });

  it('cari_suara_lewat_nama_dan_sinonim', () => {
    expect(cariSuara('whoosh').map((s) => s.id)).toContain('wus-naik-1');
    expect(cariSuara('Dentum').map((s) => s.id)).toEqual(['dentum-1', 'dentum-2']);
    expect(cariSuara('')).toHaveLength(KATALOG_SUARA.length);
  });
});
