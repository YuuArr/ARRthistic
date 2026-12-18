// Pembaca .xlsx kecil untuk shotlist: hanya teks sel (string bersama, inline, angka), tanpa rumus dan format.
// Lembar yang dipilih: yang punya baris judul berisi kolom Efek (dan Waktu/Shot/Durasi bila ada).
import { strFromU8, unzipSync } from 'fflate';
import { kolomDari } from './shotlist';

const ENTITAS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const urai = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITAS[e] ?? m));

const atribut = (tag: string, nama: string) => new RegExp(`\\b${nama}="([^"]*)"`).exec(tag)?.[1];
const teksT = (xml: string) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => urai(m[1])).join('');

function kolomKeIndeks(ref: string): number {
  const huruf = /^[A-Z]+/i.exec(ref)?.[0].toUpperCase() ?? '';
  let n = 0;
  for (const h of huruf) n = n * 26 + h.charCodeAt(0) - 64;
  return n - 1;
}

function bacaLembar(xml: string, bersama: string[]): string[][] {
  const tabel: string[][] = [];
  for (const r of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const baris: string[] = [];
    let berikut = 0;
    for (const c of (r[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = atribut(c[1], 'r');
      const x = ref ? kolomKeIndeks(ref) : berikut;
      berikut = x + 1;
      const isi = c[2] ?? '';
      const t = atribut(c[1], 't');
      const v = /<v>([\s\S]*?)<\/v>/.exec(isi)?.[1];
      const nilai = t === 's' ? (bersama[Number(v)] ?? '') : t === 'inlineStr' ? teksT(isi) : v !== undefined ? urai(v) : '';
      while (baris.length < x) baris.push('');
      baris[x] = nilai;
    }
    tabel.push(baris);
  }
  return tabel;
}

const skorLembar = (tabel: string[][]) => {
  for (const r of tabel.slice(0, 10)) {
    const k = r.map(kolomDari);
    if (k.includes('efek')) return k.some((x) => x === 'waktu' || x === 'shot' || x === 'durasi') ? 2 : 1;
  }
  return 0;
};

export function bacaXlsx(data: Uint8Array): { lembar: string; tabel: string[][] } {
  let berkas: Record<string, Uint8Array>;
  try {
    berkas = unzipSync(data);
  } catch {
    throw new Error('Bukan berkas .xlsx yang sah.');
  }
  const teks = (nama: string) => (berkas[nama] ? strFromU8(berkas[nama]) : null);
  const buku = teks('xl/workbook.xml');
  if (!buku) throw new Error('Bukan berkas .xlsx yang sah (workbook tidak ada).');
  const rels = new Map([...(teks('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\b[^>]*>/g)].map((m) => [atribut(m[0], 'Id'), atribut(m[0], 'Target')]));
  const bersama = [...(teks('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => teksT(m[1] ?? ''));
  const lembar = [...buku.matchAll(/<sheet\b[^>]*>/g)].map((m) => {
    const target = rels.get(/\b[\w]+:id="([^"]*)"/.exec(m[0])?.[1]) ?? '';
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    const xml = teks(path);
    return { nama: urai(atribut(m[0], 'name') ?? ''), tabel: xml ? bacaLembar(xml, bersama) : [] };
  });
  const terbaik = lembar.map((l) => ({ l, skor: skorLembar(l.tabel) })).sort((a, b) => b.skor - a.skor)[0];
  if (!terbaik || !terbaik.skor) throw new Error('Tidak ada lembar dengan kolom "Efek" di berkas ini.');
  return { lembar: terbaik.l.nama, tabel: terbaik.l.tabel };
}
