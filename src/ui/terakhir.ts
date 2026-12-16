// Daftar proyek yang terakhir dibuka/disimpan (localStorage), untuk layar awal.
// Hanya path, nama, bentuk video dan waktu; isi proyek tetap di berkasnya.
export interface ProyekTerakhir {
  path: string;
  nama: string;
  rasio: '9:16' | '16:9';
  waktu: number;
}

const KUNCI = 'arrthistic.terakhir';
export const MAKS_TERAKHIR = 6;

function sah(x: unknown): x is ProyekTerakhir {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return typeof o.path === 'string' && typeof o.nama === 'string' && (o.rasio === '9:16' || o.rasio === '16:9') && typeof o.waktu === 'number';
}

export function bacaTerakhir(): ProyekTerakhir[] {
  try {
    const d: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? '[]');
    return Array.isArray(d) ? d.filter(sah).slice(0, MAKS_TERAKHIR) : [];
  } catch {
    return [];
  }
}

function tulis(d: ProyekTerakhir[]) {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(d));
  } catch {
    /* penyimpanan lokal penuh/tidak tersedia: abaikan */
  }
}

export function catatTerakhir(p: Omit<ProyekTerakhir, 'waktu'>, waktu = Date.now()): ProyekTerakhir[] {
  const d = [{ ...p, waktu }, ...bacaTerakhir().filter((x) => x.path !== p.path)].slice(0, MAKS_TERAKHIR);
  tulis(d);
  return d;
}

export function hapusTerakhir(path: string): ProyekTerakhir[] {
  const d = bacaTerakhir().filter((x) => x.path !== path);
  tulis(d);
  return d;
}

export function waktuRelatif(waktu: number, kini = Date.now()): string {
  const detik = Math.max(0, (kini - waktu) / 1000);
  if (detik < 60) return 'baru saja';
  if (detik < 3600) return `${Math.floor(detik / 60)} menit lalu`;
  if (detik < 86_400) return `${Math.floor(detik / 3600)} jam lalu`;
  const hari = Math.floor(detik / 86_400);
  if (hari === 1) return 'kemarin';
  if (hari < 7) return `${hari} hari lalu`;
  return new Date(waktu).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
