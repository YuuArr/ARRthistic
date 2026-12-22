<script lang="ts">
  // Bilah atas: masukkan file, kotak "Ketik efek", simpan, ekspor.
  import { cari } from '../efek/cari';
  import type { Snippet } from 'svelte';
  import type { DefEfek } from '../efek/format';
  import type { Editor } from './editor.svelte';
  import { bacaFavorit, bacaPakai } from './simpanan-lokal';
  import { T } from './teks-ui';
  import { diHp, TEKS_LAPTOP } from '../platform';
  import { tampilan } from './tampilan.svelte';

  interface Props {
    editor: Editor;
    onEkspor: () => void;
    onGaleri?: () => void;
    onPintasan?: () => void;
    onShotlist?: () => void;
    /** Laptop: buka dialog Siapkan untuk HP. */
    onSiapHp?: () => void;
    onTutup: () => void;
    /** Tombol tambahan sebelum tombol pintasan (mis. menu Tata letak). */
    tambahan?: Snippet;
  }
  let { editor, onEkspor, onGaleri, onPintasan, onShotlist, onSiapHp, onTutup, tambahan }: Props = $props();

  let kotak: HTMLInputElement;
  let kueri = $state('');
  let sorot = $state(0);
  const hasil = $derived(kueri.trim() ? cari(kueri, editor.pustaka.semua(), bacaPakai(), bacaFavorit()) : []);

  export function fokusKetik() {
    kotak.focus();
    kotak.select();
  }

  function terapkan(def: DefEfek | undefined) {
    if (!def) {
      if (kueri.trim()) editor.beritahu(`Efek "${kueri.trim()}" tidak ditemukan. Coba kata lain atau buka Galeri.`, true);
      return;
    }
    editor.terapkanEfek(def);
    kueri = '';
    sorot = 0;
    kotak.blur();
  }

  function tombol(e: KeyboardEvent) {
    if (e.key === 'Enter') terapkan(hasil[sorot] ?? hasil[0]);
    else if (e.key === 'ArrowDown') sorot = Math.min(hasil.length - 1, sorot + 1);
    else if (e.key === 'ArrowUp') sorot = Math.max(0, sorot - 1);
    else if (e.key === 'Escape') {
      kueri = '';
      kotak.blur();
    } else return;
    e.preventDefault();
  }
</script>

<header class="bilah" class:ringkas={tampilan.ringkas}>
  {#if tampilan.ringkas}
    <button class="utama" onclick={() => editor.pilihDanImpor()} aria-label="Masukkan file" title="Masukkan file">＋</button>
  {:else}
    <button class="utama" onclick={() => editor.pilihDanImpor()}>{T.masukkanFile}</button>
  {/if}
  <div class="ketik">
    <input
      bind:this={kotak}
      bind:value={kueri}
      oninput={() => (sorot = 0)}
      onkeydown={tombol}
      placeholder={tampilan.ringkas ? 'Cari efek…' : `${T.ketikEfek} (Ctrl+K)`}
      aria-label="Ketik efek"
      data-uji="ketik-efek"
    />
    {#if hasil.length}
      <ul class="saran" data-uji="saran-efek">
        {#each hasil as d, i (d.id)}
          <li><button class:sorot={i === sorot} onmousedown={(e) => { e.preventDefault(); terapkan(d); }}>{d.nama}</button></li>
        {/each}
      </ul>
    {/if}
  </div>
  {#if onGaleri && !tampilan.ringkas}<button onclick={onGaleri} title="Ctrl+G">{T.galeri}</button>{/if}
  {#if onShotlist}<button onclick={onShotlist} title="Tempel shotlist, efek dipasang otomatis" aria-label="Shotlist">📋{tampilan.ringkas ? '' : ' Shotlist'}</button>{/if}
  {@render tambahan?.()}
  {#if onPintasan && !tampilan.ringkas}<button onclick={onPintasan} title="Daftar pintasan keyboard (?)" aria-label="Pintasan keyboard">⌨</button>{/if}
  <span class="nama">{editor.proyek.nama}{editor.adaPerubahan ? ' •' : ''}</span>
  {#if editor.hanyaLihat}<span class="lencana" data-uji="hanya-lihat" title="Proyek {editor.hanyaLihat}">👁 Hanya lihat</span>{/if}
  {#if onSiapHp}<button onclick={onSiapHp} title="Kumpulkan file proyek supaya bisa dibuka di HP" data-uji="tombol-siap-hp">📱{editor.siapHp ? ' ✓' : ''} HP</button>{/if}
  {#if tampilan.ringkas}
    <button onclick={() => editor.simpan()} aria-label="Simpan" title="Simpan">💾</button>
  {:else}
    <button onclick={() => editor.simpan()}>{T.simpan}</button>
  {/if}
  {#if diHp() && tampilan.ringkas}
    <!-- ekspor hanya di laptop: tombol mati tidak perlu memakan tempat di layar HP -->
  {:else if diHp()}
    <button disabled title="{TEKS_LAPTOP}: ekspor memakai FFmpeg" data-uji="ekspor-laptop">{T.ekspor} (laptop)</button>
  {:else}
    <button class="utama" onclick={onEkspor} title="Ctrl+E">{T.ekspor}</button>
  {/if}
  <button onclick={onTutup} aria-label="Tutup proyek" title="Tutup proyek">✕</button>
</header>

<style>
  .bilah { display: flex; gap: 8px; align-items: center; padding: 8px; border-bottom: 1px solid var(--garis); background: var(--panel); }
  .ketik { position: relative; flex: 0 1 320px; }
  .ketik input { width: 100%; box-sizing: border-box; min-height: 32px; padding: 0 10px; border-radius: 6px; border: 1px solid var(--garis); background: var(--latar); color: var(--teks); font: inherit; }
  .saran { position: absolute; z-index: 20; top: 36px; left: 0; right: 0; margin: 0; padding: 4px; list-style: none; background: var(--panel); border: 1px solid var(--garis); border-radius: 6px; }
  .saran button { width: 100%; text-align: left; border: none; background: none; }
  .saran button.sorot, .saran button:hover { background: var(--aksen); color: #fff; }
  .nama { flex: 1; text-align: right; color: var(--redup); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lencana { padding: 2px 8px; border-radius: 10px; background: var(--peringatan, #a66d00); color: #fff; font-size: 12px; white-space: nowrap; }
  .bilah.ringkas { gap: 6px; padding: 4px 6px; overflow-x: auto; }
  .bilah.ringkas button { flex: none; min-height: 40px; min-width: 40px; padding: 0 10px; white-space: nowrap; }
  .bilah.ringkas .ketik { flex: 1 1 140px; min-width: 110px; }
  .bilah.ringkas .ketik input { min-height: 40px; }
  .bilah.ringkas .nama { flex: 0 1 auto; min-width: 0; max-width: 30vw; font-size: 12px; }
</style>
