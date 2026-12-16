// Menyiapkan sidecar FFmpeg untuk Tauri.
// Windows: unduh build LGPL BtbN (FFmpeg 8.1). Linux (CI/tes): tautkan ffmpeg sistem.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TUJUAN = join(import.meta.dirname, '..', 'src-tauri', 'binaries');
// Repo BtbN/FFmpeg-Builds pindah ke FFmpeg-Builds/FFmpeg-Builds (Desember 2026).
const REPO = 'FFmpeg-Builds/FFmpeg-Builds';
const ASET = 'ffmpeg-n8.1-latest-win64-lgpl-8.1.zip';
// Varian LGPL statis (bukan -shared, bukan gpl) dari cabang 8.1.
const POLA_ASET = /win64-lgpl-8\.1\.zip$/;

/** URL arsip: rilis "latest" bila asetnya ada; bila tidak (sedang diganti), rilis harian terbaru yang punya aset LGPL 8.1. */
async function cariUrlWin() {
  const tetap = `https://github.com/${REPO}/releases/download/latest/${ASET}`;
  if ((await fetch(tetap, { method: 'HEAD' })).ok) return tetap;
  const kepala = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) kepala.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=15`, { headers: kepala });
  if (!res.ok) throw new Error(`Daftar rilis FFmpeg gagal: HTTP ${res.status}`);
  const daftar = await res.json();
  for (const rilis of daftar) {
    const aset = rilis.assets.find((a) => POLA_ASET.test(a.name));
    if (aset) {
      console.log(`FFmpeg: memakai ${rilis.tag_name}/${aset.name}`);
      return aset.browser_download_url;
    }
  }
  const contoh = daftar.slice(0, 2).flatMap((r) => r.assets.map((a) => `${r.tag_name}/${a.name}`)).filter((n) => n.includes('win64'));
  throw new Error(`Tidak ada rilis FFmpeg LGPL 8.1 untuk Windows. Aset win64 yang ada:\n${contoh.join('\n') || '(tidak ada)'}`);
}
mkdirSync(TUJUAN, { recursive: true });

function cariBerkas(folder, nama) {
  for (const isi of readdirSync(folder, { withFileTypes: true })) {
    const p = join(folder, isi.name);
    if (isi.isDirectory()) {
      const ketemu = cariBerkas(p, nama);
      if (ketemu) return ketemu;
    } else if (isi.name === nama) return p;
  }
  return null;
}

if (process.platform === 'win32') {
  const sementara = mkdtempSync(join(tmpdir(), 'ffmpeg-'));
  const zip = join(sementara, 'ffmpeg.zip');
  const res = await fetch(await cariUrlWin());
  if (!res.ok) throw new Error(`Unduh FFmpeg gagal: HTTP ${res.status}`);
  writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  execFileSync('tar', ['-xf', zip, '-C', sementara]);
  for (const nama of ['ffmpeg', 'ffprobe']) {
    const sumber = cariBerkas(sementara, `${nama}.exe`);
    if (!sumber) throw new Error(`${nama}.exe tidak ada di arsip`);
    copyFileSync(sumber, join(TUJUAN, `${nama}-x86_64-pc-windows-msvc.exe`));
  }
  const lisensi = cariBerkas(sementara, 'LICENSE.txt');
  if (lisensi) copyFileSync(lisensi, join(TUJUAN, 'FFMPEG-LICENSE.txt'));
  rmSync(sementara, { recursive: true, force: true });
} else {
  const triple = execFileSync('rustc', ['-vV']).toString().match(/host: (\S+)/)[1];
  for (const nama of ['ffmpeg', 'ffprobe']) {
    const tujuan = join(TUJUAN, `${nama}-${triple}`);
    if (!existsSync(tujuan)) symlinkSync(`/usr/bin/${nama}`, tujuan);
  }
}
console.log('Sidecar FFmpeg siap di', TUJUAN);
