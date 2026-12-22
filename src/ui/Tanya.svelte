<script lang="ts">
  // Dialog pertanyaan sederhana dengan beberapa tombol (dipakai untuk kunci dan bentrok proyek).
  interface Props {
    judul: string;
    teks: string;
    pilihan: string[];
    /** Daftar tambahan di bawah teks (mis. versi proyek). */
    rincian?: string[];
    onPilih: (i: number) => void;
  }
  let { judul, teks, pilihan, rincian = [], onPilih }: Props = $props();
</script>

<div class="lapis">
  <div class="dialog" role="dialog" aria-label={judul}>
    <h2>{judul}</h2>
    <p>{teks}</p>
    {#if rincian.length}<ul>{#each rincian as r (r)}<li>{r}</li>{/each}</ul>{/if}
    <div class="tombol">
      {#each pilihan as p, i (p)}
        <button class:utama={i === 0} onclick={() => onPilih(i)}>{p}</button>
      {/each}
    </div>
  </div>
</div>

<style>
  .lapis { position: fixed; inset: 0; z-index: 45; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.6); }
  .dialog { padding: 20px; border-radius: 10px; background: var(--panel); border: 1px solid var(--garis); max-width: min(460px, 92vw); }
  h2 { margin: 0 0 8px; font-size: 17px; }
  ul { margin: 0 0 8px; padding-left: 18px; font-size: 13px; }
  .tombol { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
</style>
