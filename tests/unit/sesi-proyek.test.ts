import { describe, expect, test } from 'vitest';
import { BackendPalsu } from '../../src/backend-palsu';
import { isiKunci, namaCadangan } from '../../src/inti/kunci';
import { SesiProyek } from '../../src/ui/sesi-proyek';

const PROYEK = 'palsu:/sync/Proyek A/Proyek A.arrt';
function siapkan(siapHp = true) {
  const b = new BackendPalsu();
  b.berkas.set(PROYEK, '{"versi":"utama"}');
  if (siapHp) b.folder.add('palsu:/sync/Proyek A/.arrthistic');
  return b;
}

describe('SesiProyek', () => {
  test('proyek biasa tidak dikunci', async () => {
    const b = siapkan(false);
    const s = new SesiProyek(b, PROYEK);
    expect((await s.periksa()).siapHp).toBe(false);
    await s.ambilKunci();
    expect(b.berkas.has('palsu:/sync/Proyek A/.arrthistic/terkunci.json')).toBe(false);
  });

  test('kunci perangkat lain terbaca, kunci sendiri ditulis dan dilepas', async () => {
    const b = siapkan();
    b.berkas.set('palsu:/sync/Proyek A/.arrthistic/terkunci.json', isiKunci('HP', 1000));
    const s = new SesiProyek(b, PROYEK, () => 61_000);
    expect((await s.periksa()).kunci).toEqual({ status: 'dipakai', perangkat: 'HP', sejak: 1000 });
    await s.ambilKunci();
    expect(JSON.parse(String(b.berkas.get('palsu:/sync/Proyek A/.arrthistic/terkunci.json'))).perangkat).toBe('Laptop uji');
    await s.lepas();
    expect(b.berkas.has('palsu:/sync/Proyek A/.arrthistic/terkunci.json')).toBe(false);
  });

  test('cadangan berkala dan dipangkas', async () => {
    const b = siapkan();
    let t = Date.UTC(2026, 11, 22);
    const s = new SesiProyek(b, PROYEK, () => t);
    await s.periksa();
    await s.cadangkan(true);
    await s.cadangkan(); // < 10 menit: dilewati
    const folder = 'palsu:/sync/Proyek A/.arrthistic/cadangan';
    expect((await b.daftarFolder(folder)).length).toBe(1);
    for (let i = 0; i < 25; i++) {
      t += 600_001;
      await s.cadangkan();
    }
    const isi = (await b.daftarFolder(folder)).map((x) => x.nama);
    expect(isi.length).toBe(20);
    expect(isi).toContain(namaCadangan('Proyek A.arrt', t));
  });

  test('bentrok: pilih versi HP, versi lain disimpan di cadangan', async () => {
    const b = siapkan();
    const bentrok = 'Proyek A.sync-conflict-20261222-101010-ABCDEFG.arrt';
    b.berkas.set(`palsu:/sync/Proyek A/${bentrok}`, '{"versi":"hp"}');
    b.waktu.set(`palsu:/sync/Proyek A/${bentrok}`, 5);
    const s = new SesiProyek(b, PROYEK, () => Date.UTC(2026, 11, 22));
    const p = await s.periksa();
    expect(p.konflik).toEqual([{ nama: bentrok, waktu: 5 }]);
    await s.selesaikanKonflik([bentrok], bentrok);
    expect(b.berkas.get(PROYEK)).toBe('{"versi":"hp"}');
    expect(b.berkas.has(`palsu:/sync/Proyek A/${bentrok}`)).toBe(false);
    const cad = (await b.daftarFolder('palsu:/sync/Proyek A/.arrthistic/cadangan')).map((x) => x.nama);
    expect(cad).toContain(bentrok);
    expect(cad).toContain(namaCadangan('Proyek A.arrt', Date.UTC(2026, 11, 22)));
    expect((await s.periksa()).konflik).toEqual([]);
  });
});
