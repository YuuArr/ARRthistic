// Simpan dan muat thumbnail di <data aplikasi>/thumbnail/<id>/. Foto sumber disalin ke sana,
// jadi thumbnail tetap bisa dibuka walau berkas aslinya dipindah atau dihapus.
import type { Backend } from '../backend';
import { validasiThumbnail, type Thumbnail } from './model';

const POTONG = 4 * 1024 * 1024;

export async function folderItem(b: Backend, id: string): Promise<string> {
  return `${await b.folderThumbnail()}/${id}`;
}

export async function pathBerkas(b: Backend, t: Thumbnail, nama: string): Promise<string> {
  return `${await folderItem(b, t.id)}/${nama}`;
}

export async function simpanThumbnail(b: Backend, t: Thumbnail): Promise<void> {
  await b.simpanProyek(await pathBerkas(b, t, 'thumbnail.json'), JSON.stringify(t));
}

/** Semua thumbnail tersimpan, yang terakhir diubah di depan. Isi rusak dilewati. */
export async function muatSemua(b: Backend): Promise<Thumbnail[]> {
  const hasil: Thumbnail[] = [];
  for (const isi of await b.daftarThumbnail()) {
    try {
      const v = validasiThumbnail(JSON.parse(isi));
      if (v.ok) hasil.push(v.nilai);
    } catch {
      // JSON rusak: lewati.
    }
  }
  return hasil.sort((a, c) => c.diubah - a.diubah);
}

export async function tulisBiner(b: Backend, path: string, data: Uint8Array): Promise<void> {
  const id = await b.tulisMulai(path);
  try {
    for (let i = 0; i < data.length; i += POTONG) await b.tulisTambah(id, data.subarray(i, i + POTONG));
    await b.tulisSelesai(id);
  } catch (e) {
    await b.tulisBatal(id).catch(() => {});
    throw e;
  }
}

export async function bacaBerkas(b: Backend, path: string): Promise<Uint8Array> {
  const r = await fetch(b.urlDari(path));
  if (!r.ok) throw new Error(`Gagal membaca ${path}`);
  return new Uint8Array(await r.arrayBuffer());
}

const EKSTENSI_FOTO = ['png', 'jpg', 'jpeg', 'webp', 'bmp'];

/** Nama berkas baru yang unik di folder thumbnail. */
export function namaBaru(awalan: string, ekstensi: string, sekarang = Date.now()): string {
  return `${awalan}-${sekarang.toString(36)}.${ekstensi}`;
}

/** Salin foto ke folder thumbnail dan pakai sebagai foto. Topeng lama dibuang karena tidak cocok lagi. */
export async function pasangFoto(
  b: Backend, t: Thumbnail, path: string,
  baca: (b: Backend, path: string) => Promise<Uint8Array> = bacaBerkas,
): Promise<Thumbnail> {
  const ext = (/\.([a-z0-9]+)$/i.exec(path)?.[1] ?? '').toLowerCase();
  if (!EKSTENSI_FOTO.includes(ext)) throw new Error('Pilih gambar PNG, JPG, WEBP, atau BMP.');
  const nama = namaBaru('foto', ext === 'jpeg' ? 'jpg' : ext);
  await tulisBiner(b, await pathBerkas(b, t, nama), await baca(b, path));
  return { ...t, foto: { berkas: nama, x: 0, y: 0, skala: 1, balik: false }, topeng: null, diubah: Date.now() };
}
