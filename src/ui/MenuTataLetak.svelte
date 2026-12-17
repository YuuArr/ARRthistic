<script lang="ts">
  // Menu "Tata letak": pindah posisi panel, tampil/sembunyikan, dan kembali ke susunan bawaan.
  import { BISA_DISEMBUNYIKAN, NAMA_PANEL, NAMA_SLOT, PANEL, SLOT, slotDari, terlihat, type Panel, type Slot, type TataLetak } from './tata-letak';

  interface Props {
    tata: TataLetak;
    onPindah: (panel: Panel, ke: Slot) => void;
    onSembunyi: (panel: Panel, ya: boolean) => void;
    onReset: () => void;
  }
  let { tata, onPindah, onSembunyi, onReset }: Props = $props();

  let buka = $state(false);
  let akar: HTMLDivElement;

  function luar(e: PointerEvent) {
    if (buka && akar && !akar.contains(e.target as Node)) buka = false;
  }
</script>

<svelte:window onpointerdown={luar} />

<div class="menu-tata" bind:this={akar}>
  <button onclick={() => (buka = !buka)} aria-expanded={buka} aria-haspopup="dialog" title="Atur posisi dan ukuran panel">▦ Tata letak ▾</button>
  {#if buka}
    <div class="isi" role="dialog" aria-label="Tata letak">
      <p class="petunjuk">Seret bilah judul panel ke panel lain untuk bertukar tempat. Seret garis di antara panel untuk mengubah ukuran.</p>
      <table>
        <tbody>
          {#each PANEL as panel (panel)}
            <tr>
              <th scope="row">{NAMA_PANEL[panel]}</th>
              <td>
                <select aria-label="Posisi {NAMA_PANEL[panel]}" data-uji="posisi-{panel}" value={slotDari(tata, panel)}
                  onchange={(e) => onPindah(panel, (e.currentTarget as HTMLSelectElement).value as Slot)}>
                  {#each SLOT as s (s)}<option value={s}>{NAMA_SLOT[s]}</option>{/each}
                </select>
              </td>
              <td>
                {#if BISA_DISEMBUNYIKAN.includes(panel)}
                  <label><input type="checkbox" checked={terlihat(tata, panel)} data-uji="tampil-{panel}"
                    onchange={(e) => onSembunyi(panel, !(e.currentTarget as HTMLInputElement).checked)} /> Tampil</label>
                {:else}
                  <span class="redup">selalu tampil</span>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <button onclick={() => { onReset(); buka = false; }}>Reset tata letak</button>
    </div>
  {/if}
</div>

<style>
  .menu-tata { position: relative; }
  .isi { position: absolute; z-index: 30; top: calc(100% + 6px); right: 0; width: 320px; padding: 12px; border: 1px solid var(--garis); border-radius: 10px; background: var(--panel); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); }
  .petunjuk { margin: 0 0 10px; font-size: 12px; color: var(--redup); }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 13px; }
  th { text-align: left; font-weight: 600; padding: 4px 0; }
  td { padding: 4px 0 4px 8px; }
  label { display: inline-flex; gap: 4px; align-items: center; }
  .redup { color: var(--redup); font-size: 12px; }
</style>
