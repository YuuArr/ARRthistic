<script lang="ts">
  // Penjelajah folder HP untuk membuka/menyimpan proyek dan memasukkan video dari galeri.
  import { untrack } from 'svelte';
  import type { Backend, IsiFolder } from '../backend';
  import { folderDari } from '../inti/model';
  import { gabungPath } from '../inti/siap-hp';
  import { FOLDER_AWAL_HP } from '../platform';
  import { folderTerakhir, ingatFolder, pemilih, type PermintaanPilih } from './pemilih-hp.svelte';

  let { backend }: { backend: Backend } = $props();
  const m = $derived(pemilih.minta as PermintaanPilih);

  let folder = $state(folderTerakhir());
  let isi = $state.raw<IsiFolder[]>([]);
  let galat = $state('');
  let dipilih = $state<string[]>([]);
  let nama = $state(untrack(() => m.namaBawaan.replace(/\.[^.]+$/, '')));
  let folderProyek = $state(true);
  let namaFolderBaru = $state<string | null>(null);

  const PINTAS = [
    { label: 'Memori HP', path: FOLDER_AWAL_HP },
    { label: 'Kamera', path: `${FOLDER_AWAL_HP}/DCIM/Camera` },
    { label: 'Download', path: `${FOLDER_AWAL_HP}/Download` },
    { label: 'Movies', path: `${FOLDER_AWAL_HP}/Movies` },
  ];

  const cocok = (n: string) => !m.ekstensi.length || m.ekstensi.includes(n.split('.').pop()?.toLowerCase() ?? '');
  const tampil = $derived(isi.filter((x) => !x.nama.startsWith('.') && (x.folder || (m.mode === 'buka' && cocok(x.nama)) || (m.mode === 'simpan' && cocok(x.nama)))));
  const ukuran = (b: number) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b > 1e6 ? `${(b / 1e6).toFixed(0)} MB` : `${Math.ceil(b / 1e3)} KB`);

  async function masuk(f: string) {
    galat = '';
    try {
      isi = await backend.daftarFolder(f);
      folder = f;
      dipilih = [];
    } catch {
      galat = folder === f || isi.length === 0
        ? 'Folder tidak bisa dibaca. Buka Setelan HP → Aplikasi → ARRthistic → izinkan "Akses semua file", lalu coba lagi.'
        : 'Folder tidak bisa dibuka.';
      if (folder !== f && isi.length === 0 && f !== FOLDER_AWAL_HP) void masuk(FOLDER_AWAL_HP);
    }
  }
  $effect(() => {
    void masuk(folderTerakhir());
  });

  const naik = $derived(folder.replace(/\/+$/, '') !== FOLDER_AWAL_HP && folder.includes('/') ? folderDari(folder) : null);

  function ketuk(x: IsiFolder) {
    const p = gabungPath(folder, x.nama);
    if (x.folder) return void masuk(p);
    if (m.mode === 'simpan') {
      nama = x.nama.replace(/\.[^.]+$/, '');
      folderProyek = false;
      return;
    }
    if (!m.banyak) return selesai([p]);
    dipilih = dipilih.includes(p) ? dipilih.filter((y) => y !== p) : [...dipilih, p];
  }

  async function selesai(paths: string[]) {
    ingatFolder(folder);
    m.jawab(paths);
  }

  async function simpanDiSini() {
    const n = nama.trim().replace(/[\\/:*?"<>|]/g, '-');
    if (!n) return void (galat = 'Isi nama proyek dulu.');
    const ext = m.ekstensi[0] ? `.${m.ekstensi[0]}` : '';
    try {
      let tujuan = folder;
      if (folderProyek) {
        tujuan = gabungPath(folder, n);
        await backend.buatFolder(tujuan);
      }
      await selesai([gabungPath(tujuan, `${n}${ext}`)]);
    } catch (e) {
      galat = `Folder tidak bisa dibuat: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  async function buatFolderBaru() {
    const n = (namaFolderBaru ?? '').trim().replace(/[\\/:*?"<>|]/g, '-');
    namaFolderBaru = null;
    if (!n) return;
    try {
      await backend.buatFolder(gabungPath(folder, n));
      await masuk(gabungPath(folder, n));
    } catch (e) {
      galat = `Folder tidak bisa dibuat: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
</script>

<div class="lapis">
  <div class="pemilih" role="dialog" aria-label={m.judul} data-uji="pemilih-hp">
    <header>
      <b>{m.judul}</b>
      <button class="tutup" aria-label="Batal" onclick={() => m.jawab(null)}>✕</button>
    </header>
    <div class="pintas">
      {#each PINTAS as p (p.path)}<button onclick={() => masuk(p.path)}>{p.label}</button>{/each}
    </div>
    <div class="lokasi">
      <button disabled={!naik} aria-label="Folder atas" onclick={() => naik && masuk(naik)}>⬆</button>
      <span title={folder}>{folder.replace(FOLDER_AWAL_HP, 'Memori HP')}</span>
      <button aria-label="Folder baru" onclick={() => (namaFolderBaru = '')}>＋📁</button>
    </div>
    {#if namaFolderBaru !== null}
      <div class="baris-isi">
        <!-- svelte-ignore a11y_autofocus -->
        <input bind:value={namaFolderBaru} placeholder="Nama folder" autofocus onkeydown={(e) => e.key === 'Enter' && buatFolderBaru()} />
        <button onclick={buatFolderBaru}>Buat</button>
      </div>
    {/if}
    {#if galat}<p class="galat" role="alert">{galat}</p>{/if}
    <ul>
      {#each tampil as x (x.nama)}
        {@const p = gabungPath(folder, x.nama)}
        <li>
          <button class="isi" class:pilih={dipilih.includes(p)} data-uji="isi-folder" onclick={() => ketuk(x)}>
            <span class="ikon">{x.folder ? '📁' : dipilih.includes(p) ? '☑' : '📄'}</span>
            <span class="nama">{x.nama}</span>
            {#if !x.folder}<span class="ukuran">{ukuran(x.ukuran)}</span>{/if}
          </button>
        </li>
      {:else}
        <li class="kosong">Tidak ada file yang cocok di folder ini.</li>
      {/each}
    </ul>
    <footer>
      {#if m.mode === 'simpan'}
        <label class="baris-isi">Nama <input bind:value={nama} data-uji="nama-simpan" /></label>
        <label class="centang"><input type="checkbox" bind:checked={folderProyek} /> Buat folder proyek sendiri (disarankan)</label>
        <button class="utama" onclick={simpanDiSini} data-uji="simpan-di-sini">Simpan di sini</button>
      {:else if m.banyak}
        <button class="utama" disabled={!dipilih.length} onclick={() => selesai(dipilih)} data-uji="pakai-pilihan">Masukkan {dipilih.length || ''} file</button>
      {/if}
    </footer>
  </div>
</div>

<style>
  .lapis { position: fixed; inset: 0; z-index: 60; display: flex; align-items: stretch; justify-content: center; background: rgba(0, 0, 0, 0.6); }
  .pemilih { display: flex; flex-direction: column; width: min(560px, 100vw); background: var(--panel); border-left: 1px solid var(--garis); border-right: 1px solid var(--garis); }
  header, .lokasi, .pintas, footer, .baris-isi { display: flex; align-items: center; gap: 8px; padding: 8px 12px; }
  header { justify-content: space-between; border-bottom: 1px solid var(--garis); }
  .pintas { overflow-x: auto; }
  .lokasi span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; font-size: 13px; color: var(--redup); }
  button { min-height: 44px; min-width: 44px; }
  ul { flex: 1; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
  .isi { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 12px; border: none; border-radius: 0; background: none; text-align: left; }
  .isi.pilih { background: rgba(176, 79, 174, 0.25); }
  .nama { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ukuran { color: var(--redup); font-size: 12px; }
  .kosong { padding: 16px; color: var(--redup); }
  .galat { margin: 0 12px; color: var(--galat); font-size: 13px; }
  footer { flex-wrap: wrap; border-top: 1px solid var(--garis); }
  footer .utama { margin-left: auto; }
  .baris-isi input { flex: 1; min-height: 40px; }
  .centang { display: flex; align-items: center; gap: 6px; font-size: 13px; }
</style>
