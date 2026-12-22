<script lang="ts">
  // Baris alat bawah di HP. Isinya berubah sesuai pilihan:
  // tanpa pilihan = tambah media/teks/efek/transisi/audio; klip dipilih = potong, hapus, kecepatan, volume, ukuran.
  // Kecepatan, volume dan ukuran dibuka sebagai panel kecil di atas baris alat.
  import { untrack } from 'svelte';
  import { aturMagnet } from '../inti/perintah';
  import { BINGKAI_NOL } from '../inti/bingkai';
  import type { Editor } from './editor.svelte';
  import type { TabGaleri } from './tampilan.svelte';

  interface Props {
    editor: Editor;
    onMedia: () => void;
    onGaleri: (tab: TabGaleri) => void;
    onPengaturan: () => void;
    onShotlist: () => void;
    /** Hanya laptop (jendela sempit). */
    onEkspor?: () => void;
    onSiapHp?: () => void;
  }
  let { editor, onMedia, onGaleri, onPengaturan, onShotlist, onEkspor, onSiapHp }: Props = $props();

  type Panel = 'kecepatan' | 'volume' | 'ukuran' | 'lainnya';
  let panel = $state<Panel | null>(null);

  const pil = $derived(editor.pilihan);
  const klip = $derived(pil?.jenis === 'klip' && pil.ids.length === 1 ? editor.proyek.klip.find((k) => k.id === pil.ids[0]) : undefined);
  const bahan = $derived(klip ? editor.proyek.bahan.find((b) => b.id === klip.bahanId) : undefined);
  const persen = (v: number) => `${Math.round(v * 100)} %`;

  // Pilihan berubah: panel milik klip lama ditutup.
  $effect(() => {
    void pil;
    untrack(() => {
      if (panel !== 'lainnya') panel = null;
    });
  });

  const buka = (p: Panel) => (panel = panel === p ? null : p);
  const lalu = (f: () => void) => () => {
    panel = null;
    f();
  };
  const angka = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
  const CEPAT = [0.25, 0.5, 1, 1.5, 2, 3, 4];
</script>

