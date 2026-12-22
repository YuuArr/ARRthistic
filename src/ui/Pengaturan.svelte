<script lang="ts">
  // Panel kanan: isi berubah sesuai yang dipilih (klip, balok efek, teks, transisi).
  import type { Campur, Crop, Paskan, TingkatBersih } from '../inti/model';
  import { keDetik, keFrame } from '../inti/waktu';
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import KontrolParam from './KontrolParam.svelte';
  import { FONT_BAWAAN_TEKS } from '../media/font-pengguna';
  import { LABEL_CAMPUR, LABEL_PASKAN, T } from './teks-ui';
  import { diHp, TEKS_LAPTOP } from '../platform';
  import type { ArahRata } from '../render/teks';

  let { editor }: { editor: Editor } = $props();

  const p = $derived(editor.proyek);
  const pil = $derived(editor.pilihan);
  const klip = $derived(pil?.jenis === 'klip' ? p.klip.find((k) => k.id === pil.ids[0]) : undefined);
  const bahan = $derived(klip ? p.bahan.find((b) => b.id === klip.bahanId) : undefined);
  const balok = $derived(
    pil?.jenis === 'efek' ? p.efek.find((x) => x.id === pil.ids[0])
    : pil?.jenis === 'teks' ? p.teks.find((x) => x.id === pil.ids[0])
    : pil?.jenis === 'transisi' ? p.transisi.find((x) => x.id === pil.ids[0])
    : undefined,
  );
  const def = $derived(balok ? editor.pustaka.dapat(balok.efekId) : undefined);
  const teksBalok = $derived(pil?.jenis === 'teks' ? p.teks.find((x) => x.id === pil.ids[0]) : undefined);
  const aktif = $derived(balok && 'aktif' in balok ? balok.aktif : true);
  const daftarFont = $derived([...FONT_BAWAAN_TEKS, ...(p.font ?? []).map((f) => f.keluarga)]);
  const tebal = $derived(teksBalok?.tebal ?? (def?.teks?.berat ?? 400) >= 600);
  const miring = $derived(teksBalok?.miring ?? false);

  let namaResep = $state<string | null>(null);
  async function simpanResep() {
    if (namaResep !== null && (await editor.simpanResep(namaResep))) namaResep = null;
  }

  const nomor = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
  const PASKAN = Object.keys(LABEL_PASKAN) as Paskan[];
  const CAMPUR = Object.keys(LABEL_CAMPUR) as Campur[];
  const SISI_CROP: [keyof Crop, string][] = [['kiri', 'Kiri'], ['kanan', 'Kanan'], ['atas', 'Atas'], ['bawah', 'Bawah']];
  const CROP_NOL: Crop = { kiri: 0, kanan: 0, atas: 0, bawah: 0 };
  const BINGKAI_NOL = { skala: 1, x: 0, y: 0 };

  const RATA: [ArahRata, string, string][] = [
    ['kiri', '⇤', 'Rata kiri'], ['tengah-mendatar', '↔', 'Tengah mendatar'], ['kanan', '⇥', 'Rata kanan'],
    ['atas', '⤒', 'Rata atas'], ['tengah-tegak', '↕', 'Tengah tegak'], ['bawah', '⤓', 'Rata bawah'],
  ];
  function aturXY(sumbu: 'x' | 'y', persen: number) {
    if (!teksBalok || !Number.isFinite(persen)) return;
    const g = teksBalok.geser ?? { x: 0, y: 0 };
    editor.aturGeserTeks(teksBalok.id, { ...g, [sumbu]: Math.max(-100, Math.min(100, persen)) / 100 });
  }
</script>

