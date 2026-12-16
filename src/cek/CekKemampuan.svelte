<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { adaTauri, backendTauri } from '../backend';
  import { cekKemampuan, ringkasKemampuan } from './cek';

  let langkah = $state('');
  let laporan = $state('');
  let pesan = $state('');
  let sibuk = $state(false);

  async function mulai() {
    sibuk = true;
    laporan = '';
    pesan = '';
    try {
      if (!adaTauri()) throw new Error('Cek harus dijalankan di aplikasi ARRthistic, bukan di browser.');
      const k = await cekKemampuan(backendTauri, (l) => (langkah = l));
      laporan = ringkasKemampuan(k);
      langkah = 'Selesai.';
    } catch (e) {
      pesan = `Cek gagal: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      sibuk = false;
    }
  }

  async function salin() {
    await navigator.clipboard.writeText(laporan);
    pesan = 'Laporan disalin. Tempel (Ctrl+V) di chat.';
  }

  async function simpan() {
    try {
      const path = await invoke<string>('simpan_laporan', { isi: laporan });
      pesan = `Laporan disimpan di ${path}`;
    } catch (e) {
      pesan = `Gagal menyimpan: ${String(e)}`;
    }
  }
</script>

<section>
  <h2>Cek kemampuan laptop</h2>
  <p class="redup">Memeriksa apakah chip grafis bisa mempercepat pratinjau dan ekspor. Butuh sekitar 15 detik.</p>
  <button class="utama" onclick={mulai} disabled={sibuk}>{sibuk ? 'Sedang mengecek…' : 'Mulai cek'}</button>
  {#if langkah}<p class="langkah">{langkah}</p>{/if}
  {#if laporan}
    <pre>{laporan}</pre>
    <div class="tombol">
      <button onclick={salin}>Salin</button>
      <button onclick={simpan}>Simpan ke berkas</button>
    </div>
  {/if}
  {#if pesan}<p class="pesan">{pesan}</p>{/if}
</section>

<style>
  section { margin-top: 24px; }
  h2 { margin: 0 0 6px; font-size: 20px; }
  .redup { color: var(--redup); margin: 0 0 16px; }
  .langkah { color: var(--redup); }
  pre { background: var(--panel); border: 1px solid var(--garis); border-radius: 6px; padding: 12px; white-space: pre-wrap; }
  .tombol { display: flex; gap: 8px; }
  .pesan { color: var(--ok); }
</style>
