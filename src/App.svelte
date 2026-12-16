<script lang="ts">
  import CekKemampuan from './cek/CekKemampuan.svelte';

  let layar: 'awal' | 'cek' = $state('awal');
</script>

<main>
  {#if layar === 'awal'}
    <h1>ARRthistic</h1>
    <p class="redup">Editor video sederhana. Versi awal: alat cek kemampuan laptop.</p>
    <button class="utama" onclick={() => (layar = 'cek')}>Cek kemampuan</button>
  {:else}
    <button onclick={() => (layar = 'awal')}>← Kembali</button>
    <CekKemampuan />
  {/if}
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: 32px 24px; }
  h1 { margin: 0 0 8px; font-size: 28px; }
  .redup { color: var(--redup); margin: 0 0 24px; }
</style>