<aside class="pengaturan" data-uji="pengaturan">
  <h2>Pengaturan</h2>
  {#if !pil}
    <p class="redup">{T.pilihSesuatu}</p>
    <span class="sub">Proyek</span>
    <label class="centang">
      <input type="checkbox" checked={p.duck !== undefined} data-uji="duck"
        onchange={(e) => editor.aturDuck((e.currentTarget as HTMLInputElement).checked ? 0.25 : undefined)} />
      Musik turun saat ada narasi
    </label>
    {#if p.duck !== undefined}
      <label class="kolom">
        <span>Volume musik saat narasi (%)</span>
        <input type="range" min="5" max="90" step="5" value={Math.round(p.duck * 100)} data-uji="duck-level"
          onchange={(e) => editor.aturDuck(nomor(e) / 100)} />
        <span class="angka">{Math.round(p.duck * 100)} %</span>
      </label>
    {/if}
  {:else if klip}
    <p class="nama">{bahan ? namaBerkas(bahan.path) : 'Klip'}{pil.ids.length > 1 ? ` (+${pil.ids.length - 1} lainnya)` : ''}</p>
    {#if bahan?.jenis !== 'foto'}
      <label class="kolom">
        <span>Kecepatan (×)</span>
        <input type="number" min="0.25" max="4" step="0.25" value={klip.kecepatan}
          onchange={(e) => { const v = nomor(e); if (v >= 0.25 && v <= 4) editor.aturKlipTerpilih({ kecepatan: v }); }} />
      </label>
    {/if}
    {#if bahan?.jenis !== 'foto'}
      <label class="kolom">
        <span>Volume (%)</span>
        <input type="range" min="0" max="200" step="5" value={Math.round(klip.volume * 100)}
          onchange={(e) => editor.aturKlipTerpilih({ volume: nomor(e) / 100 })} />
        <span class="angka">{Math.round(klip.volume * 100)} %</span>
      </label>
      <label class="centang">
        <input type="checkbox" checked={klip.bisu} onchange={(e) => editor.aturKlipTerpilih({ bisu: (e.currentTarget as HTMLInputElement).checked })} />
        Bisu
      </label>
      {#if bahan?.info.adaAudio}
        {@const kunciBersih = klip.bersih ? `${bahan.id}|${klip.bersih}` : ''}
        <label class="kolom">
          <span>Bersihkan suara (kurangi desis/bising)</span>
          <select value={klip.bersih ?? 'mati'} data-uji="bersih"
            onchange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; editor.aturKlipTerpilih({ bersih: v === 'mati' ? undefined : (v as TingkatBersih) }); }}>
            <option value="mati">Mati</option>
            <option value="ringan">Ringan</option>
            <option value="kuat">Kuat</option>
          </select>
          {#if kunciBersih && diHp() && !bahan.pathBersih?.[klip.bersih!]}
            <span class="catatan" data-uji="status-bersih">Dibersihkan di laptop. Di HP pratinjau memakai suara asli.</span>
          {:else if kunciBersih && editor.bersihGagal.has(kunciBersih)}
            <span class="catatan galat" data-uji="status-bersih">Gagal dibersihkan; ekspor tetap memakai filternya.</span>
          {:else if kunciBersih && !bahan.pathBersih?.[klip.bersih!]}
            <span class="catatan" data-uji="status-bersih">Sedang membersihkan… sementara pratinjau memakai suara asli.</span>
          {:else if kunciBersih}
            <span class="catatan" data-uji="status-bersih">✓ Siap. Pratinjau sudah memakai suara bersih.</span>
          {/if}
        </label>
      {/if}
    {/if}
    <label class="kolom">
      <span>Muncul perlahan (detik)</span>
      <input type="number" min="0" max="5" step="0.1" value={keDetik(klip.fadeMasuk, p.fps)}
        onchange={(e) => editor.aturKlipTerpilih({ fadeMasuk: Math.max(0, keFrame(nomor(e), p.fps)) })} />
    </label>
    <label class="kolom">
      <span>Hilang perlahan (detik)</span>
      <input type="number" min="0" max="5" step="0.1" value={keDetik(klip.fadeKeluar, p.fps)}
        onchange={(e) => editor.aturKlipTerpilih({ fadeKeluar: Math.max(0, keFrame(nomor(e), p.fps)) })} />
    </label>
    {#if bahan?.jenis !== 'audio'}
      <span class="sub">Ukuran di layar</span>
      <div class="tombol">
        {#each PASKAN as x (x)}
          <button class:aktif={klip.paskan === x} onclick={() => editor.aturKlipTerpilih({ paskan: x })}>{LABEL_PASKAN[x]}</button>
        {/each}
      </div>
      <span class="sub">Cara bercampur</span>
      <div class="tombol">
        {#each CAMPUR as x (x)}
          <button class:aktif={klip.campur === x} onclick={() => editor.aturKlipTerpilih({ campur: x })}>{LABEL_CAMPUR[x]}</button>
        {/each}
      </div>
      <span class="sub">Crop (potong tepi gambar, %)</span>
      <div class="crop">
        {#each SISI_CROP as [sisi, label] (sisi)}
          <label class="kolom">
            <span>{label}</span>
            <input type="number" min="0" max="45" step="1" data-uji="crop-{sisi}" value={Math.round((klip.crop?.[sisi] ?? 0) * 100)}
              onchange={(e) => editor.aturKlipTerpilih({ crop: { ...CROP_NOL, ...klip.crop, [sisi]: nomor(e) / 100 } })} />
          </label>
        {/each}
      </div>
      {#if klip.crop}
        <button class="kecil" onclick={() => editor.aturKlipTerpilih({ crop: undefined })}>Reset crop</button>
      {/if}
      <span class="sub">Ukuran &amp; posisi</span>
      <span class="catatan">Seret gambar di pratinjau untuk menggeser; Ctrl+roda (atau cubit touchpad) untuk zoom.</span>
      <div class="crop">
        <label class="kolom">
          <span>Zoom (%)</span>
          <input type="number" min="10" max="400" step="5" data-uji="bingkai-skala" value={Math.round((klip.bingkai?.skala ?? 1) * 100)}
            onchange={(e) => editor.aturKlipTerpilih({ bingkai: { ...BINGKAI_NOL, ...klip.bingkai, skala: nomor(e) / 100 } })} />
        </label>
        <span></span>
        <label class="kolom">
          <span>Geser X (%)</span>
          <input type="number" min="-200" max="200" step="1" data-uji="bingkai-x" value={Math.round((klip.bingkai?.x ?? 0) * 1000) / 10}
            onchange={(e) => editor.aturKlipTerpilih({ bingkai: { ...BINGKAI_NOL, ...klip.bingkai, x: nomor(e) / 100 } })} />
        </label>
        <label class="kolom">
          <span>Geser Y (%)</span>
          <input type="number" min="-200" max="200" step="1" data-uji="bingkai-y" value={Math.round((klip.bingkai?.y ?? 0) * 1000) / 10}
            onchange={(e) => editor.aturKlipTerpilih({ bingkai: { ...BINGKAI_NOL, ...klip.bingkai, y: nomor(e) / 100 } })} />
        </label>
      </div>
      {#if klip.bingkai}
        <button class="kecil" data-uji="bingkai-reset" onclick={() => editor.aturKlipTerpilih({ bingkai: undefined })}>Reset ukuran &amp; posisi</button>
      {/if}
      <label class="kolom">
        <span>Opasitas (%)</span>
        <input type="range" min="0" max="100" step="5" value={Math.round(klip.opasitas * 100)}
          onchange={(e) => editor.aturKlipTerpilih({ opasitas: nomor(e) / 100 })} />
      </label>
    {/if}
    <div class="aksi">
      {#if bahan?.jenis === 'video' && pil.ids.length === 1}
        <button onclick={() => editor.bekukanFrameDiSini()} disabled={diHp()} title={diHp() ? TEKS_LAPTOP : 'Sisipkan gambar diam 3 detik dari frame di playhead'}>❄ Bekukan frame di sini{diHp() ? ` (${TEKS_LAPTOP.toLowerCase()})` : ''}</button>
      {/if}
      {#if pil.ids.length === 1}
        <button onclick={() => editor.gantiDenganFile()} title="Ganti file klip ini; posisi dan panjangnya tetap (G)">🔁 Ganti file… (G)</button>
      {/if}
      <button onclick={() => editor.hapusPilihan()}>{T.hapus}</button>
    </div>
    <div class="aksi" data-uji="salin-efek-klip">
      {#if pil.ids.length === 1}
        <button onclick={() => editor.salinEfek()} title="Salin pengaturan klip ini dan efek di atasnya (Ctrl+Shift+C)">📋 Salin efek</button>
      {/if}
      <button onclick={() => editor.tempelEfek()} disabled={!editor.papanEfek}
        title={editor.papanEfek ? `Tempel efek dari ${editor.papanEfek.nama} ke klip terpilih (Ctrl+Shift+V)` : 'Salin efek dari klip lain dulu'}>📌 Tempel efek</button>
    </div>
  {:else if balok}
    <p class="nama">{def?.nama ?? `Efek tidak dikenal (${balok.efekId})`}</p>
    {#if teksBalok}
      <label class="kolom">
        <span>Teks</span>
        <textarea rows="3" value={teksBalok.isi} onchange={(e) => editor.aturBalokTerpilih({ isi: (e.currentTarget as HTMLTextAreaElement).value })}></textarea>
      </label>
      <label class="kolom">
        <span>Teks kecil (boleh kosong)</span>
        <input type="text" value={teksBalok.isiKecil} onchange={(e) => editor.aturBalokTerpilih({ isiKecil: (e.currentTarget as HTMLInputElement).value })} />
      </label>
      <label class="kolom">
        <span>Font</span>
        <select data-uji="pilih-font" value={teksBalok.font ?? ''} style:font-family={`"${teksBalok.font ?? def?.teks?.font ?? 'Inter'}"`}
          onchange={(e) => editor.aturBalokTerpilih({ font: (e.currentTarget as HTMLSelectElement).value || undefined })}>
          <option value="">Ikuti gaya ({def?.teks?.font ?? 'Inter'})</option>
          {#each daftarFont as f (f)}
            <option value={f} style:font-family={`"${f}"`}>{f}</option>
          {/each}
        </select>
      </label>
      <div class="tombol">
        <button class:aktif={tebal} aria-pressed={tebal} title="Huruf tebal" onclick={() => editor.aturBalokTerpilih({ tebal: !tebal })}><b>B</b> Tebal</button>
        <button class:aktif={miring} aria-pressed={miring} title="Huruf miring" onclick={() => editor.aturBalokTerpilih({ miring: !miring })}><i>I</i> Miring</button>
        <button title="Pakai file font sendiri (.ttf, .otf, .woff, .woff2)" onclick={() => editor.pilihFont()}>+ Masukkan font</button>
      </div>
      <div class="kolom" data-uji="posisi-teks">
        <span>Posisi (atau seret teksnya di pratinjau)</span>
        <div class="rata">
          {#each RATA as [arah, ikon, judul] (arah)}
            <button title={judul} aria-label={judul} onclick={() => editor.rataTeks(arah)}>{ikon}</button>
          {/each}
        </div>
        <div class="xy">
          <label>X <input type="number" step="1" min="-100" max="100" aria-label="Geser mendatar (%)" value={Math.round((teksBalok.geser?.x ?? 0) * 1000) / 10}
            onchange={(e) => aturXY('x', (e.currentTarget as HTMLInputElement).valueAsNumber)} /> %</label>
          <label>Y <input type="number" step="1" min="-100" max="100" aria-label="Geser tegak (%)" value={Math.round((teksBalok.geser?.y ?? 0) * 1000) / 10}
            onchange={(e) => aturXY('y', (e.currentTarget as HTMLInputElement).valueAsNumber)} /> %</label>
          <button disabled={!teksBalok.geser} title="Kembali ke letak bawaan gaya" onclick={() => editor.aturGeserTeks(teksBalok!.id, { x: 0, y: 0 })}>Reset</button>
        </div>
      </div>
      {#if def?.teks?.animasi === 'ketik'}
        <button class="lebar" title="Bunyi ketukan mesin ketik untuk setiap huruf yang muncul, dipasang di baris Suara" onclick={() => editor.pasangBunyiKetik(teksBalok!.id)}>⌨ + Bunyi mesin ketik</button>
      {/if}
    {/if}
    {#if pil.jenis === 'transisi'}
      <label class="kolom">
        <span>Lama (detik)</span>
        <input type="number" min="0.1" max="3" step="0.1" value={keDetik(balok.durasi, p.fps)}
          onchange={(e) => editor.aturBalokTerpilih({ durasi: Math.max(1, keFrame(nomor(e), p.fps)) })} />
      </label>
    {/if}
    {#each def?.parameter ?? [] as d (d.id)}
      <KontrolParam def={d} nilai={balok.nilai[d.id]} onUbah={(v) => editor.aturBalokTerpilih({ nilai: { [d.id]: v } })} />
    {/each}
    <div class="aksi">
      {#if pil.jenis !== 'transisi'}
        <button onclick={() => editor.aturBalokTerpilih({ aktif: !aktif })}>{aktif ? 'Matikan' : 'Nyalakan'}</button>
      {/if}
      <button onclick={() => editor.hapusPilihan()}>{T.hapus}</button>
    </div>
    {#if pil.jenis === 'efek'}
      <div class="resep">
        {#if namaResep === null}
          <button onclick={() => (namaResep = pil.ids.length > 1 ? 'Gaya saya' : (def?.nama ?? 'Efek saya'))}>💾 Simpan sebagai efek saya</button>
        {:else}
          <label class="kolom">
            <span>Nama efek saya{pil.ids.length > 1 ? ` (gabungan ${pil.ids.length} efek)` : ''}</span>
            <input type="text" maxlength="40" bind:value={namaResep} aria-label="Nama efek saya" />
          </label>
          <div class="aksi">
            <button class="utama" onclick={simpanResep}>Simpan</button>
            <button onclick={() => (namaResep = null)}>Kembali</button>
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</aside>

<style>
  .rata { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
  .rata button { padding: 3px 0; font-size: 14px; }
  .xy { display: flex; align-items: center; gap: 8px; color: var(--teks, inherit); }
  .xy input { width: 56px; }
  .lebar { width: 100%; margin-bottom: 10px; }
  .catatan { font-size: 12px; color: var(--redup); }
  .catatan.galat { color: var(--galat); }
  .pengaturan { padding: 10px 12px; overflow-y: auto; border-left: 1px solid var(--garis); background: var(--panel); }
  h2 { font-size: 13px; margin: 0 0 10px; color: var(--redup); text-transform: uppercase; letter-spacing: 0.05em; }
  .nama { font-weight: 600; margin: 0 0 10px; word-break: break-all; }
  .kolom { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; font-size: 12px; color: var(--redup); }
  .kolom input[type='number'], .kolom input[type='text'], textarea { width: 100%; box-sizing: border-box; }
  .centang { display: flex; gap: 6px; align-items: center; margin-bottom: 10px; }
  .sub { display: block; font-size: 12px; color: var(--redup); margin: 6px 0 4px; }
  .tombol { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
  .aksi { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .angka { color: var(--teks); }
  .crop { display: grid; grid-template-columns: 1fr 1fr; column-gap: 8px; }
  .kecil { margin-bottom: 10px; }
  .resep { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--garis); }
  .redup { color: var(--redup); }
</style>
