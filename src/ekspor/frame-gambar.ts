// Simpan satu frame sebagai PNG ukuran penuh (untuk thumbnail). Mesin gambar sama dengan ekspor video.
import type { Pustaka } from '../efek/pustaka';
import type { Proyek } from '../inti/model';
import type { SumberFrame } from '../render/compositor';
import { sumberDi, type AlatEkspor, type DekoderBahan, type FrameEkspor } from './ekspor';

export async function gambarFramePng(p: Proyek, pustaka: Pustaka, frame: number, alat: AlatEkspor): Promise<Uint8Array> {
  const { penggambar, kanvas } = alat.buatPenggambar(p.lebar, p.tinggi);
  const frameIni = new Map<string, FrameEkspor | null>();
  const dekoder: DekoderBahan[] = [];
  const dibuka: FrameEkspor[] = [];
  try {
    for (const s of sumberDi(p, frame, pustaka)) {
      const kunci = `${s.bahan.id}|${s.detik}`;
      if (frameIni.has(kunci)) continue;
      const path = s.bahan.pathKerja ?? s.bahan.path;
      if (s.bahan.jenis === 'foto') {
        const fr = await alat.muatFoto(s.bahan, path);
        dibuka.push(fr);
        frameIni.set(kunci, fr);
      } else if (s.bahan.jenis === 'video') {
        const d = alat.buatDekoder(s.bahan, path, s.klip);
        dekoder.push(d);
        const fr = await d.frame(s.detik);
        if (fr) dibuka.push(fr);
        frameIni.set(kunci, fr);
      }
    }
    const sumber: SumberFrame = {
      frame: (b, detik) => {
        const fr = frameIni.get(`${b.id}|${detik}`);
        return fr ? { gambar: fr.gambar, rotasi: fr.rotasi } : null;
      },
    };
    alat.gambar(penggambar, p, frame, sumber, pustaka, 1);
    const blob = kanvas instanceof HTMLCanvasElement
      ? await new Promise<Blob>((ok, gagal) => kanvas.toBlob((b) => (b ? ok(b) : gagal(new Error('Gagal membuat PNG'))), 'image/png'))
      : await kanvas.convertToBlob({ type: 'image/png' });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    for (const fr of dibuka) fr.tutup();
    for (const d of dekoder) d.tutup();
  }
}
