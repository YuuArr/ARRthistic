import { describe, expect, it } from 'vitest';
import { batasTata, geserTata, geserUntukRata, tataBalok, tataTeks } from '../../src/render/teks';
import type { DefTeks } from '../../src/efek/format';
import { buatProyek, validasiProyek, type BalokTeks } from '../../src/inti/model';
import { aturBalok, Riwayat } from '../../src/inti/perintah';

const ukur = (t: string, ukuran: number, spasiEm: number) => t.length * ukuran * (0.5 + spasiEm);
const gaya = (tata: DefTeks['tata']): DefTeks => ({ tata, animasi: 'muncul', font: 'Inter', berat: 600, ukuran: 80, warna: '#ffffff', latar: null });
const balok = (geser?: { x: number; y: number }): BalokTeks => ({
  id: 't1', efekId: 'teks-naik', mulai: 0, durasi: 30, isi: 'Halo', isiKecil: '', nilai: {}, aktif: true, ...(geser ? { geser } : {}),
});

describe('posisi teks', () => {
  // 540×960: ukuran 80 → 40 px, "Halo" 4 huruf × 20 = 80 px lebar, tinggi baris 50.
  const tata = tataTeks({ isi: 'Halo', isiKecil: '', lebar: 540, tinggi: 960, gaya: gaya('tengah'), ukur });

  it('batas_teks_tengah', () => {
    expect(batasTata(tata, ukur)).toEqual({ x: 230, y: 455, l: 80, t: 50 });
    expect(batasTata({ ...tata, baris: [] }, ukur)).toBeNull();
  });

  it('geser_memindah_baris_dan_kotak_bukan_latar', () => {
    const g = geserTata({ ...tata, latar: '#000', kotak: { x: 1, y: 2, l: 3, t: 4, warna: '#fff' } }, 10, -20);
    expect(g.baris[0]).toMatchObject({ x: 280, y: 460 });
    expect(g.kotak).toMatchObject({ x: 11, y: -18 });
    expect(g.latar).toBe('#000');
  });

  it('tata_balok_memakai_geser_pecahan_layar', () => {
    const t = tataBalok({ balok: balok({ x: 0.1, y: -0.25 }), gaya: gaya('tengah'), lebar: 540, tinggi: 960, ukur });
    expect(t.baris[0]).toMatchObject({ x: 324, y: 240 });
  });

  it('rata_ke_tepi_dan_tengah_dengan_jarak_6_persen', () => {
    const b = batasTata(tata, ukur)!;
    const lama = { x: 0.2, y: 0.3 };
    const kiri = geserUntukRata(b, 540, 960, 'kiri', lama);
    expect(kiri.y).toBe(0.3);
    expect(b.x + kiri.x * 540).toBeCloseTo(540 * 0.06);
    const kanan = geserUntukRata(b, 540, 960, 'kanan', lama);
    expect(b.x + b.l + kanan.x * 540).toBeCloseTo(540 * 0.94);
    const atas = geserUntukRata(b, 540, 960, 'atas', lama);
    expect(atas.x).toBe(0.2);
    expect(b.y + atas.y * 960).toBeCloseTo(960 * 0.06);
    const bawah = geserUntukRata(b, 540, 960, 'bawah', lama);
    expect(b.y + b.t + bawah.y * 960).toBeCloseTo(960 * 0.94);
    expect(geserUntukRata(b, 540, 960, 'tengah-mendatar', lama).x).toBeCloseTo(0);
    expect(geserUntukRata(b, 540, 960, 'tengah-tegak', lama).y).toBeCloseTo(0);
  });

  it('atur_balok_geser_dijepit_dan_nol_dibuang', () => {
    const p = { ...buatProyek('u', '9:16', 30), teks: [balok()] };
    const a = aturBalok('t1', { geser: { x: 0.123456, y: -3 } }).jalankan(p);
    expect(a.teks[0].geser).toEqual({ x: 0.1235, y: -1 });
    expect(validasiProyek(JSON.parse(JSON.stringify(a))).ok).toBe(true);
    const b = aturBalok('t1', { geser: { x: 0, y: 0 } }).jalankan(a);
    expect('geser' in b.teks[0]).toBe(false);
  });

  it('validasi_geser_di_luar_batas_ditolak', () => {
    const p = { ...buatProyek('u', '9:16', 30), teks: [{ ...balok(), geser: { x: 2, y: 0 } }] };
    expect(validasiProyek(JSON.parse(JSON.stringify(p))).ok).toBe(false);
  });

  it('riwayat_menggabung_langkah_berkunci_sama', () => {
    const r = new Riwayat({ ...buatProyek('u', '9:16', 30), teks: [balok()] });
    r.lakukan(aturBalok('t1', { geser: { x: 0.1, y: 0 } }), 'seret-1');
    r.lakukan(aturBalok('t1', { geser: { x: 0.2, y: 0 } }), 'seret-1');
    r.lakukan(aturBalok('t1', { geser: { x: 0.3, y: 0 } }), 'seret-1');
    r.lakukan(aturBalok('t1', { geser: { x: 0.4, y: 0 } }), 'seret-2');
    r.urungkan();
    expect(r.sekarang.teks[0].geser).toEqual({ x: 0.3, y: 0 });
    r.urungkan();
    expect(r.sekarang.teks[0].geser).toBeUndefined();
    expect(r.bisaUrungkan).toBe(false);
  });
});
