// Penggambar thumbnail 1280×720. Satu fungsi untuk pratinjau dan simpan, jadi hasilnya selalu sama.
import type { Thumbnail } from './model';
import { LEBAR, MARGIN, tataTulisan, templat, TINGGI, type DefTemplat } from './templat';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface SumberGambar {
  foto: CanvasImageSource | null;
  lebarFoto: number;
  tinggiFoto: number;
  /** Gambar seukuran foto; kanal alfa = bagian tokoh. */
  topeng: CanvasImageSource | null;
}

export interface AsetThumbnail {
  logoPutih: CanvasImageSource | null;
  logoGelap: CanvasImageSource | null;
}

const FONT_DIMUAT = [
  "400 40px 'Anton'", "400 40px 'Oswald'", "700 40px 'Oswald'",
  "400 40px 'Libre Caslon Condensed'", "italic 400 40px 'Libre Caslon Condensed'", "700 40px 'Libre Caslon Condensed'",
];

let asetSiap: Promise<AsetThumbnail> | null = null;

/** Muat font templat dan logo sekali. Panggil sebelum menggambar. */
export function muatAsetThumbnail(): Promise<AsetThumbnail> {
  asetSiap ??= (async () => {
    await Promise.all(FONT_DIMUAT.map((f) => document.fonts.load(f).catch(() => [])));
    const logo = async (src: string) => {
      try {
        const img = new Image();
        img.src = src;
        await img.decode();
        return img;
      } catch {
        return null;
      }
    };
    const [logoPutih, logoGelap] = await Promise.all([logo('/thumbnail/logo-putih.svg'), logo('/thumbnail/logo-gelap.svg')]);
    return { logoPutih, logoGelap };
  })();
  return asetSiap;
}

/** Letak foto di kanvas 1280×720 (sebelum dibalik). */
export function letakFoto(t: Thumbnail, lebarFoto: number, tinggiFoto: number) {
  const def = templat(t.templat);
  const lebarKotak = 700;
  const kiriKotak = def.fotoKiri ? 0 : LEBAR - lebarKotak;
  const skala = Math.max(lebarKotak / lebarFoto, TINGGI / tinggiFoto) * t.foto.skala;
  const l = lebarFoto * skala;
  const ti = tinggiFoto * skala;
  return { x: kiriKotak + lebarKotak / 2 - l / 2 + t.foto.x, y: TINGGI / 2 - ti / 2 + t.foto.y, l, t: ti, kiriKotak, lebarKotak };
}

