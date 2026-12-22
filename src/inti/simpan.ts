// Berkas proyek .arrt: path bahan disimpan relatif terhadap folder proyek bila memungkinkan.
import type { Backend } from '../backend';
import { pathAbsolut, pathRelatif, validasiProyek, type InfoMedia, type Proyek } from './model';

export function keTeksProyek(p: Proyek, pathProyek: string): string {
  const simpanan: Proyek = {
    ...p,
    // Tanda "hilang" tidak disimpan: diperiksa ulang tiap kali proyek dibuka.
    // Salinan kerja/proxy di dalam folder proyek (proyek siap HP) juga relatif.
    bahan: p.bahan.map(({ hilang: _h, ...b }) => ({
      ...b,
      path: pathRelatif(pathProyek, b.path),
      pathKerja: b.pathKerja && pathRelatif(pathProyek, b.pathKerja),
      pathProxy: b.pathProxy && pathRelatif(pathProyek, b.pathProxy),
    })),
  };
  return JSON.stringify(simpanan, null, 1);
}

export function dariTeksProyek(isi: string, pathProyek: string): { ok: true; proyek: Proyek } | { ok: false; pesan: string } {
  let data: unknown;
  try {
    data = JSON.parse(isi);
  } catch {
    return { ok: false, pesan: 'Berkas proyek rusak: bukan JSON yang sah.' };
  }
  const h = validasiProyek(data);
  if (!h.ok) return h;
  const abs = (x: string | null) => x && pathAbsolut(pathProyek, x);
  return {
    ok: true,
    proyek: { ...h.proyek, bahan: h.proyek.bahan.map((b) => ({ ...b, path: pathAbsolut(pathProyek, b.path), pathKerja: abs(b.pathKerja), pathProxy: abs(b.pathProxy) })) },
  };
}

// ---- Simpan otomatis + salinan pemulihan ----

export const JEDA_SIMPAN_MS = 2000;

/** Isi salinan pemulihan: proyek (path absolut) + path berkas proyek bila sudah pernah disimpan. */
export const teksPemulihan = (p: Proyek, path: string | null) => JSON.stringify({ pemulihan: 1, path, proyek: p });

/**
 * Menulis proyek 2 detik setelah perubahan terakhir: ke berkas proyek (bila ada path) dan selalu ke salinan pemulihan.
 * Penulisan berurutan (tidak tumpang tindih).
 */
export class PenyimpanOtomatis {
  onTersimpan: (tanda: number) => void = () => {};
  onGagal: (pesan: string) => void = () => {};
  private tertunda: { p: Proyek; path: string | null; tanda: number } | null = null;
  private pewaktu: ReturnType<typeof setTimeout> | null = null;
  private rantai: Promise<void> = Promise.resolve();

  constructor(
    private readonly backend: Backend,
    private readonly jeda = JEDA_SIMPAN_MS,
  ) {}

  ubah(p: Proyek, path: string | null, tanda: number) {
    this.tertunda = { p, path, tanda };
    if (this.pewaktu) clearTimeout(this.pewaktu);
    this.pewaktu = setTimeout(() => void this.segera(), this.jeda);
  }

  /** Tulis sekarang juga (mis. sebelum menutup proyek). */
  segera(): Promise<void> {
    if (this.pewaktu) clearTimeout(this.pewaktu);
    this.pewaktu = null;
    const t = this.tertunda;
    this.tertunda = null;
    if (t) this.rantai = this.rantai.then(() => this.tulis(t));
    return this.rantai;
  }

  /** Batalkan tulisan yang belum jalan (mis. proyek ditutup tanpa menyimpan). */
  batal() {
    if (this.pewaktu) clearTimeout(this.pewaktu);
    this.pewaktu = null;
    this.tertunda = null;
  }

