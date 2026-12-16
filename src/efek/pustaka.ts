// Kumpulan efek yang tersedia: bawaan aplikasi + yang dipasang pengguna.
import { KELOMPOK, type DefEfek, type Kelompok } from './format';

export type SumberEfek = 'bawaan' | 'pengguna';

export class Pustaka {
  private efek = new Map<string, { def: DefEfek; sumber: SumberEfek }>();

  tambah(def: DefEfek, sumber: SumberEfek) {
    if (this.efek.has(def.id)) throw new Error(`Efek dengan id "${def.id}" sudah ada`);
    this.efek.set(def.id, { def, sumber });
  }

  ganti(def: DefEfek, sumber: SumberEfek) {
    this.efek.set(def.id, { def, sumber });
  }

  hapus(id: string) {
    this.efek.delete(id);
  }

  dapat(id: string): DefEfek | undefined {
    return this.efek.get(id)?.def;
  }

  sumber(id: string): SumberEfek | undefined {
    return this.efek.get(id)?.sumber;
  }

  semua(): DefEfek[] {
    return [...this.efek.values()].map((x) => x.def);
  }

  // Kelompok mengikuti urutan KELOMPOK; kelompok kosong tidak dimasukkan.
  perKelompok(): Map<Kelompok, DefEfek[]> {
    const hasil = new Map<Kelompok, DefEfek[]>();
    for (const k of KELOMPOK) {
      const isi = this.semua().filter((e) => e.kelompok === k);
      if (isi.length) hasil.set(k, isi);
    }
    return hasil;
  }
}
