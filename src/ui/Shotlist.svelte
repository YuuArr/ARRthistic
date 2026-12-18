<script lang="ts">
  // Dialog shotlist: tempel tabel (Word/Excel/Google Docs) atau buka CSV, lihat hasil pencocokan, lalu pasang semua.
  import { SvelteSet } from 'svelte/reactivity';
  import type { Backend } from '../backend';
  import { bacaShotlist, bacaTabel, perintahShotlist, rencanakanShotlist, ringkasDilewati, type BarisShot } from '../shotlist/shotlist';
  import { bacaXlsx } from '../shotlist/xlsx';
  import { bahanFoto, perintahPengganti, rentangPengganti, video1Kosong } from '../shotlist/pengganti';
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import { FILTER_SHOTLIST } from './teks-ui';

  let { editor, backend, onTutup }: { editor: Editor; backend: Backend; onTutup: () => void } = $props();

  const CONTOH = [
    'Waktu\tEfek\tTransisi\tTeks',
    '00:00-00:04\tzoom pelan, warna hangat\t\tBab 1: Pulang',
    '00:04-00:09\tglitch + vignette\tlarut\t',
    '00:09-00:12\thitam putih, film grain\tkilat putih\t',
  ].join('\n');

  let isi = $state('');
  let csv = $state(false);
  // Isi .xlsx dibaca sebagai tabel; kotak teks hanya menampilkan ringkasannya.
  let dariXlsx = $state.raw<{ nama: string; lembar: string; baris: BarisShot[] } | null>(null);
  const dimatikan = new SvelteSet<number>();

  const baris = $derived(dariXlsx ? dariXlsx.baris : isi.trim() ? bacaShotlist(isi, { csv }) : []);
  const rencana = $derived(baris.length ? rencanakanShotlist(baris, editor.pustaka.semua(), editor.proyek) : []);
  const dipakai = $derived(new Set(rencana.filter((r) => r.siap && !dimatikan.has(r.nomor)).map((r) => r.nomor)));
  let hanyaTransisi = $state(false);
  // Video 1 kosong: isi dengan gambar uji per shot supaya efek dan transisi bisa dicek sebelum footage ada.
  const bisaPengganti = $derived(video1Kosong(editor.proyek.klip));
  let pengganti = $state(true);
  const pakaiPengganti = $derived(bisaPengganti && pengganti && !hanyaTransisi);
  // Coba pasang di salinan proyek: jumlah dan transisi yang akan dilewati persis seperti hasil sebenarnya.
  const coba = $derived.by(() => {
    if (!rencana.length) return { jumlah: 0, dilewati: '', pengganti: 0 };
    const { perintah, dilewati } = perintahShotlist(rencana, dipakai, { hanyaTransisi });
    const p = editor.proyek;
    let q = p;
    let nPengganti = 0;
    if (pakaiPengganti) {
      const rentang = rentangPengganti(rencana, dipakai);
      nPengganti = rentang.length;
      q = perintahPengganti(rentang, rentang.map((r) => bahanFoto(`coba-${r.nomor}`, `coba-${r.nomor}.png`, p.lebar, p.tinggi)), () => `coba-${Math.random()}`).jalankan(q);
    }
    q = perintah.jalankan(q);
    return { jumlah: q.efek.length - p.efek.length + q.teks.length - p.teks.length + q.transisi.length - p.transisi.length, dilewati: ringkasDilewati(dilewati), pengganti: nPengganti };
  });
  const tidakKetemu = $derived(rencana.reduce((n, r) => n + r.efek.filter((c) => !c.def && !c.alasan).length + (r.transisi && !r.transisi.def ? 1 : 0), 0));

  function ubahIsi(teks: string, dariCsv = false) {
    isi = teks;
    csv = dariCsv;
    dariXlsx = null;
    dimatikan.clear();
  }

  async function bukaBerkas() {
    const path = (await backend.dialogBuka({ judul: 'Buka shotlist', filter: FILTER_SHOTLIST }))?.[0];
    if (!path) return;
    try {
      if (/\.xlsx$/i.test(path)) {
        const r = await fetch(backend.urlDari(path));
        if (!r.ok) throw new Error(`gagal dibaca (${r.status})`);
        const x = bacaXlsx(new Uint8Array(await r.arrayBuffer()));
        ubahIsi('');
        dariXlsx = { nama: namaBerkas(path), lembar: x.lembar, baris: bacaTabel(x.tabel) };
      } else ubahIsi(await backend.bacaTeks(path), /\.csv$/i.test(path));
    } catch (e) {
      editor.beritahu(`${namaBerkas(path)} tidak bisa dibaca: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }

  function alih(nomor: number) {
    if (!dimatikan.delete(nomor)) dimatikan.add(nomor);
  }

  let sibuk = $state(false);
  async function pasang() {
    sibuk = true;
    try {
      if (await editor.pasangShotlist(rencana, dipakai, { hanyaTransisi, pengganti: pakaiPengganti })) onTutup();
    } finally {
      sibuk = false;
    }
  }
</script>

<div class="lapis" role="presentation" onclick={(e) => e.target === e.currentTarget && onTutup()}>
  <div class="dialog shotlist" role="dialog" aria-label="Shotlist">
    <h2>📋 Shotlist → efek otomatis</h2>
    <p class="redup">
      Buka file Excel (.xlsx), atau salin tabel dari Word, Excel, Google Docs lalu tempel di sini. Kolom yang dibaca: <b>Waktu</b> (atau <b>Shot</b>/<b>Durasi</b>),
      <b>Efek</b>, <b>Transisi</b>, <b>Teks</b>, dan <b>Visual</b> (untuk “TEKS: …” dan “KARTU BAB: …”). Istilah Premiere umum dikenali (Lumetri preset, Noise, Transform Scale, Ken Burns, Dip to Black, Cross Dissolve).
      Footage dan suara tetap Anda masukkan sendiri; selama footage belum ada, Video 1 bisa diisi gambar pengganti.
    </p>
    <div class="baris-tombol">
      <button onclick={bukaBerkas}>Buka file (.xlsx/.csv/.txt)…</button>
      <button onclick={() => ubahIsi(CONTOH)}>Pakai contoh</button>
      {#if isi || dariXlsx}<button onclick={() => ubahIsi('')}>Kosongkan</button>{/if}
    </div>
    {#if dariXlsx}
      <p class="berkas" data-uji="info-xlsx">📄 {dariXlsx.nama} · lembar “{dariXlsx.lembar}” · {dariXlsx.baris.length} baris</p>
    {:else}
    <textarea data-uji="isi-shotlist" rows="6" placeholder={CONTOH} value={isi} oninput={(e) => ubahIsi((e.currentTarget as HTMLTextAreaElement).value, csv)}></textarea>
    {/if}

    {#if rencana.length}
      <div class="tabel">
        <table data-uji="hasil-shotlist">
          <thead><tr><th></th><th>Waktu</th><th>Efek</th><th>Transisi</th><th>Teks</th></tr></thead>
          <tbody>
            {#each rencana as r (r.nomor)}
              <tr class:mati={!dipakai.has(r.nomor)}>
                <td><input type="checkbox" checked={dipakai.has(r.nomor)} disabled={!r.siap} onchange={() => alih(r.nomor)} aria-label={`Pakai baris ${r.label}`} /></td>
                <td class="waktu">{r.label}</td>
                <td>
                  {#each r.efek as c, i (i)}
                    {#if c.alasan}
                      <span class="cip lewat" title={c.alasan}>{c.frasa}</span>
                    {:else}
                      <span class="cip" class:mirip={c.def && !c.yakin} class:tidak={!c.def}
                        title={!c.def ? `"${c.frasa}" tidak ditemukan` : c.yakin ? `"${c.frasa}"` : `"${c.frasa}" hanya mirip, cek lagi`}>
                        {c.def?.nama ?? `✕ ${c.frasa}`}
                      </span>
                    {/if}
                  {/each}
                </td>
                <td>
                  {#if r.transisi}
                    <span class="cip" class:mirip={r.transisi.def && !r.transisi.yakin} class:tidak={!r.transisi.def}>{r.transisi.def?.nama ?? `✕ ${r.transisi.frasa}`}</span>
                  {/if}
                </td>
                <td>{#if r.teks}<span class="cip teks" title={`Gaya: ${r.teks.def.nama}${r.teks.font ? `, font ${r.teks.font}` : ''}`}>{r.teks.isiKecil ? `${r.teks.isiKecil} · ` : ''}“{r.teks.isi}”</span>{/if}</td>
              </tr>
              {#each r.masalah as m (m)}
                <tr class="masalah"><td></td><td colspan="4">⚠ {m}</td></tr>
              {/each}
            {/each}
          </tbody>
        </table>
      </div>
      <p class="redup">
        <span class="cip">hijau</span> cocok · <span class="cip mirip">kuning</span> hanya mirip, cek lagi · <span class="cip tidak">merah</span> tidak ditemukan · <span class="cip lewat">abu-abu</span> bukan efek (arahkan kursor untuk alasannya), dilewati.
        Efek warna/tekstur yang sama di shot bersambung digabung jadi satu balok.
        {#if coba.dilewati}<span class="peringatan" data-uji="peringatan-shotlist">ℹ {coba.dilewati}</span>{/if}
        {#if tidakKetemu}Ada {tidakKetemu} frasa yang tidak ditemukan: coba kata lain seperti di Ctrl+K.{/if}
      </p>
    {/if}

    <div class="tombol">
      <div class="pilihan">
        {#if bisaPengganti}
          <label class="centang" title="Gambar uji berwarna dengan nomor shot, ID katalog, dan isi kolom Visual. Nanti pilih klipnya lalu tekan G untuk mengganti dengan footage; efek dan transisi tetap.">
            <input type="checkbox" bind:checked={pengganti} disabled={hanyaTransisi} /> Isi Video 1 dengan gambar pengganti{coba.pengganti ? ` (${coba.pengganti} shot)` : ''}
          </label>
        {/if}
        <label class="centang" title="Untuk shotlist yang efek dan teksnya sudah dipasang sebelum footage masuk">
          <input type="checkbox" bind:checked={hanyaTransisi} /> Hanya transisi
        </label>
      </div>
      <button class="utama" disabled={!coba.jumlah || sibuk} onclick={pasang}>{sibuk ? 'Membuat gambar…' : `Pasang ${coba.jumlah} ke timeline`}</button>
      <button onclick={onTutup}>Tutup (Esc)</button>
    </div>
  </div>
</div>

<style>
  .lapis { position: fixed; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.6); }
  .shotlist { width: min(860px, 94vw); max-height: 90vh; display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: 10px; background: var(--panel); border: 1px solid var(--garis); }
  h2 { margin: 0; font-size: 16px; }
  .redup { margin: 0; color: var(--redup); font-size: 12.5px; line-height: 1.5; }
  .baris-tombol, .tombol { display: flex; gap: 8px; flex-wrap: wrap; }
  .tombol { justify-content: flex-end; }
  textarea { width: 100%; box-sizing: border-box; font: 12.5px/1.5 ui-monospace, Consolas, monospace; tab-size: 16; resize: vertical; }
  .tabel { overflow: auto; min-height: 80px; border: 1px solid var(--garis); border-radius: 6px; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th { position: sticky; top: 0; background: var(--panel); text-align: left; font-weight: 600; color: var(--redup); }
  th, td { padding: 5px 8px; border-bottom: 1px solid var(--garis); vertical-align: top; }
  .waktu { white-space: nowrap; font-variant-numeric: tabular-nums; }
  tr.mati { opacity: 0.4; }
  tr.masalah td { color: #f5b84a; font-size: 12px; border-bottom: none; padding-top: 0; }
  .cip { display: inline-block; margin: 1px 4px 1px 0; padding: 1px 7px; border-radius: 10px; background: rgba(70, 190, 120, 0.2); border: 1px solid rgba(70, 190, 120, 0.5); }
  .cip.mirip { background: rgba(245, 184, 74, 0.18); border-color: rgba(245, 184, 74, 0.6); }
  .cip.tidak { background: rgba(230, 80, 80, 0.15); border-color: rgba(230, 80, 80, 0.55); text-decoration: line-through; }
  .cip.lewat { background: transparent; border-color: var(--garis); color: var(--redup); font-size: 12px; }
  .pilihan { display: flex; flex-direction: column; gap: 4px; margin-right: auto; }
  .centang { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .peringatan { display: block; margin-top: 4px; color: #f5b84a; }
  .berkas { margin: 0; padding: 8px 10px; border: 1px solid var(--garis); border-radius: 6px; }
  .cip.teks { background: rgba(120, 140, 255, 0.18); border-color: rgba(120, 140, 255, 0.5); }
</style>
