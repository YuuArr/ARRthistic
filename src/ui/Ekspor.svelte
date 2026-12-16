<script lang="ts">
  // Dialog ekspor: pilih lokasi, mulai, lihat kemajuan, batal.
  import type { Backend } from '../backend';
  import type { Pustaka } from '../efek/pustaka';
  import type { Proyek } from '../inti/model';
  import { timecode } from '../inti/waktu';
  import { akhirProyek } from '../inti/timeline';
  import { eksporProyek, type AlatEkspor } from '../ekspor/ekspor';

  interface Props {
    proyek: Proyek;
    pustaka: Pustaka;
    backend: Backend;
    buatAlat: () => AlatEkspor;
    onTutup: () => void;
  }
  let { proyek, pustaka, backend, buatAlat, onTutup }: Props = $props();

  const BITRATE_1080P = 12_000_000;
  let path = $state('');
  let berjalan = $state(false);
  let persen = $state(0);
  let sisa = $state(0);
  let pesan = $state('');
  let berhasil = $state(false);
  let samakanVolume = $state(true);
  let pengendali: AbortController | null = null;

  const durasi = $derived(timecode(akhirProyek(proyek), proyek.fps));
  const bitrate = $derived(Math.round((BITRATE_1080P * (proyek.lebar * proyek.tinggi)) / (1920 * 1080)));

  async function pilih() {
    const hasil = await backend.dialogSimpan({
      judul: 'Simpan video sebagai',
      namaBawaan: `${proyek.nama || 'video'}.mp4`,
      filter: [{ nama: 'Video MP4', ekstensi: ['mp4'] }],
    });
    if (hasil) path = hasil.toLowerCase().endsWith('.mp4') ? hasil : `${hasil}.mp4`;
  }

  async function mulai() {
    if (!path) await pilih();
    if (!path) return;
    berjalan = true;
    berhasil = false;
    pesan = '';
    persen = 0;
    pengendali = new AbortController();
    const h = await eksporProyek(proyek, pustaka, { path, bitrate, samakanVolume }, buatAlat(), (p, s) => {
      persen = p;
      sisa = s;
    }, pengendali.signal);
    berjalan = false;
    berhasil = h.ok;
    pesan = h.ok ? `Selesai! Video tersimpan di ${h.path}` : h.pesan;
  }

  const formatSisa = (d: number) => (d < 60 ? `${Math.ceil(d)} detik` : `${Math.ceil(d / 60)} menit`);
</script>

<div class="latar" role="presentation">
  <div class="dialog" role="dialog" aria-label="Ekspor video">
    <h2>Ekspor video</h2>
    <p class="info">{proyek.lebar}×{proyek.tinggi} · {proyek.fps} fps · durasi {durasi} · MP4 (H.264 + AAC)</p>
    <div class="baris">
      <input readonly value={path} placeholder="Belum dipilih" aria-label="Lokasi berkas" />
      <button onclick={pilih} disabled={berjalan}>Pilih lokasi…</button>
    </div>
    <label class="centang">
      <input type="checkbox" bind:checked={samakanVolume} disabled={berjalan} data-uji="samakan-volume" />
      Samakan kerasnya suara (standar YouTube/TikTok, −14 LUFS)
    </label>
    {#if berjalan}
      <progress max="100" value={persen}></progress>
      <p>{Math.floor(persen)}% · perkiraan sisa {formatSisa(sisa)}</p>
    {/if}
    {#if pesan}<p class:berhasil class:gagal={!berhasil} data-uji="pesan-ekspor">{pesan}</p>{/if}
    <div class="tombol">
      {#if berjalan}
        <button onclick={() => pengendali?.abort()}>Batal</button>
      {:else}
        <button onclick={onTutup}>Tutup</button>
        <button class="utama" onclick={mulai}>Mulai ekspor</button>
      {/if}
    </div>
  </div>
</div>

<style>
  .latar {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: grid;
    place-items: center;
    z-index: 20;
  }
  .dialog {
    background: var(--panel, #1e1f24);
    padding: 20px 24px;
    border-radius: 8px;
    width: min(520px, 90vw);
  }
  h2 {
    margin: 0 0 6px;
  }
  .info {
    opacity: 0.8;
    margin: 0 0 14px;
  }
  .centang {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-top: 12px;
    font-size: 13px;
  }
  .baris {
    display: flex;
    gap: 8px;
  }
  .baris input {
    flex: 1;
  }
  progress {
    width: 100%;
    margin-top: 14px;
  }
  .tombol {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }
  .berhasil {
    color: #9fe3a0;
  }
  .gagal {
    color: #ffb4a8;
  }
</style>
