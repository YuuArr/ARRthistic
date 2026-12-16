// Kemampuan laptop: dibaca dari hasil cek tersimpan; bila belum ada (di aplikasi), cek sekali lalu simpan.
import type { Backend } from '../backend';
import { cekKemampuan, KUNCI_KEMAMPUAN, type Kemampuan } from '../cek/cek';

// Dipakai di browser (tes) dan bila cek gagal: anggap laptop umum dengan grafis Intel.
export const KEMAMPUAN_BAWAAN: Kemampuan = {
  webgl2: true, h264Decode: true, h264EncodeHw: true, h264Encode: true, hevcDecode: false,
  fpsEncode1080: 0, fpsPratinjau540: 0, ffmpegQsv: true, ffmpegMf: true, versiWebView: '',
};

export async function muatKemampuan(backend: Backend, diAplikasi: boolean): Promise<Kemampuan> {
  try {
    const simpanan = localStorage.getItem(KUNCI_KEMAMPUAN);
    if (simpanan) return { ...KEMAMPUAN_BAWAAN, ...(JSON.parse(simpanan) as Partial<Kemampuan>) };
  } catch {
    /* rusak → cek ulang */
  }
  if (!diAplikasi) return KEMAMPUAN_BAWAAN;
  try {
    return await cekKemampuan(backend); // cekKemampuan menyimpan hasilnya sendiri
  } catch {
    return KEMAMPUAN_BAWAAN;
  }
}
