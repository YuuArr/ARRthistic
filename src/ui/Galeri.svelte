<script lang="ts">
  // Galeri efek: kelompok, cari, favorit, pratinjau bergerak saat kursor di atas kartu.
  import { onDestroy } from 'svelte';
  import { cari } from '../efek/cari';
  import type { DefEfek, Kelompok } from '../efek/format';
  import type { PratinjauEfek } from '../efek/pratinjau-efek';
  import type { Editor } from './editor.svelte';
  import { aturFavorit, bacaFavorit, bacaPakai } from './simpanan-lokal';

  interface Props {
    editor: Editor;
    pratinjau: PratinjauEfek | null;
    onTutup: () => void;
  }
  let { editor, pratinjau, onTutup }: Props = $props();

  type Tab = 'semua' | Kelompok | 'saya';
  const TAB: { id: Tab; label: string }[] = [
    { id: 'semua', label: 'Semua' }, { id: 'gerak', label: 'Gerak' }, { id: 'warna', label: 'Warna' },
    { id: 'tekstur', label: 'Tekstur & film' }, { id: 'fokus', label: 'Fokus & kabur' }, { id: 'transisi', label: 'Transisi' },
    { id: 'teks', label: 'Teks' }, { id: 'saya', label: 'Efek saya' },
  ];
  let tab = $state<Tab>('semua');
  let kueri = $state('');
  let favorit = $state(bacaFavorit());
  let hover = $state<string | null>(null);
  let kanvasHover = $state<HTMLCanvasElement>();
  let pewaktu: ReturnType<typeof setInterval> | null = null;

  const daftar = $derived.by(() => {
    void editor.versiPustaka;
    const pakai = bacaPakai();
    const semua = editor.pustaka.semua();
    if (kueri.trim()) return cari(kueri, semua, pakai, favorit);
    const isi = semua.filter((d) =>
      tab === 'semua' ? true : tab === 'saya' ? editor.pustaka.sumber(d.id) === 'pengguna' : d.kelompok === tab && editor.pustaka.sumber(d.id) === 'bawaan');
    return isi
      .map((d, i) => ({ d, i, fav: favorit.has(d.id) ? 1 : 0, n: pakai[d.id] ?? 0 }))
      .sort((a, b) => b.fav - a.fav || b.n - a.n || a.i - b.i)
      .map((x) => x.d);
  });

  function bintang(e: MouseEvent, d: DefEfek) {
    e.stopPropagation();
    favorit = aturFavorit(d.id, !favorit.has(d.id));
  }

  function mulaiHover(d: DefEfek) {
    hover = d.id;
    berhentiPutar();
    if (!pratinjau) return;
    const t0 = performance.now();
    // 12 fps, satu putaran 2 detik.
    pewaktu = setInterval(() => {
      const ctx = kanvasHover?.getContext('2d');
      if (ctx) pratinjau?.gambarKe(d, ((performance.now() - t0) % 2000) / 2000, ctx);
    }, 83);
  }

  function berhentiPutar() {
    if (pewaktu) clearInterval(pewaktu);
    pewaktu = null;
  }

  function selesaiHover() {
    berhentiPutar();
    hover = null;
  }

  onDestroy(berhentiPutar);
</script>

<div class="galeri" data-uji="galeri" role="dialog" aria-label="Galeri efek">
  <div class="kepala">
    <input type="search" bind:value={kueri} placeholder="Cari efek…" aria-label="Cari efek di galeri" />
    <span class="redup">Klik kartu untuk memakai efek. Bintang = favorit.</span>
    <button onclick={onTutup}>Tutup galeri (Esc)</button>
  </div>
  <div class="tab" role="tablist">
    {#each TAB as t (t.id)}
      <button role="tab" aria-selected={tab === t.id} class:aktif={tab === t.id && !kueri} onclick={() => { tab = t.id; kueri = ''; }}>{t.label}</button>
    {/each}
  </div>
  <div class="kisi">
    {#if daftar.length === 0}
      <p class="redup">{tab === 'saya' ? 'Belum ada efek saya. Seret berkas .efek atau .cube ke jendela, atau pilih balok efek lalu "Simpan sebagai efek saya".' : 'Tidak ada efek yang cocok.'}</p>
    {/if}
    {#each daftar as d (d.id)}
      <div class="kartu" data-uji="kartu-efek" data-id={d.id} role="button" tabindex="0"
        onclick={() => editor.terapkanEfek(d)} onkeydown={(e) => e.key === 'Enter' && editor.terapkanEfek(d)}
        onmouseenter={() => mulaiHover(d)} onmouseleave={selesaiHover}>
        <div class="gambar">
          {#if hover === d.id && pratinjau}
            <canvas bind:this={kanvasHover} width="120" height="213"></canvas>
          {:else if pratinjau}
            <img src={pratinjau.gambarDiam(d)} alt="" width="120" height="213" />
          {:else}
            <span class="tanpa">{d.nama}</span>
          {/if}
        </div>
        <span class="nama">{d.nama}</span>
        <button class="bintang" class:fav={favorit.has(d.id)} onclick={(e) => bintang(e, d)}
          aria-label={favorit.has(d.id) ? `Hapus ${d.nama} dari favorit` : `Jadikan ${d.nama} favorit`}>{favorit.has(d.id) ? '★' : '☆'}</button>
        {#if editor.pustaka.sumber(d.id) === 'pengguna'}
          <button class="buang" onclick={(e) => { e.stopPropagation(); void editor.hapusEfekSaya(d.id); }} aria-label={`Hapus efek saya ${d.nama}`}>🗑</button>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .galeri {
    position: fixed; z-index: 30; top: 49px; left: 220px; right: 0; bottom: max(220px, 34vh);
    display: flex; flex-direction: column; background: var(--latar); border-left: 1px solid var(--garis); box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5);
  }
  .kepala { display: flex; gap: 8px; align-items: center; padding: 8px; border-bottom: 1px solid var(--garis); }
  .kepala input { flex: 0 1 280px; }
  .kepala .redup { flex: 1; }
  .tab { display: flex; gap: 4px; padding: 6px 8px; flex-wrap: wrap; border-bottom: 1px solid var(--garis); }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
  .kisi { flex: 1; overflow-y: auto; padding: 10px; display: grid; grid-template-columns: repeat(auto-fill, 128px); gap: 10px; align-content: start; }
  .kartu { position: relative; display: flex; flex-direction: column; gap: 4px; padding: 4px; border-radius: 8px; cursor: pointer; background: var(--panel); }
  .kartu:hover { outline: 2px solid var(--aksen); }
  .gambar { width: 120px; height: 213px; border-radius: 6px; overflow: hidden; background: #000; display: flex; align-items: center; justify-content: center; }
  .gambar img, .gambar canvas { width: 120px; height: 213px; display: block; }
  .tanpa { padding: 8px; text-align: center; color: var(--redup); font-size: 12px; }
  .nama { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bintang, .buang { position: absolute; top: 6px; min-height: 26px; padding: 0 6px; background: rgba(0, 0, 0, 0.55); border: none; color: #fff; }
  .bintang { right: 6px; }
  .bintang.fav { color: #ffd43b; }
  .buang { left: 6px; }
  .redup { color: var(--redup); font-size: 12px; }
</style>
