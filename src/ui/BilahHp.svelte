<script lang="ts">
  // Bilah atas HP: tipis, hanya tutup, nama proyek, urungkan/ulangi, simpan.
  import type { Editor } from './editor.svelte';

  let { editor, onTutup }: { editor: Editor; onTutup: () => void } = $props();
</script>

<header class="bilah-hp" data-uji="bilah-hp">
  <button class="ikon" onclick={onTutup} aria-label="Tutup proyek" title="Tutup proyek">✕</button>
  <span class="nama">{editor.proyek.nama}{editor.adaPerubahan ? ' •' : ''}</span>
  {#if editor.hanyaLihat}<span class="lencana" data-uji="hanya-lihat" title="Proyek {editor.hanyaLihat}">👁 Hanya lihat</span>{/if}
  <button class="ikon" onclick={() => editor.urungkan()} disabled={!editor.bisaUrungkan} aria-label="Urungkan" title="Urungkan">↶</button>
  <button class="ikon" onclick={() => editor.ulangi()} disabled={!editor.bisaUlangi} aria-label="Ulangi" title="Ulangi">↷</button>
  <button class="ikon simpan" onclick={() => editor.simpan()} aria-label="Simpan" title="Simpan">💾</button>
</header>

<style>
  .bilah-hp { display: flex; align-items: center; gap: 4px; padding: 2px 6px; background: var(--panel); border-bottom: 1px solid var(--garis); }
  .ikon { min-width: 40px; min-height: 40px; padding: 0; font-size: 18px; border: none; background: none; }
  .ikon:disabled { opacity: 0.3; }
  .nama { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 600; }
  .lencana { padding: 2px 8px; border-radius: 10px; background: var(--peringatan, #a66d00); color: #fff; font-size: 12px; white-space: nowrap; }
</style>