function acakBerbenih(teks: string) {
  let h = 2166136261;
  for (let i = 0; i < teks.length; i++) h = Math.imul(h ^ teks.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const WARNA_LATAR = { gelap: '#1c1712', hitam: '#0d0b09', terang: '#d9c8a4' } as const;

function gambarKolase(ctx: Ctx, t: Thumbnail, def: DefTemplat) {
  const acak = acakBerbenih(t.id);
  const terang = def.latar === 'terang';
  const lembut = def.latar === 'hitam' ? 0.5 : 1;
  ctx.fillStyle = WARNA_LATAR[def.latar];
  ctx.fillRect(0, 0, LEBAR, TINGGI);

  // Lembar kertas bergaris, miring.
  for (let i = 0; i < 7; i++) {
    const x = acak() * 1100 - 100, y = acak() * 600 - 100, l = 260 + acak() * 260, rot = (acak() * 30 - 15) * (Math.PI / 180);
    ctx.save();
    ctx.translate(x + l / 2, y + (l * 1.3) / 2);
    ctx.rotate(rot);
    ctx.globalAlpha = (terang ? 0.18 : 0.14) * lembut;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = terang ? '#f1e6cc' : '#c9b48c';
    ctx.fillRect(-l / 2, (-l * 1.3) / 2, l, l * 1.3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = terang ? '#b9a47c' : '#a8936b';
    for (let gy = -l * 0.65 + 29; gy < l * 0.65; gy += 30) ctx.fillRect(-l / 2, gy, l, 1);
    ctx.restore();
  }

  // Catatan tangan: isi kolom catatan, cadangannya subjudul dan label.
  const baris = t.teks.catatan.split('\n').map((s) => s.trim()).filter(Boolean);
  const isi = baris.length ? baris : [t.teks.sub, t.teks.label].filter((s) => s.trim());
  ctx.fillStyle = terang ? '#3b2a1a' : '#d8c49a';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  if (isi.length) {
    for (let i = 0; i < 4; i++) {
      const x = acak() * 1100 - 120, y = acak() * 560 - 40, rot = (acak() * 12 - 6) * (Math.PI / 180);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = (terang ? 0.22 : 0.17) * lembut;
      ctx.font = "italic 400 19px 'Libre Caslon Condensed'";
      isi.slice(0, 6).forEach((s, j) => ctx.fillText(s, 0, j * 29.5));
      ctx.restore();
    }
    for (let i = 0; i < 6; i++) {
      const x = acak() * 1150 - 50, y = acak() * 680, rot = (acak() * 16 - 8) * (Math.PI / 180);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = (terang ? 0.25 : 0.2) * lembut;
      ctx.font = `italic 400 ${Math.round(20 + acak() * 14)}px 'Libre Caslon Condensed'`;
      ctx.fillText(isi[i % isi.length], 0, 0);
      ctx.restore();
    }
  }

  // Sketsa jam pasir.
  ctx.save();
  ctx.translate(520, 300);
  ctx.globalAlpha = (terang ? 0.2 : 0.18) * lembut;
  ctx.strokeStyle = terang ? '#3b2a1a' : '#d8c49a';
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D('M20 10h140M20 290h140M30 10c0 90 120 100 120 140S30 200 30 290M150 10c0 90-120 100-120 140s120 50 120 140'));
  ctx.globalAlpha *= 0.6;
  ctx.stroke(new Path2D('M60 240q30-20 60 0l15 40H45z'));
  ctx.restore();

  // Vinyet.
  const v = ctx.createRadialGradient(LEBAR * 0.35, TINGGI / 2, 0, LEBAR * 0.35, TINGGI / 2, 900);
  v.addColorStop(0.3, 'rgba(0,0,0,0)');
  v.addColorStop(1, terang ? 'rgba(59,42,26,0.53)' : 'rgba(0,0,0,0.67)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, LEBAR, TINGGI);
}

function buatKanvas(l: number, t: number): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(l, t);
  const c = document.createElement('canvas');
  c.width = l;
  c.height = t;
  return c;
}

function gambarFoto(ctx: Ctx, t: Thumbnail, def: DefTemplat, s: SumberGambar) {
  if (!s.foto || !s.lebarFoto || !s.tinggiFoto) return;
  const k = letakFoto(t, s.lebarFoto, s.tinggiFoto);
  const lapis = buatKanvas(LEBAR, TINGGI);
  const c = lapis.getContext('2d') as Ctx;
  const pasang = (gambar: CanvasImageSource) => {
    c.save();
    if (t.foto.balik) {
      c.translate(k.x + k.l / 2, 0);
      c.scale(-1, 1);
      c.translate(-(k.x + k.l / 2), 0);
    }
    c.drawImage(gambar, k.x, k.y, k.l, k.t);
    c.restore();
  };
  c.filter = def.filterFoto;
  pasang(s.foto);
  c.filter = 'none';
  c.globalCompositeOperation = 'destination-in';
  if (s.topeng) pasang(s.topeng);
  else {
    // Tanpa topeng: tepi foto yang menghadap tulisan memudar.
    const awal = def.fotoKiri ? k.kiriKotak + k.lebarKotak : k.kiriKotak;
    const akhir = def.fotoKiri ? awal - k.lebarKotak * 0.4 : awal + k.lebarKotak * 0.4;
    const g = c.createLinearGradient(awal, 0, akhir, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = g;
    c.fillRect(0, 0, LEBAR, TINGGI);
    const kosong = def.fotoKiri ? [k.kiriKotak + k.lebarKotak, LEBAR] : [0, k.kiriKotak];
    c.clearRect(kosong[0], 0, kosong[1] - kosong[0], TINGGI);
  }
  ctx.save();
  if (s.topeng) {
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
  }
  ctx.drawImage(lapis, 0, 0);
  ctx.restore();
}

let polaGrain: OffscreenCanvas | HTMLCanvasElement | null = null;
function gambarGrain(ctx: Ctx, kuat: number) {
  if (!polaGrain) {
    polaGrain = buatKanvas(256, 256);
    const c = polaGrain.getContext('2d') as Ctx;
    const data = c.createImageData(256, 256);
    const acak = acakBerbenih('grain');
    for (let i = 0; i < 256 * 256; i++) {
      const v = Math.round(acak() * 255);
      data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = v;
      data.data[i * 4 + 3] = 255;
    }
    c.putImageData(data, 0, 0);
  }
  const pola = ctx.createPattern(polaGrain, 'repeat');
  if (!pola) return;
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = kuat;
  ctx.fillStyle = pola;
  ctx.fillRect(0, 0, LEBAR, TINGGI);
  ctx.restore();
}

function pengukur(ctx: Ctx) {
  return (teks: string, font: string) => {
    ctx.font = font;
    ctx.letterSpacing = '0px';
    return ctx.measureText(teks).width;
  };
}

/** Kotak blok tulisan dalam koordinat 1280×720. */
export function kotakTulisan(ctx: Ctx, t: Thumbnail) {
  return tataTulisan(t, pengukur(ctx)).kotak;
}

function gambarTulisan(ctx: Ctx, t: Thumbnail) {
  const { baris } = tataTulisan(t, pengukur(ctx));
  ctx.textBaseline = 'top';
  for (const b of baris) {
    ctx.save();
    ctx.font = b.font;
    ctx.letterSpacing = `${(b.spasi * b.ukuran).toFixed(2)}px`;
    ctx.textAlign = b.rata === 'kiri' ? 'left' : b.rata === 'kanan' ? 'right' : 'center';
    ctx.fillStyle = b.warna;
    if (b.bayangan) {
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
    }
    // Jarak antarhuruf canvas ikut ditambahkan setelah huruf terakhir; geser supaya tepi kanan tetap rata.
    const geser = b.rata === 'kanan' ? b.spasi * b.ukuran : b.rata === 'tengah' ? (b.spasi * b.ukuran) / 2 : 0;
    ctx.fillText(b.teks, b.x + geser, b.y);
    ctx.restore();
  }
}

export function gambarThumbnail(ctx: Ctx, t: Thumbnail, s: SumberGambar, aset: AsetThumbnail | null) {
  const def = templat(t.templat);
  ctx.save();
  ctx.clearRect(0, 0, LEBAR, TINGGI);
  gambarKolase(ctx, t, def);
  gambarFoto(ctx, t, def, s);
  if (t.logo && aset) {
    const logo = def.latar === 'terang' ? aset.logoGelap : aset.logoPutih;
    if (logo) {
      ctx.globalAlpha = 0.75;
      ctx.drawImage(logo, def.fotoKiri ? LEBAR - MARGIN - 40 : MARGIN, 40, 40, 40);
      ctx.globalAlpha = 1;
    }
  }
  gambarTulisan(ctx, t);
  gambarGrain(ctx, def.grain);
  ctx.restore();
}

/** PNG 1280×720; JPG 92 % bila diminta atau bila PNG lebih dari 2 MB (batas YouTube). */
export async function simpanGambar(
  t: Thumbnail, s: SumberGambar, aset: AsetThumbnail | null, jenis: 'png' | 'jpg' = 'png',
): Promise<{ data: Uint8Array; ekstensi: 'png' | 'jpg' }> {
  const kanvas = new OffscreenCanvas(LEBAR, TINGGI);
  gambarThumbnail(kanvas.getContext('2d')!, t, s, aset);
  let blob = await kanvas.convertToBlob({ type: 'image/png' });
  let ekstensi: 'png' | 'jpg' = 'png';
  if (jenis === 'jpg' || blob.size > 2 * 1024 * 1024) {
    blob = await kanvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    ekstensi = 'jpg';
  }
  return { data: new Uint8Array(await blob.arrayBuffer()), ekstensi };
}
