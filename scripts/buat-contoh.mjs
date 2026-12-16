// Membuat public/contoh.png dan public/contoh-b.png (1080×1920): adegan prosedural untuk pratinjau efek di galeri.
// Tanpa gambar berhak cipta. Jalankan: node scripts/buat-contoh.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const W = 1080;
const H = 1920;

const tabelCrc = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = tabelCrc[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function potong(jenis, data) {
  const pjg = Buffer.alloc(4);
  pjg.writeUInt32BE(data.length);
  const isi = Buffer.concat([Buffer.from(jenis), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(isi));
  return Buffer.concat([pjg, isi, c]);
}
function png(piksel) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit
  ihdr[9] = 2; // RGB
  const mentah = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) piksel.copy(mentah, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), potong('IHDR', ihdr), potong('IDAT', deflateSync(mentah, { level: 9 })), potong('IEND', Buffer.alloc(0))]);
}

const campur = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function adegan(tema) {
  const buf = Buffer.alloc(W * H * 3);
  const matahari = tema.matahari;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = y / H;
      let c = v < 0.5 ? campur(tema.langitAtas, tema.langitBawah, v / 0.5) : campur(tema.tanahAtas, tema.tanahBawah, (v - 0.5) / 0.5);
      // Matahari dengan pendar.
      const d = Math.hypot(x - matahari[0], y - matahari[1]);
      if (d < 150) c = tema.warnaMatahari;
      else if (d < 420) c = campur(c, tema.warnaMatahari, ((420 - d) / 270) ** 2 * 0.5);
      // Dua lapis bukit.
      const bukit1 = H * 0.55 + Math.sin(x / 170) * 70 + Math.sin(x / 61) * 18;
      const bukit2 = H * 0.66 + Math.sin(x / 230 + 2) * 90 + Math.sin(x / 47) * 12;
      if (y > bukit1) c = campur(c, tema.bukitJauh, 0.85);
      if (y > bukit2) c = campur(tema.bukitDekat, tema.tanahBawah, Math.min(1, (y - bukit2) / (H - bukit2)));
      // Kisi tipis (membantu melihat distorsi/zoom).
      if (x % 135 === 0 || y % 160 === 0) c = campur(c, [255, 255, 255], 0.12);
      const i = (y * W + x) * 3;
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
    }
  }
  return png(buf);
}

writeFileSync('public/contoh.png', adegan({
  langitAtas: [36, 59, 120], langitBawah: [244, 160, 110], tanahAtas: [120, 90, 70], tanahBawah: [40, 30, 28],
  matahari: [700, 820], warnaMatahari: [255, 226, 150], bukitJauh: [92, 70, 110], bukitDekat: [46, 72, 58],
}));
writeFileSync('public/contoh-b.png', adegan({
  langitAtas: [14, 92, 110], langitBawah: [170, 230, 210], tanahAtas: [70, 110, 80], tanahBawah: [20, 40, 30],
  matahari: [300, 560], warnaMatahari: [255, 255, 235], bukitJauh: [60, 120, 140], bukitDekat: [150, 110, 60],
}));
console.log('public/contoh.png dan public/contoh-b.png dibuat');