<div class="alat-hp" data-uji="alat-hp">
  {#if panel}
    <div class="panel" role="dialog" aria-label="Panel {panel}" data-uji="panel-{panel}">
      {#if panel === 'kecepatan' && klip}
        <div class="judul">⏱ Kecepatan <b>{klip.kecepatan.toFixed(2).replace(/\.?0+$/, '')}×</b></div>
        <input type="range" min="0.25" max="4" step="0.05" value={klip.kecepatan} aria-label="Kecepatan"
          onchange={(e) => editor.aturKlipTerpilih({ kecepatan: angka(e) })} />
        <div class="pilihan">
          {#each CEPAT as c (c)}<button class:aktif={klip.kecepatan === c} onclick={() => editor.aturKlipTerpilih({ kecepatan: c })}>{c}×</button>{/each}
        </div>
      {:else if panel === 'volume' && klip}
        <div class="judul">🔊 Volume <b>{klip.bisu ? 'bisu' : persen(klip.volume)}</b></div>
        <input type="range" min="0" max="200" step="5" value={Math.round(klip.volume * 100)} aria-label="Volume"
          onchange={(e) => editor.aturKlipTerpilih({ volume: angka(e) / 100, bisu: false })} />
        <div class="pilihan">
          <button class:aktif={klip.bisu} onclick={() => editor.aturKlipTerpilih({ bisu: !klip.bisu })}>{klip.bisu ? '🔊 Bunyikan' : '🔇 Bisukan'}</button>
          <button onclick={() => editor.aturKlipTerpilih({ volume: 1, bisu: false })}>100 %</button>
        </div>
      {:else if panel === 'ukuran' && klip}
        {@const b = klip.bingkai ?? BINGKAI_NOL}
        <div class="judul">🔍 Ukuran <b>{persen(b.skala)}</b> <span class="redup">· cubit pratinjau juga bisa</span></div>
        <input type="range" min="10" max="400" step="5" value={Math.round(b.skala * 100)} aria-label="Ukuran"
          oninput={(e) => editor.aturBingkai(klip.id, { ...b, skala: angka(e) / 100 })} />
        <div class="pilihan">
          <button onclick={() => editor.aturBingkai(klip.id, undefined)}>↺ Kembali 100 % di tengah</button>
        </div>
      {:else if panel === 'lainnya'}
        <div class="menu">
          <button onclick={lalu(onShotlist)}>📋 Shotlist</button>
          <button onclick={lalu(() => editor.simpanFrame())}>📷 Simpan gambar</button>
          <button class:aktif={editor.proyek.magnet} onclick={() => editor.lakukan(aturMagnet(!editor.proyek.magnet))}>🧲 Rapat {editor.proyek.magnet ? 'nyala' : 'mati'}</button>
          <button onclick={lalu(() => editor.simpan(true))}>💾 Simpan sebagai</button>
          <button onclick={lalu(onPengaturan)}>⚙ Pengaturan</button>
          {#if onSiapHp}<button onclick={lalu(onSiapHp)}>📱 Siapkan untuk HP</button>{/if}
          {#if onEkspor}<button onclick={lalu(onEkspor)}>⬇ Ekspor MP4</button>{/if}
        </div>
      {/if}
    </div>
  {/if}

  <div class="baris-alat">
    {#if !pil}
      <button onclick={onMedia} data-uji="alat-media"><span>＋</span>Media</button>
      <button onclick={() => onGaleri('teks')} data-uji="alat-teks"><span>T</span>Teks</button>
      <button onclick={() => onGaleri('semua')} data-uji="alat-efek"><span>✨</span>Efek</button>
      <button onclick={() => onGaleri('transisi')} data-uji="alat-transisi"><span>⇄</span>Transisi</button>
      <button onclick={() => onGaleri('suara')} data-uji="alat-audio"><span>♪</span>Audio</button>
      <button class:aktif={panel === 'lainnya'} onclick={() => buka('lainnya')} data-uji="alat-lainnya"><span>⋯</span>Lainnya</button>
    {:else}
      <button onclick={() => editor.potong()} data-uji="alat-potong"><span>✂</span>Potong</button>
      <button onclick={() => editor.hapusPilihan()} data-uji="alat-hapus"><span>🗑</span>Hapus</button>
      <button onclick={() => editor.duplikatPilihan()}><span>⧉</span>Duplikat</button>
      {#if klip}
        <button class:aktif={panel === 'kecepatan'} onclick={() => buka('kecepatan')} data-uji="alat-kecepatan"><span>⏱</span>Kecepatan</button>
        {#if bahan?.jenis !== 'foto'}<button class:aktif={panel === 'volume'} onclick={() => buka('volume')} data-uji="alat-volume"><span>🔊</span>Volume</button>{/if}
        {#if bahan?.jenis !== 'audio'}<button class:aktif={panel === 'ukuran'} onclick={() => buka('ukuran')} data-uji="alat-ukuran"><span>🔍</span>Ukuran</button>{/if}
        <button onclick={() => onGaleri('semua')}><span>✨</span>Efek</button>
      {/if}
      <button onclick={onPengaturan} data-uji="alat-pengaturan"><span>⚙</span>Atur</button>
      <button onclick={() => (editor.pilihan = null)} data-uji="alat-selesai"><span>✓</span>Selesai</button>
    {/if}
  </div>
</div>

<style>
  .alat-hp { position: relative; background: var(--panel); border-top: 1px solid var(--garis); padding-bottom: env(safe-area-inset-bottom); }
  .baris-alat { display: flex; gap: 2px; padding: 4px; overflow-x: auto; scrollbar-width: none; }
  .baris-alat button { flex: 1 0 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    min-height: 52px; padding: 2px 4px; border: none; border-radius: 10px; background: none; font-size: 11px; color: var(--redup); }
  .baris-alat button span { font-size: 19px; line-height: 1.1; color: var(--teks); }
  .baris-alat button.aktif, .baris-alat button:active { background: rgba(176, 79, 174, 0.25); color: var(--teks); }
  .panel { position: absolute; left: 6px; right: 6px; bottom: calc(100% + 6px); z-index: 34; display: flex; flex-direction: column; gap: 8px;
    padding: 12px; border-radius: 14px; background: var(--panel); border: 1px solid var(--garis); box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.5); }
  .judul { font-size: 13px; color: var(--redup); }
  .judul b { color: var(--teks); margin-left: 4px; }
  .redup { font-size: 11px; }
  .panel input[type='range'] { width: 100%; height: 32px; accent-color: var(--aksen); }
  .pilihan, .menu { display: flex; flex-wrap: wrap; gap: 6px; }
  .pilihan button { flex: 1 0 auto; min-height: 40px; }
  .menu button { flex: 1 0 45%; min-height: 44px; text-align: left; }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
</style>
