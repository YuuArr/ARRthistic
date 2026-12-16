import { beforeEach, describe, expect, it } from 'vitest';
import { BackendPalsu } from '../../src/backend-palsu';
import type { DefEfek } from '../../src/efek/format';
import { buatResep, muatEfekPengguna, pasangBerkas } from '../../src/efek/pasang';
import { Pustaka } from '../../src/efek/pustaka';
import { tulisCube, keCube } from '../../src/efek/lut';
import { readFileSync } from 'node:fs';

const zoomUji = readFileSync('tests/fixtures/efek/zoom-uji.efek', 'utf8');
const lolos = () => null;

describe('pasang efek', () => {
  let b: BackendPalsu;
  let pustaka: Pustaka;
  beforeEach(() => {
    b = new BackendPalsu();
    pustaka = new Pustaka();
    pustaka.tambah({ ...(JSON.parse(zoomUji) as DefEfek), id: 'bawaan-a' }, 'bawaan');
  });

  it('efek_sah_dipasang_dan_disimpan', async () => {
    b.berkas.set('C:/e/zoom.efek', zoomUji);
    const h = await pasangBerkas('C:/e/zoom.efek', b, pustaka, lolos);
    expect(h.ok).toBe(true);
    expect(pustaka.sumber('zoom-uji')).toBe('pengguna');
    expect(b.efek.get('zoom-uji')).toBe(zoomUji);
  });

  it('efek_rusak_ditolak_dengan_pesan', async () => {
    b.berkas.set('C:/e/rusak.efek', '{"format":1,');
    const h = await pasangBerkas('C:/e/rusak.efek', b, pustaka, lolos);
    expect(h).toEqual({ ok: false, pesan: 'Efek tidak bisa dipasang (rusak.efek): Berkas efek bukan JSON yang sah.' });
    expect(b.efek.size).toBe(0);
  });

  it('shader_gagal_kompilasi_ditolak', async () => {
    b.berkas.set('C:/e/zoom.efek', zoomUji);
    const h = await pasangBerkas('C:/e/zoom.efek', b, pustaka, () => 'ERROR: 0:3 sintaks');
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toContain('Shader gagal dikompilasi: ERROR: 0:3 sintaks');
    expect(pustaka.dapat('zoom-uji')).toBeUndefined();
  });

  it('id_bawaan_tidak_boleh_ditimpa', async () => {
    b.berkas.set('C:/e/a.efek', zoomUji.replace('"zoom-uji"', '"bawaan-a"'));
    const h = await pasangBerkas('C:/e/a.efek', b, pustaka, lolos);
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toContain('sudah dipakai efek bawaan');
  });

  it('cube_jadi_efek_warna', async () => {
    b.berkas.set('C:/lut/Hangat.cube', tulisCube(keCube(5, (r, g, bl) => [r, g, bl * 0.8]), 'Hangat'));
    const h = await pasangBerkas('C:/lut/Hangat.cube', b, pustaka, lolos);
    expect(h.ok).toBe(true);
    expect(pustaka.dapat('lut-hangat')?.kelompok).toBe('warna');
    expect(b.efek.has('lut-hangat')).toBe(true);
  });

  it('muat_efek_pengguna_lewati_yang_rusak', async () => {
    b.efek.set('zoom-uji', zoomUji);
    b.efek.set('xx', 'bukan json');
    const galat = await muatEfekPengguna(b, pustaka);
    expect(pustaka.sumber('zoom-uji')).toBe('pengguna');
    expect(galat).toHaveLength(1);
  });

  it('resep_dari_balok_terpilih', () => {
    const def = buatResep('Gaya saya!', [
      { efekId: 'bawaan-a', mulai: 30, nilai: { skala: 120 } },
      { efekId: 'bawaan-a', mulai: 0, nilai: { skala: 110 } },
    ], pustaka, 'abc');
    expect(def.id).toBe('saya-gaya-saya-abc');
    expect(def.resep).toEqual([{ efekId: 'bawaan-a', nilai: { skala: 110 } }, { efekId: 'bawaan-a', nilai: { skala: 120 } }]);
    expect(def.kelompok).toBe('gerak');
  });
});
