// Menyiapkan sidecar FFmpeg untuk Tauri.
// Windows: unduh build LGPL BtbN (FFmpeg 8.1). Linux (CI/tes): tautkan ffmpeg sistem.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TUJUAN = join(import.meta.dirname, '..', 'src-tauri', 'binaries');
const URL_WIN = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n8.1-latest-win64-lgpl-8.1.zip';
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
  const res = await fetch(URL_WIN);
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
