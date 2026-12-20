// Data satu thumbnail. Disimpan sebagai thumbnail.json di <data aplikasi>/thumbnail/<id>/,
// bersama salinan foto dan topeng potongan tokoh (nama berkas saja, tanpa folder).

export type IdTemplat = 'esai' | 'sinema' | 'terang' | 'dibalik' | 'satu-kata' | 'kutipan';
export const ID_TEMPLAT: IdTemplat[] = ['esai', 'sinema', 'terang', 'dibalik', 'satu-kata', 'kutipan'];

export type Rata = 'kiri' | 'tengah' | 'kanan';
export const SKALA_MIN = 0.6;
export const SKALA_MAKS = 1.6;

export interface Thumbnail {
  versi: 1;
  id: string;
  nama: string;
  templat: IdTemplat;
  teks: { label: string; baris1: string; baris2: string; sub: string; catatan: string };
  /** x, y: geser blok tulisan dalam piksel 1280×720 dari letak bawaan templat. */
  tulisan: { x: number; y: number; skala: number; rata: Rata };
  /** berkas: nama salinan foto di folder thumbnail. x, y geser px; skala 1 = menutup tinggi gambar. */
  foto: { berkas: string | null; x: number; y: number; skala: number; balik: boolean };
  topeng: string | null;
  logo: boolean;
  dibuat: number;
  diubah: number;
}

export function thumbnailBaru(id: string, sekarang: number): Thumbnail {
  return {
    versi: 1,
    id,
    nama: 'Thumbnail baru',
    templat: 'esai',
    teks: { label: 'Judul seri', baris1: 'BARIS PERTAMA', baris2: 'BARIS KEDUA', sub: 'TOKOH & TRAGEDI', catatan: '' },
    tulisan: { x: 0, y: 0, skala: 1, rata: 'kiri' },
    foto: { berkas: null, x: 0, y: 0, skala: 1, balik: false },
    topeng: null,
    logo: true,
    dibuat: sekarang,
    diubah: sekarang,
  };
}

const ID_SAH = /^[a-z0-9-]{1,64}$/;
const BERKAS_SAH = /^[A-Za-z0-9._-]{1,80}$/;

type Hasil = { ok: true; nilai: Thumbnail } | { ok: false; alasan: string };

export function validasiThumbnail(x: unknown): Hasil {
  const gagal = (alasan: string): Hasil => ({ ok: false, alasan });
  if (!x || typeof x !== 'object') return gagal('bukan objek');
  const t = x as Record<string, unknown>;
  if (t.versi !== 1) return gagal('versi tidak dikenal');
  if (typeof t.id !== 'string' || !ID_SAH.test(t.id)) return gagal('id tidak sah');
  if (typeof t.nama !== 'string') return gagal('nama');
  if (!ID_TEMPLAT.includes(t.templat as IdTemplat)) return gagal('templat tidak dikenal');
  const teks = t.teks as Record<string, unknown> | undefined;
  if (!teks || !['label', 'baris1', 'baris2', 'sub', 'catatan'].every((k) => typeof teks[k] === 'string')) return gagal('teks');
  const tl = t.tulisan as Record<string, unknown> | undefined;
  if (!tl || !angka(tl.x) || !angka(tl.y) || !angka(tl.skala) || !['kiri', 'tengah', 'kanan'].includes(tl.rata as string)) return gagal('tulisan');
  if ((tl.skala as number) < SKALA_MIN || (tl.skala as number) > SKALA_MAKS) return gagal('skala tulisan');
  const f = t.foto as Record<string, unknown> | undefined;
  if (!f || !angka(f.x) || !angka(f.y) || !angka(f.skala) || typeof f.balik !== 'boolean') return gagal('foto');
  if ((f.skala as number) < 0.2 || (f.skala as number) > 5) return gagal('skala foto');
  if (!(f.berkas === null || (typeof f.berkas === 'string' && namaBerkasSah(f.berkas)))) return gagal('berkas foto');
  if (!(t.topeng === null || (typeof t.topeng === 'string' && namaBerkasSah(t.topeng)))) return gagal('berkas topeng');
  if (typeof t.logo !== 'boolean' || !angka(t.dibuat) || !angka(t.diubah)) return gagal('logo/waktu');
  return { ok: true, nilai: x as Thumbnail };
}

export function namaBerkasSah(n: string): boolean {
  return BERKAS_SAH.test(n) && !n.startsWith('.') && !n.includes('..');
}

function angka(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}
