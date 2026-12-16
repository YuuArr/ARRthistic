// Menulis semua efek bawaan ke efek/<kelompok>/<id>.efek dari definisi di scripts/efek/*.mjs.
// Jalankan: node scripts/buat-efek.mjs  (berkas lama di efek/ yang tidak lagi didefinisikan dihapus)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const folderDef = join(akar, 'scripts', 'efek');
const keluar = join(akar, 'efek');

const semua = [];
for (const f of readdirSync(folderDef).filter((x) => x.endsWith('.mjs') && x !== 'bantu.mjs').sort()) {
  const m = await import(join(folderDef, f));
  semua.push(...m.default);
}

rmSync(keluar, { recursive: true, force: true });
for (const e of semua) {
  const folder = join(keluar, e.kelompok);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${e.id}.efek`), `${JSON.stringify(e, null, 2)}\n`);
}
console.log(`${semua.length} efek ditulis ke efek/`);
