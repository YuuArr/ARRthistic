// Gambar yang dibuat aplikasi sendiri: warna solid dan gambar uji pengganti footage. Hasilnya PNG di folder data.

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const WARNA_SOLID_CEPAT: { nama: string; warna: string }[] = [
  { nama: 'Hitam', warna: '#000000' },
  { nama: 'Putih', warna: '#ffffff' },
  { nama: 'Krem', warna: '#f3e3c3' },
];

/** "#abc" / "#AABBCC" / "aabbcc" → "#aabbcc"; selain itu null. */
export function rapikanWarna(s: string): string | null {
  const t = s.trim().toLowerCase().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/.test(t)) return `#${[...t].map((c) => c + c).join('')}`;
  return /^[0-9a-f]{6}$/.test(t) ? `#${t}` : null;
}

/** Nama yang mudah dibaca di panel Bahan. */
export function namaWarna(warna: string): string {
  return WARNA_SOLID_CEPAT.find((w) => w.warna === warna)?.nama ?? warna.toUpperCase();
}

/** Pecah teks jadi baris yang muat; baris terakhir diberi "…" bila terpotong. */
export function bungkusTeks(ukur: (s: string) => number, teks: string, lebarMaks: number, barisMaks: number): string[] {
  const kata = teks.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const hasil: string[] = [];
  let kini = '';
  for (let i = 0; i < kata.length; i++) {
    const coba = kini ? `${kini} ${kata[i]}` : kata[i];
    if (ukur(coba) <= lebarMaks || !kini) {
      kini = coba;
      continue;
    }
    hasil.push(kini);
    kini = kata[i];
    if (hasil.length === barisMaks) {
      kini = '';
      let akhir = hasil[barisMaks - 1];
      while (akhir.includes(' ') && ukur(`${akhir}…`) > lebarMaks) akhir = akhir.slice(0, akhir.lastIndexOf(' '));
      hasil[barisMaks - 1] = `${akhir}…`;
      return hasil;
    }
  }
  if (kini) hasil.push(kini);
  return hasil;
}

export function gambarSolid(ctx: Ctx, w: number, h: number, warna: string) {
  ctx.fillStyle = warna;
  ctx.fillRect(0, 0, w, h);
}

export interface InfoPengganti {
  judul: string; // mis. "Shot 1 · S-01"
  waktu: string; // mis. "00:00–00:06"
  visual: string;
}

/**
 * Gambar uji: langit, kulit, daun hijau, benda merah-jingga, dan tangga abu-abu (hitam → putih),
 * supaya efek warna, kontras, dan grain terlihat jelas. Info shot di kiri atas.
 */
export function gambarUji(ctx: Ctx, w: number, h: number, info: InfoPengganti) {
  const m = Math.min(w, h);
  const langit = ctx.createLinearGradient(0, 0, 0, h * 0.6);
  langit.addColorStop(0, '#3f6fb8');
  langit.addColorStop(1, '#bcd6ef');
  ctx.fillStyle = langit;
  ctx.fillRect(0, 0, w, h * 0.6);
  // Matahari terang (sorotan), di bawah kotak info.
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.arc(w * 0.86, h * 0.4, m * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // Daun / rumput.
  const daun = ctx.createLinearGradient(0, h * 0.6, 0, h * 0.82);
  daun.addColorStop(0, '#5f9e3f');
  daun.addColorStop(1, '#24461f');
  ctx.fillStyle = daun;
  ctx.fillRect(0, h * 0.6, w, h * 0.22);
  ctx.fillStyle = '#2f5a26';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc((w * (i + 0.5)) / 9, h * 0.62, m * 0.06, Math.PI, 0);
    ctx.fill();
  }
  // Wajah (warna kulit) dengan sisi terang dan gelap.
  const cx = w * 0.32;
  const cy = h * 0.5;
  const r = m * 0.13;
  const kulit = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  kulit.addColorStop(0, '#f3c9a8');
  kulit.addColorStop(0.6, '#d49a72');
  kulit.addColorStop(1, '#8a5a3c');
  ctx.fillStyle = kulit;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Benda jenuh: merah-jingga dan biru tua.
  ctx.fillStyle = '#d2482c';
  ctx.fillRect(w * 0.58, h * 0.44, m * 0.16, m * 0.16);
  ctx.fillStyle = '#1d3f8f';
  ctx.fillRect(w * 0.58 + m * 0.18, h * 0.44 + m * 0.06, m * 0.1, m * 0.1);
  // Tangga abu-abu 8 langkah.
  const langkah = 8;
  for (let i = 0; i < langkah; i++) {
    const v = Math.round((i / (langkah - 1)) * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((w * i) / langkah, h * 0.82, w / langkah + 1, h * 0.18);
  }
  // Info shot.
  const pad = m * 0.03;
  const besar = Math.round(m * 0.05);
  const kecil = Math.round(m * 0.032);
  const lebarKotak = w - pad * 2;
  ctx.font = `600 ${kecil}px Inter, sans-serif`;
  const baris = info.visual ? bungkusTeks((s) => ctx.measureText(s).width, info.visual, lebarKotak - pad * 2, 3) : [];
  const tinggiKotak = pad * 2 + besar * 1.2 + kecil * 1.35 * (baris.length + 1);
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(pad, pad, lebarKotak, tinggiKotak);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${besar}px Inter, sans-serif`;
  ctx.fillText(info.judul, pad * 2, pad * 2);
  ctx.font = `600 ${kecil}px Inter, sans-serif`;
  let y = pad * 2 + besar * 1.2;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`${info.waktu} · PENGGANTI (ganti dengan footage: pilih klip, tekan G)`, pad * 2, y, lebarKotak - pad * 2);
  ctx.fillStyle = '#ffffff';
  for (const b of baris) {
    y += kecil * 1.35;
    ctx.fillText(b, pad * 2, y);
  }
}

/** Gambar ke kanvas w×h lalu jadikan PNG. */
export async function pngDari(w: number, h: number, gambar: (ctx: Ctx) => void): Promise<Uint8Array> {
  let blob: Blob;
  if (typeof OffscreenCanvas !== 'undefined') {
    const k = new OffscreenCanvas(w, h);
    const ctx = k.getContext('2d');
    if (!ctx) throw new Error('kanvas 2D tidak tersedia');
    gambar(ctx);
    blob = await k.convertToBlob({ type: 'image/png' });
  } else {
    const k = document.createElement('canvas');
    k.width = w;
    k.height = h;
    const ctx = k.getContext('2d');
    if (!ctx) throw new Error('kanvas 2D tidak tersedia');
    gambar(ctx);
    blob = await new Promise<Blob>((ok, gagal) => k.toBlob((b) => (b ? ok(b) : gagal(new Error('PNG gagal dibuat'))), 'image/png'));
  }
  return new Uint8Array(await blob.arrayBuffer());
}
