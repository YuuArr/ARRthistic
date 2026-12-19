// Bunyi mesin ketik untuk teks beranimasi ketik: satu ketukan per huruf, waktunya sama dengan animasi "ketik"
// (src/render/animasi-teks.ts). Dibuat sendiri (sintesis), jadi tidak ada berkas pihak ketiga.

/** Lama animasi ketik (detik) untuk balok sepanjang durasi detik; sama dengan ANIMASI_TEKS.ketik. */
export const lamaKetik = (durasi: number) => Math.min(2, durasi * 0.6);

/** Teks seperti yang diketik: tiap paragraf, spasi berderet jadi satu. */
const rapikan = (isi: string) => isi.split(/\r?\n/).map((p) => p.split(/\s+/).filter(Boolean).join(' ')).filter(Boolean);

/** Detik munculnya setiap huruf (bukan spasi), dihitung dari awal balok. */
export function waktuKetik(isi: string, durasi: number): number[] {
  const huruf = [...rapikan(isi).join('')];
  const n = huruf.length;
  if (!n || durasi <= 0) return [];
  const lama = lamaKetik(durasi);
  const hasil: number[] = [];
  // Huruf ke-k tampil saat round(n · t / lama) ≥ k.
  huruf.forEach((c, i) => {
    if (c.trim()) hasil.push(((i + 0.5) / n) * lama);
  });
  return hasil;
}

/** Acak deterministik (mulberry32): bunyi sama setiap kali dibuat. */
function acak(benih: number) {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sampel mono: ketukan tajam (derau frekuensi tinggi) + dentum kecil logam, kekuatan sedikit beragam. */
export function sintesisKetik(waktu: number[], durasi: number, laju = 48000, benih = 7): Float32Array {
  const keluar = new Float32Array(Math.max(1, Math.ceil(durasi * laju)));
  const r = acak(benih);
  const lamaKetuk = Math.round(0.045 * laju);
  for (const t of waktu) {
    const awal = Math.round(t * laju);
    const kuat = 0.7 + 0.3 * r();
    const nada = 160 + 60 * r();
    let lalu = 0;
    for (let i = 0; i < lamaKetuk && awal + i < keluar.length; i++) {
      const d = i / laju;
      const derau = r() * 2 - 1;
      const tinggi = derau - lalu; // turunan derau: lebih "klik"
      lalu = derau;
      const ketuk = tinggi * Math.exp(-d / 0.004) * 0.9;
      const dentum = Math.sin(2 * Math.PI * nada * d) * Math.exp(-d / 0.012) * 0.5;
      const logam = Math.sin(2 * Math.PI * 2300 * d) * Math.exp(-d / 0.008) * 0.12;
      if (awal + i >= 0) keluar[awal + i] += kuat * (ketuk + dentum + logam);
    }
  }
  let puncak = 0;
  for (const v of keluar) puncak = Math.max(puncak, Math.abs(v));
  if (puncak > 0) for (let i = 0; i < keluar.length; i++) keluar[i] *= 0.8 / puncak;
  return keluar;
}

/** WAV PCM 16-bit mono. */
export function keWav(sampel: Float32Array, laju = 48000): Uint8Array {
  const data = sampel.length * 2;
  const buf = new ArrayBuffer(44 + data);
  const v = new DataView(buf);
  const tulis = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tulis(0, 'RIFF'); v.setUint32(4, 36 + data, true); tulis(8, 'WAVE');
  tulis(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, laju, true); v.setUint32(28, laju * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  tulis(36, 'data'); v.setUint32(40, data, true);
  for (let i = 0; i < sampel.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, sampel[i])) * 32767), true);
  return new Uint8Array(buf);
}
