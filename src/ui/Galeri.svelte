<script lang="ts">
  import { untrack } from 'svelte';
  import type { TabGaleri } from './tampilan.svelte';
  import { tampilan } from './tampilan.svelte';
  // Galeri efek: kelompok, cari, favorit, pratinjau bergerak saat kursor di atas kartu.
  // Tab Suara: suara efek bawaan (Kenney, CC0), dengar dulu lalu klik untuk memasang di playhead.
  import { onDestroy } from 'svelte';
  import { cari } from '../efek/cari';
  import type { DefEfek } from '../efek/format';
  import type { PratinjauEfek } from '../efek/pratinjau-efek';
  import type { Editor } from './editor.svelte';
  import { aturFavorit, bacaFavorit, bacaPakai } from './simpanan-lokal';
  import { KATEGORI_SUARA, cariSuara, urlSuara, type SuaraEfek } from '../suara/katalog';

  interface Props {
    editor: Editor;
    pratinjau: PratinjauEfek | null;
    onTutup: () => void;
    /** Tab yang dibuka pertama (HP: tombol Teks/Transisi/Audio langsung ke tabnya). */
    tabAwal?: TabGaleri;
  }
  let { editor, pratinjau, onTutup, tabAwal = 'semua' }: Props = $props();

  type Tab = TabGaleri;
  const TAB: { id: Tab; label: string }[] = [
    { id: 'semua', label: 'Semua' }, { id: 'gerak', label: 'Gerak' }, { id: 'warna', label: 'Warna' },
    { id: 'tekstur', label: 'Tekstur & film' }, { id: 'fokus', label: 'Fokus & kabur' }, { id: 'transisi', label: 'Transisi' },
    { id: 'teks', label: 'Teks' }, { id: 'suara', label: 'Suara' }, { id: 'saya', label: 'Efek saya' },
  ];
  let tab = $state<Tab>(untrack(() => tabAwal));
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

  // Suara: dikelompokkan per kategori; saat mencari, satu daftar.
  const kelompokSuara = $derived.by(() => {
    const isi = cariSuara(kueri);
    if (kueri.trim()) return [{ id: 'hasil', label: '', isi }];
    return KATEGORI_SUARA.map((k) => ({ id: k.id, label: k.label, isi: isi.filter((s) => s.kategori === k.id) }));
  });
  let pemutarSuara: HTMLAudioElement | null = null;
  let terdengar = $state<string | null>(null);

  function dengar(e: MouseEvent, s: SuaraEfek) {
    e.stopPropagation();
    pemutarSuara?.pause();
    if (terdengar === s.id) {
      terdengar = null;
      return;
    }
    pemutarSuara = new Audio(urlSuara(s.id));
    terdengar = s.id;
    pemutarSuara.onended = () => (terdengar = null);
    void pemutarSuara.play().catch(() => (terdengar = null));
  }

  const detik = (d: number) =>
    d < 0.05 ? '<0,1 dtk' : `${d.toLocaleString('id-ID', { maximumFractionDigits: 1 })} dtk`;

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

  onDestroy(() => {
    berhentiPutar();
    pemutarSuara?.pause();
  });
</script>

