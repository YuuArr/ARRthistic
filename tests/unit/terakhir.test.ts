import { beforeEach, describe, expect, it } from 'vitest';
import { bacaTerakhir, catatTerakhir, hapusTerakhir, waktuRelatif, MAKS_TERAKHIR } from '../../src/ui/terakhir';

// localStorage tiruan sederhana untuk lingkungan node.
const isi = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => isi.get(k) ?? null,
  setItem: (k: string, v: string) => void isi.set(k, v),
  removeItem: (k: string) => void isi.delete(k),
  clear: () => isi.clear(),
  key: () => null,
  length: 0,
} as Storage;

describe('proyek terakhir', () => {
  beforeEach(() => isi.clear());

  it('terakhir_terbaru_di_atas_tanpa_dobel', () => {
    catatTerakhir({ path: 'C:/a.arrt', nama: 'A', rasio: '9:16' }, 1000);
    catatTerakhir({ path: 'C:/b.arrt', nama: 'B', rasio: '16:9' }, 2000);
    catatTerakhir({ path: 'C:/a.arrt', nama: 'A baru', rasio: '9:16' }, 3000);
    const d = bacaTerakhir();
    expect(d.map((x) => x.path)).toEqual(['C:/a.arrt', 'C:/b.arrt']);
    expect(d[0]).toEqual({ path: 'C:/a.arrt', nama: 'A baru', rasio: '9:16', waktu: 3000 });
  });

  it('terakhir_dibatasi', () => {
    for (let i = 0; i < MAKS_TERAKHIR + 3; i++) catatTerakhir({ path: `p${i}`, nama: `${i}`, rasio: '9:16' }, i);
    const d = bacaTerakhir();
    expect(d).toHaveLength(MAKS_TERAKHIR);
    expect(d[0].path).toBe(`p${MAKS_TERAKHIR + 2}`);
  });

  it('terakhir_hapus', () => {
    catatTerakhir({ path: 'x', nama: 'X', rasio: '9:16' }, 1);
    catatTerakhir({ path: 'y', nama: 'Y', rasio: '9:16' }, 2);
    expect(hapusTerakhir('x').map((x) => x.path)).toEqual(['y']);
    expect(bacaTerakhir().map((x) => x.path)).toEqual(['y']);
  });

  it('terakhir_data_rusak_diabaikan', () => {
    isi.set('arrthistic.terakhir', '{rusak');
    expect(bacaTerakhir()).toEqual([]);
    isi.set('arrthistic.terakhir', JSON.stringify([{ path: 'ok', nama: 'Ok', rasio: '9:16', waktu: 1 }, { path: 5 }, null]));
    expect(bacaTerakhir().map((x) => x.path)).toEqual(['ok']);
  });

  it('waktu_relatif_bahasa_indonesia', () => {
    const kini = 10 * 86_400_000;
    expect(waktuRelatif(kini - 20_000, kini)).toBe('baru saja');
    expect(waktuRelatif(kini - 5 * 60_000, kini)).toBe('5 menit lalu');
    expect(waktuRelatif(kini - 3 * 3_600_000, kini)).toBe('3 jam lalu');
    expect(waktuRelatif(kini - 30 * 3_600_000, kini)).toBe('kemarin');
    expect(waktuRelatif(kini - 4 * 86_400_000, kini)).toBe('4 hari lalu');
    expect(waktuRelatif(kini - 9 * 86_400_000, kini)).toMatch(/\d/);
  });
});