  private async tulis(t: { p: Proyek; path: string | null; tanda: number }) {
    try {
      if (t.path) await this.backend.simpanProyek(t.path, keTeksProyek(t.p, t.path));
      await this.backend.simpanPemulihan(teksPemulihan(t.p, t.path));
      this.onTersimpan(t.tanda);
    } catch (e) {
      this.onGagal(`Simpan otomatis gagal: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

/**
 * Salinan pemulihan yang layak ditawarkan saat aplikasi dibuka. Salinan rusak, atau yang sama persis
 * dengan berkas proyeknya (sudah tersimpan), dibuang diam-diam.
 */
export async function tawaranPemulihan(backend: Backend): Promise<{ proyek: Proyek; path: string | null } | null> {
  const isi = await backend.bacaPemulihan();
  if (!isi) return null;
  const buang = async () => {
    await backend.hapusPemulihan();
    return null;
  };
  let data: { path?: unknown; proyek?: unknown };
  try {
    data = JSON.parse(isi) as typeof data;
  } catch {
    return buang();
  }
  const h = validasiProyek(data.proyek);
  if (!h.ok) return buang();
  const path = typeof data.path === 'string' ? data.path : null;
  if (path) {
    try {
      if ((await backend.bacaProyek(path)) === keTeksProyek(h.proyek, path)) return buang();
    } catch {
      /* berkas proyek hilang → tetap tawarkan */
    }
  }
  return { proyek: h.proyek, path };
}

// ---- Bahan hilang dan penggantinya ----

/**
 * Bahan dianggap ada bila berkasnya ada. Di HP, video juga dianggap ada bila salinan kecilnya (proxy) ada:
 * pratinjau HP memakai proxy, footage asli boleh tidak ikut disinkron.
 */
export async function periksaAda(backend: Pick<Backend, 'adaBerkas'>, p: Proyek, hp: boolean): Promise<boolean[]> {
  const asli = await backend.adaBerkas(p.bahan.map((b) => b.path));
  if (!hp) return asli;
  const proxy = p.bahan.map((b) => (b.jenis === 'video' ? b.pathProxy : null));
  const daftar = proxy.filter((x): x is string => !!x);
  const adaProxy = new Map<string, boolean>();
  if (daftar.length) (await backend.adaBerkas(daftar)).forEach((x, i) => adaProxy.set(daftar[i], x));
  return asli.map((a, i) => a || (!!proxy[i] && adaProxy.get(proxy[i]!) === true));
}

export const tandaiHilang = (p: Proyek, ada: boolean[]): Proyek => ({
  ...p,
  bahan: p.bahan.map((b, i) => ({ ...b, hilang: !ada[i] })),
});

/** Detik sumber terjauh yang dipakai klip-klip dari satu bahan. */
export function pakaiDetik(p: Proyek, bahanId: string): number {
  let maks = 0;
  for (const k of p.klip) if (k.bahanId === bahanId) maks = Math.max(maks, k.masuk + (k.durasi / p.fps) * k.kecepatan);
  return maks;
}

const satuDesimal = (x: number) => x.toFixed(1).replace('.', ',');

/** Null = berkas pengganti boleh dipakai; selain itu pesan penolakan. */
export function cekPengganti(p: Proyek, bahanId: string, info: InfoMedia): string | null {
  const lama = p.bahan.find((b) => b.id === bahanId);
  if (!lama) return 'Bahan tidak ditemukan.';
  if (lama.jenis === 'video' && !info.codecVideo) return 'File pengganti harus berisi video, sama seperti aslinya.';
  if (lama.jenis === 'audio' && !info.adaAudio) return 'File pengganti harus berisi suara, sama seperti aslinya.';
  if (lama.jenis === 'foto') return null;
  const perlu = pakaiDetik(p, bahanId);
  if (info.durasi + 0.05 < perlu) {
    return `File pengganti terlalu pendek: ${satuDesimal(info.durasi)} detik, padahal yang dipakai di timeline sampai detik ${satuDesimal(perlu)}.`;
  }
  return null;
}