<div class="galeri" class:layar-penuh={tampilan.ringkas} data-uji="galeri" role="dialog" aria-label="Galeri efek">
  <div class="kepala">
    <input type="search" bind:value={kueri} placeholder={tab === 'suara' ? 'Cari suara…' : 'Cari efek…'} aria-label={tab === 'suara' ? 'Cari suara efek' : 'Cari efek di galeri'} />
    <span class="redup">{tab === 'suara' ? 'Tekan ▶ untuk mendengar. Klik kartu untuk memasang suara di playhead (baris Suara).' : 'Klik kartu untuk memakai efek. Bintang = favorit.'}</span>
    <button onclick={onTutup}>{tampilan.ringkas ? '✕ Tutup' : 'Tutup galeri (Esc)'}</button>
  </div>
  <div class="tab" role="tablist">
    {#each TAB as t (t.id)}
      <button role="tab" aria-selected={tab === t.id} class:aktif={tab === t.id && (!kueri || t.id === 'suara')} onclick={() => { tab = t.id; kueri = ''; }}>{t.label}</button>
    {/each}
  </div>
  {#if tab === 'suara'}
  <div class="daftar-suara" data-uji="daftar-suara">
    {#each kelompokSuara as k (k.id)}
      {#if k.isi.length}
        {#if k.label}<h3>{k.label}</h3>{/if}
        <div class="kisi-suara">
          {#each k.isi as s (s.id)}
            <div class="kartu-suara" class:main={terdengar === s.id} data-uji="kartu-suara" data-id={s.id} role="button" tabindex="0"
              title="{s.nama} · {s.sumber} (CC0)" onclick={() => editor.pasangSuaraEfek(s)} onkeydown={(e) => e.key === 'Enter' && editor.pasangSuaraEfek(s)}>
              <button class="putar" onclick={(e) => dengar(e, s)} aria-label={terdengar === s.id ? `Hentikan ${s.nama}` : `Dengar ${s.nama}`}>{terdengar === s.id ? '■' : '▶'}</button>
              <span class="nama">{s.nama}</span>
              <span class="durasi">{detik(s.durasi)}</span>
            </div>
          {/each}
        </div>
      {/if}
    {/each}
    {#if kelompokSuara.every((k) => !k.isi.length)}<p class="redup">Tidak ada suara yang cocok.</p>{/if}
    <p class="redup kredit">Suara dari Kenney (kenney.nl), lisensi CC0: bebas dipakai, termasuk untuk video komersial.</p>
  </div>
  {:else}
  <div class="kisi">
    {#if daftar.length === 0}
      <p class="redup">{tab === 'saya' ? 'Belum ada efek saya. Seret berkas .efek atau .cube ke jendela, atau pilih balok efek lalu "Simpan sebagai efek saya".' : 'Tidak ada efek yang cocok.'}</p>
    {/if}
    {#each daftar as d (d.id)}
      <div class="kartu" data-uji="kartu-efek" data-id={d.id} role="button" tabindex="0"
        onclick={() => { editor.terapkanEfek(d); if (tampilan.ringkas) onTutup(); }} onkeydown={(e) => e.key === 'Enter' && editor.terapkanEfek(d)}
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
  {/if}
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
  .daftar-suara { flex: 1; overflow-y: auto; padding: 6px 10px 10px; }
  .daftar-suara h3 { font-size: 12px; margin: 10px 0 6px; color: var(--redup); text-transform: uppercase; letter-spacing: 0.05em; }
  .kisi-suara { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 6px; }
  .kartu-suara { display: flex; align-items: center; gap: 8px; padding: 4px 8px 4px 4px; border-radius: 8px; background: var(--panel); cursor: pointer; }
  .kartu-suara:hover, .kartu-suara.main { outline: 2px solid var(--aksen); }
  .kartu-suara .nama { flex: 1; }
  .putar { min-height: 30px; width: 34px; padding: 0; border-radius: 6px; }
  .durasi { font-size: 11px; color: var(--redup); }
  .kredit { margin-top: 14px; }
  /* Layar sentuh: galeri menutupi seluruh layar; pilih efek lalu galeri ditutup. */
  .galeri.layar-penuh { inset: 0; z-index: 45; border-left: none; }
  .layar-penuh .kepala .redup { display: none; }
  .layar-penuh .kepala input { flex: 1 1 auto; min-height: 40px; }
  .layar-penuh .tab { flex-wrap: nowrap; overflow-x: auto; }
  .layar-penuh .tab :global(button) { flex: none; }
  .layar-penuh .kisi { grid-template-columns: repeat(auto-fill, 100px); gap: 8px; }
  .layar-penuh .gambar, .layar-penuh .gambar img, .layar-penuh .gambar :global(canvas) { width: 92px; height: 164px; }
</style>
