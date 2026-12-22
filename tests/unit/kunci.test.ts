import { describe, expect, test } from 'vitest';
import { cariKonflik, cekKunci, isiKunci, KUNCI_BASI_MS, namaCadangan, pangkasCadangan } from '../../src/inti/kunci';

const JAM = Date.UTC(2026, 11, 22, 10, 0, 0);

describe('kunci proyek', () => {
  test('kunci_bebas_bila_tidak_ada', () => {
    expect(cekKunci(null, JAM, 'HP').status).toBe('bebas');
    expect(cekKunci('bukan json', JAM, 'HP').status).toBe('bebas');
  });
  test('kunci_dipakai_perangkat_lain', () => {
    const k = cekKunci(isiKunci('LAPTOP-YUDIS', JAM - 2 * 60_000), JAM, 'HP');
    expect(k).toEqual({ status: 'dipakai', perangkat: 'LAPTOP-YUDIS', sejak: JAM - 2 * 60_000 });
  });
  test('kunci_basi_boleh_diambil', () => {
    expect(cekKunci(isiKunci('LAPTOP-YUDIS', JAM - KUNCI_BASI_MS - 60_000), JAM, 'HP').status).toBe('basi');
    expect(KUNCI_BASI_MS).toBe(600_000);
  });
  test('kunci_milik_sendiri', () => {
    expect(cekKunci(isiKunci('HP', JAM - 30_000), JAM, 'HP').status).toBe('milikSendiri');
  });
});

describe('konflik dan cadangan', () => {
  test('konflik_terdeteksi_dan_dicadangkan', () => {
    const daftar = [
      'Proyek A.arrt',
      'Proyek A.sync-conflict-20261222-101010-ABCDEFG.arrt',
      'Proyek B.sync-conflict-20261222-101010-ABCDEFG.arrt',
      'Proyek A.arrt.tmp',
    ];
    expect(cariKonflik('Proyek A.arrt', daftar)).toEqual(['Proyek A.sync-conflict-20261222-101010-ABCDEFG.arrt']);
    expect(cariKonflik('Proyek C.arrt', daftar)).toEqual([]);
  });
  test('nama cadangan memakai waktu', () => {
    expect(namaCadangan('Proyek A.arrt', JAM)).toBe('Proyek A-20261222-100000.arrt');
  });
  test('cadangan_dipangkas_ke_20', () => {
    const daftar = Array.from({ length: 23 }, (_, i) => namaCadangan('P.arrt', JAM + i * 1000));
    const hapus = pangkasCadangan('P.arrt', [...daftar.slice().reverse(), namaCadangan('Lain.arrt', JAM)]);
    expect(hapus).toEqual(daftar.slice(0, 3));
  });
});
