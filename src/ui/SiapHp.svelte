<script lang="ts">
  // Dialog "📱 Siapkan untuk HP": kumpulkan semua bahan ke folder proyek supaya bisa disinkron ke HP.
  import type { Editor } from './editor.svelte';

  interface Props {
    editor: Editor;
    onTutup: () => void;
  }
  let { editor, onTutup }: Props = $props();

  let mode = $state<'pindah' | 'salin'>('pindah');
  let sibuk = $state(false);
  let progres = $state('');
  let hasil = $state<{ gagal: string[] } | null>(null);

  async function mulai() {
    sibuk = true;
    hasil = null;
    try {
      hasil = await editor.siapkanUntukHp(mode, (n, total) => (progres = `Memindahkan ${n} dari ${total} berkas…`));
    } finally {
      sibuk = false;
      progres = '';
    }
  }
</script>

<div class="latar" role="presentation">
  <div class="dialog" role="dialog" aria-label="Siapkan untuk HP">
    <h2>📱 Siapkan untuk HP</h2>
    <p>
      Semua file proyek dikumpulkan di folder proyek: footage ke <code>bahan/</code>, salinan kecil (540p) dan gelombang suara ke
      <code>.arrthistic/</code>. Sinkronkan folder proyek itu ke HP dengan Syncthing.
    </p>
    {#if editor.siapHp}<p class="ok" data-uji="sudah-siap-hp">✓ Proyek ini sudah siap HP. Jalankan lagi bila ada bahan baru dari luar folder.</p>{/if}
    <fieldset disabled={sibuk}>
      <legend>Footage di luar folder proyek</legend>
      <label><input type="radio" bind:group={mode} value="pindah" /> Pindahkan (hemat ruang, disarankan)</label>
      <label><input type="radio" bind:group={mode} value="salin" /> Salin (file asli tetap di tempatnya; butuh ruang 2×)</label>
    </fieldset>
    {#if progres}<p>{progres}</p>{/if}
    {#if hasil}
      {#if hasil.gagal.length}
        <p class="gagal">Sebagian gagal (path lama tetap dipakai):</p>
        <ul class="gagal">{#each hasil.gagal as g (g)}<li>{g}</li>{/each}</ul>
      {:else}
        <p class="ok" data-uji="siap-hp-selesai">✓ Selesai. Salinan kecil dibuat di latar; tunggu sampai semua bahan "siap" sebelum menyinkronkan.</p>
      {/if}
    {/if}
    <div class="tombol">
      <button onclick={onTutup} disabled={sibuk}>Tutup</button>
      <button class="utama" onclick={mulai} disabled={sibuk || !editor.proyek.bahan.length}>{sibuk ? 'Sedang memproses…' : 'Siapkan'}</button>
    </div>
  </div>
</div>

<style>
  .latar { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); display: grid; place-items: center; z-index: 20; }
  .dialog { background: var(--panel); border: 1px solid var(--garis); border-radius: 8px; padding: 20px; width: min(520px, 92vw); }
  h2 { margin: 0 0 8px; font-size: 18px; }
  fieldset { border: 1px solid var(--garis); border-radius: 6px; margin: 12px 0; display: grid; gap: 6px; }
  .tombol { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
  .ok { color: var(--ok); }
  .gagal { color: var(--galat); }
  code { font-size: 12px; }
</style>
