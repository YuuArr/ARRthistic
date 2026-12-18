<script lang="ts">
  // Panel kiri: daftar bahan. Tekan lalu seret ke timeline (pointer, bukan HTML5 drag: Tauri mematikannya).
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import { IKON_JENIS, T } from './teks-ui';
  import { WARNA_SOLID_CEPAT } from '../media/gambar-dibuat';

  let { editor }: { editor: Editor } = $props();

  function mulaiSeret(e: PointerEvent, bahanId: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    editor.seret = { bahanId, x: e.clientX, y: e.clientY };
  }

  // "+ Warna solid": hitam, putih, krem, atau warna bebas jadi bahan foto seukuran proyek.
  let bukaWarna = $state(false);
  let warnaBebas = $state('#336699');
  async function tambahWarna(warna: string) {
    if (await editor.tambahWarnaSolid(warna)) bukaWarna = false;
  }

  const keterangan = (id: string, jenis: string) => {
    const s = editor.status[id];
    if (!s || s.tahap === 'siap' || jenis !== 'video') return '';
    return s.tahap === 'menormalisasi' ? `mengubah format… ${Math.round(s.persen)}%` : `menyiapkan… ${Math.round(s.persen)}%`;
  };
</script>

<aside class="bahan">
  <div class="atas">
    <h2>Bahan</h2>
    <button class="kecil" data-uji="tombol-warna-solid" aria-expanded={bukaWarna} onclick={() => (bukaWarna = !bukaWarna)} title="Layar hitam atau warna solid lain, untuk dipakai di baris video mana saja">+ Warna solid</button>
  </div>
  {#if bukaWarna}
    <div class="warna" data-uji="pilih-warna-solid">
      {#each WARNA_SOLID_CEPAT as w (w.warna)}
        <button class="contoh" onclick={() => tambahWarna(w.warna)} title={w.warna}><span class="kotak" style:background={w.warna}></span>{w.nama}</button>
      {/each}
      <label class="bebas">
        <input type="color" bind:value={warnaBebas} aria-label="Warna lain" />
        <button onclick={() => tambahWarna(warnaBebas)}>Tambah {warnaBebas.toUpperCase()}</button>
      </label>
    </div>
  {/if}
  {#if editor.proyek.bahan.length === 0}
    <p class="redup">{T.bahanKosong}</p>
  {/if}
  <ul>
    {#each editor.proyek.bahan as b (b.id)}
      <li
        data-uji="bahan"
        data-jenis={b.jenis}
        class:hilang={b.hilang}
        onpointerdown={(e) => mulaiSeret(e, b.id)}
        title={b.hilang ? `File tidak ditemukan: ${b.path}` : b.path}
      >
        <span class="ikon">{IKON_JENIS[b.jenis]}</span>
        <span class="nama">{namaBerkas(b.path)}</span>
        {#if keterangan(b.id, b.jenis)}<span class="status">{keterangan(b.id, b.jenis)}</span>{/if}
        {#if b.hilang}
          <span class="status merah">file hilang</span>
          <button class="cari" onpointerdown={(e) => e.stopPropagation()} onclick={() => editor.cariFile(b.id)}>Cari file</button>
        {/if}
      </li>
    {/each}
  </ul>
</aside>

<style>
  .bahan { padding: 10px 12px; overflow-y: auto; border-right: 1px solid var(--garis); background: var(--panel); }
  .atas { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-bottom: 10px; }
  .kecil { font-size: 11.5px; padding: 2px 8px; }
  .warna { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; padding: 8px; border: 1px solid var(--garis); border-radius: 6px; }
  .contoh { display: flex; align-items: center; gap: 6px; font-size: 12px; padding: 3px 8px; }
  .kotak { width: 14px; height: 14px; border-radius: 3px; border: 1px solid rgba(255, 255, 255, 0.35); }
  .bebas { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .bebas input { width: 32px; height: 24px; padding: 0; border: none; background: none; }
  h2 { font-size: 13px; margin: 0; color: var(--redup); text-transform: uppercase; letter-spacing: 0.05em; }
  ul { list-style: none; margin: 0; padding: 0; }
  li {
    display: grid; grid-template-columns: 22px 1fr; column-gap: 6px; align-items: center;
    padding: 6px; border-radius: 6px; cursor: grab; user-select: none; touch-action: none;
  }
  li:hover { background: var(--garis); }
  .nama { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status { grid-column: 2; font-size: 11px; color: var(--redup); }
  .merah, .hilang .nama { color: var(--galat); }
  .redup { color: var(--redup); }
  .cari { grid-column: 2; justify-self: start; min-height: 26px; margin-top: 4px; border-color: var(--galat); }
</style>
