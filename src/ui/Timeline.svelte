<script lang="ts">
  import { jarak, TekanLama, zoomCubit } from './sentuh';
  import { label, tampilan } from './tampilan.svelte';
  // Timeline: 7 baris tetap + baris tambahan (atas→bawah), penggaris, playhead, balok berwarna per jenis.
  // Tarik balok = geser (satu langkah urung saat dilepas), tarik tepi = pangkas, Ctrl+gulir = zoom.
  // Balok efek/teks yang bertumpuk waktunya ditaruh di lajur kecil bersusun agar semuanya terlihat.
  import { tick } from 'svelte';
  import { BATAS_BARIS_TAMBAHAN, barisTambahan, jenisBaris, labelBaris, susunLajur, urutanBaris } from '../inti/baris';
  import type { BalokEfek, BalokTeks, Baris } from '../inti/model';
  import { adalahPengganti, aturBaris, aturMagnet, gabung, geser, hapusBaris, pindahBaris, tambahBaris, trim } from '../inti/perintah';
  import { akhirItem, akhirProyek } from '../inti/timeline';
  import { timecode } from '../inti/waktu';
  import { bolehDiBaris, type JenisPilihan } from './aturan';
  import type { Editor } from './editor.svelte';
  import { namaBerkas } from './editor.svelte';
  import { T } from './teks-ui';
  import { AMBANG_TEMPEL_PX, frameDariX, jepitZoom, langkahPenggaris, tempelkan, xDariFrame } from './timeline-geometri';

  let { editor }: { editor: Editor } = $props();

  // Layar sentuh: kolom nama baris lebih sempit supaya lajur klip lebih lebar.
  const LEBAR_LABEL = $derived(tampilan.ringkas ? 96 : 132);
  const TINGGI_LAJUR = 28;
  let zoom = $state(60); // piksel per detik
  let lebarTampak = $state(800);
  let gulir: HTMLDivElement;

  type Rentang = { mulai: number; durasi: number };
  type Tarik = {
    /** slip: Alt + seret klip = geser isi footage, posisi dan panjang tetap. */
    mode: 'geser' | 'awal' | 'akhir' | 'slip';
    jenis: JenisPilihan;
    id: string;
    ids: string[];
    x0: number;
    /** Frame di bawah kursor saat ditekan: tujuan playhead bila dilepas tanpa digeser. */
    frameKlik: number | null;
    delta: number;
    frame: number;
    baris: Baris | null;
    bergerak: boolean;
    /** Gambar pengganti di bawah kursor saat klip diseret: dilepas di sana = mengisi shot itu. */
    isi?: string | null;
    masuk0?: number;
    kunci?: string;
  };
  let nomorTarik = 0;
  let tarik = $state<Tarik | null>(null);
  let menuBaris = $state(false);

  const p = $derived(editor.proyek);
  const lebar = $derived(Math.max(lebarTampak - LEBAR_LABEL, xDariFrame(akhirProyek(p), zoom, p.fps) + zoom * 10));
  const langkah = $derived(langkahPenggaris(zoom));
  const tanda = $derived(Array.from({ length: Math.ceil(lebar / (langkah * zoom)) + 1 }, (_, i) => i * langkah));
  const x = (f: number) => xDariFrame(f, zoom, p.fps);
  const terpilih = (id: string) => editor.pilihan?.ids.includes(id) ?? false;
  const bahanDari = (id: string) => p.bahan.find((b) => b.id === id);
  const namaEfek = (id: string) => editor.pustaka.dapat(id)?.nama ?? id;
  const semuaRentang = () => [...p.klip, ...p.efek, ...p.teks];
  const rentangDari = (id: string): Rentang | undefined => semuaRentang().find((r) => r.id === id);

  /** Posisi balok yang ditampilkan (termasuk pratinjau saat ditarik). */
  function tampil(id: string, r: Rentang): Rentang {
    const t = tarik;
    if (!t?.bergerak || !t.ids.includes(id) || t.mode === 'slip') return r;
    if (t.mode === 'geser') return { mulai: Math.max(0, r.mulai + t.delta), durasi: r.durasi };
    if (t.mode === 'awal') {
      const m = Math.min(Math.max(0, t.frame), akhirItem(r) - 1);
      return { mulai: m, durasi: akhirItem(r) - m };
    }
    return { mulai: r.mulai, durasi: Math.max(1, t.frame - r.mulai) };
  }

  const barisTampil = (k: { id: string; baris?: Baris }, asal: Baris) =>
    tarik?.bergerak && tarik.baris && tarik.ids.includes(k.id) ? tarik.baris : (k.baris ?? asal);

  const daftarBaris = $derived(urutanBaris(p));
  // HP: baris bawaan yang masih kosong disembunyikan supaya timeline lega; Video 1 dan baris tambahan selalu tampil.
  const adaIsi = (b: Baris) =>
    p.klip.some((k) => barisTampil(k, k.baris) === b) || p.teks.some((t) => barisTampil(t, 'teks') === b) ||
    p.efek.some((e) => barisTampil(e, 'efek') === b) || p.transisi.some((t) => t.baris === b);
  // HP mendatar sempit: baris bawaan yang kosong disembunyikan. HP tegak: semua baris tampil.
  const barisTerlihat = $derived(tampilan.datar ? daftarBaris.filter((b) => b === 'video1' || barisTambahan(b) || adaIsi(b)) : daftarBaris);
  const jumlahTambahan = (j: 'video' | 'suara' | 'efek') => daftarBaris.filter((b) => jenisBaris(b) === j && barisTambahan(b)).length;

  /** Balok efek/teks per baris, lengkap dengan lajur kecilnya. */
  const balokBaris = $derived.by(() => {
    const peta: Partial<Record<Baris, { bl: BalokEfek | BalokTeks; jenis: 'efek' | 'teks'; lajur: number }[]>> = {};
    for (const baris of daftarBaris) {
      const j = jenisBaris(baris);
      if (j !== 'teks' && j !== 'efek') continue;
      const isi = j === 'teks' ? p.teks.filter((t) => barisTampil(t, 'teks') === baris) : p.efek.filter((e) => barisTampil(e, 'efek') === baris);
      const lajur = susunLajur(isi);
      peta[baris] = isi.map((bl, i) => ({ bl, jenis: j, lajur: lajur[i] }));
    }
    return peta;
  });
  const tinggiBaris = (baris: Baris) => Math.max(1, ...(balokBaris[baris] ?? []).map((x) => x.lajur + 1)) * TINGGI_LAJUR + 6;
  const bisaNaik = (baris: Baris) => daftarBaris.indexOf(baris) - 1 > daftarBaris.indexOf('efek');
  const bisaTurun = (baris: Baris) => daftarBaris.indexOf(baris) + 1 < daftarBaris.indexOf('video1');

  function frameDiLajur(e: PointerEvent | MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return frameDariX(e.clientX - r.left, zoom, p.fps);
  }

  function lepasDiLajur(e: PointerEvent, baris: Baris) {
    const s = editor.seret;
    if (!s) return;
    editor.seret = null;
    // Ctrl + lepas di atas klip = ganti file klip itu (replace).
    const diKlip = (e.target as Element).closest<HTMLElement>('[data-uji=klip]')?.dataset.id;
    const sasaran = e.ctrlKey ? diKlip : undefined;
    // Lepas di atas gambar pengganti shot = langsung mengisi shot itu, panjang mengikuti shot.
    const pengganti = !e.ctrlKey && diKlip && klipPengganti(diKlip) ? diKlip : undefined;
    if (sasaran) editor.gantiKlip(sasaran, s.bahanId);
    else if (pengganti && bahanDari(s.bahanId)?.jenis !== 'audio') editor.isiGambarPengganti(pengganti, { bahanId: s.bahanId });
    else editor.tambahKeTimeline(s.bahanId, frameDiLajur(e), { shift: e.shiftKey, alt: e.altKey }, baris);
  }

  function klipPengganti(id: string) {
    const k = p.klip.find((x) => x.id === id);
    return !!k && adalahPengganti(bahanDari(k.bahanId));
  }

  /** Gambar pengganti di bawah kursor selain klip yang sedang diseret. */
  function penggantiDiTitik(e: PointerEvent, kecuali: string): string | null {
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      const id = (el as HTMLElement).closest?.<HTMLElement>('[data-uji=klip]')?.dataset.id;
      if (id && id !== kecuali && klipPengganti(id)) return id;
    }
    return null;
  }

  function pilihSaja(e: MouseEvent, jenis: JenisPilihan, id: string) {
    const lama = editor.pilihan;
    if (e.shiftKey && lama?.jenis === jenis) {
      const ids = lama.ids.includes(id) ? lama.ids.filter((x) => x !== id) : [...lama.ids, id];
      editor.pilihan = ids.length ? { jenis, ids } : null;
    } else if (!(lama?.jenis === jenis && lama.ids.includes(id))) editor.pilihan = { jenis, ids: [id] };
  }

  function mulaiTarik(e: PointerEvent, jenis: JenisPilihan, id: string, mode: Tarik['mode']) {
    if (e.button !== 0) return;
    e.stopPropagation();
    pilihSaja(e, jenis, id);
    const pil = editor.pilihan;
    if (!pil?.ids.includes(id) || jenis === 'transisi') return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const r = rentangDari(id)!;
    const lajur = (e.currentTarget as Element).closest<HTMLElement>('[data-lajur]');
    const tanpaPengubah = !e.shiftKey && !e.ctrlKey && !e.metaKey;
    if (mode === 'geser' && jenis === 'klip' && e.altKey && pil.ids.length === 1) {
      const k = p.klip.find((x) => x.id === id);
      if (k && bahanDari(k.bahanId)?.jenis !== 'foto') {
        e.preventDefault();
        tarik = {
          mode: 'slip', jenis, id, ids: [id], x0: e.clientX, frameKlik: null, delta: 0, frame: k.mulai, baris: null, bergerak: false,
          masuk0: k.masuk, kunci: `slip-${id}-${++nomorTarik}`,
        };
        return;
      }
    }
    const frameKlik = mode === 'geser' && lajur && tanpaPengubah
      ? frameDariX(e.clientX - lajur.getBoundingClientRect().left, zoom, p.fps) : null;
    tarik = {
      mode, jenis, id, ids: mode === 'geser' ? pil.ids : [id], x0: e.clientX, frameKlik, delta: 0,
      frame: mode === 'akhir' ? akhirItem(r) : r.mulai, baris: null, bergerak: false,
    };
  }

  function kandidatTempel(kecuali: string[]): number[] {
    const k = [0, editor.playhead, ...(p.penanda ?? [])];
    for (const r of semuaRentang()) if (!kecuali.includes(r.id)) k.push(r.mulai, akhirItem(r));
    return k;
  }

  function gerak(e: PointerEvent) {
    const t = tarik;
    if (!t) return;
    const dx = e.clientX - t.x0;
    if (!t.bergerak && Math.abs(dx) < 4) return;
    const r = rentangDari(t.id);
    if (!r) return;
    const df = Math.round((dx / zoom) * p.fps);
    const kand = kandidatTempel(t.ids);
    const tempel = (f: number) => tempelkan(f, kand, AMBANG_TEMPEL_PX, zoom, p.fps);
    let baris = t.baris;
    if (t.mode === 'slip') {
      // Seret ke kanan = isi footage ikut bergeser ke kanan (bagian lebih awal yang tampil).
      const k = p.klip.find((x) => x.id === t.id);
      if (k) editor.geserIsiKlip(t.id, (t.masuk0 ?? 0) - (dx / zoom) * k.kecepatan, t.kunci!);
      tarik = { ...t, bergerak: true };
      return;
    }
    if (t.mode === 'geser') {
      let m = Math.max(0, r.mulai + df);
      const m1 = tempel(m);
      m = m1 !== m ? m1 : tempel(m + r.durasi) - r.durasi;
      if ((t.jenis === 'klip' || t.jenis === 'efek') && t.ids.length === 1) {
        const lajur = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-lajur]')?.dataset.lajur as Baris | undefined;
        if (t.jenis === 'klip') {
          const k = p.klip.find((x) => x.id === t.id);
          const b = k && bahanDari(k.bahanId);
          if (lajur && b && bolehDiBaris(b.jenis, lajur)) baris = lajur === k.baris ? null : lajur;
        } else if (lajur && jenisBaris(lajur) === 'efek') {
          const asal = p.efek.find((x) => x.id === t.id)?.baris ?? 'efek';
          baris = lajur === asal ? null : lajur;
        }
      }
      let isi: string | null = null;
      if (t.jenis === 'klip' && t.ids.length === 1 && !klipPengganti(t.id)) {
        const k = p.klip.find((x) => x.id === t.id);
        if (k && bahanDari(k.bahanId)?.jenis !== 'audio') isi = penggantiDiTitik(e, t.id);
      }
      tarik = { ...t, bergerak: true, delta: Math.max(0, m) - r.mulai, baris, isi };
    } else {
      const asal = t.mode === 'akhir' ? akhirItem(r) : r.mulai;
      tarik = { ...t, bergerak: true, frame: Math.max(0, tempel(asal + df)) };
    }
  }

  function lepas() {
    editor.seret = null;
    const t = tarik;
    tarik = null;
    if (t && !t.bergerak) {
      // Klik biasa pada klip/balok (tanpa digeser): pilih sekaligus pindahkan playhead ke titik itu.
      if (t.frameKlik !== null) void editor.keFrame(t.frameKlik);
      return;
    }
    if (!t || t.mode === 'slip') return;
    if (t.mode === 'geser' && t.isi) {
      editor.isiGambarPengganti(t.isi, { klipId: t.id });
      return;
    }
    if (t.mode === 'geser') {
      if (t.delta === 0 && !t.baris) return;
      // Urutan geser: yang paling depan arah gerak dulu agar tidak saling tabrak.
      const urut = [...t.ids].sort((a, b) => (rentangDari(a)!.mulai - rentangDari(b)!.mulai) * (t.delta > 0 ? -1 : 1));
      editor.lakukan(gabung('Geser', urut.map((id) => geser(id, rentangDari(id)!.mulai + t.delta, t.baris ?? undefined))));
    } else editor.lakukan(trim(t.id, t.mode, t.frame));
  }

  function klikLajur(e: MouseEvent) {
    editor.pilihan = null;
    void editor.keFrame(frameDiLajur(e));
  }

  export async function ubahZoom(faktor: number, layarX = lebarTampak / 2) {
    const detik = (gulir.scrollLeft + layarX - LEBAR_LABEL) / zoom;
    zoom = jepitZoom(zoom * faktor);
    await tick();
    gulir.scrollLeft = Math.max(0, detik * zoom - layarX + LEBAR_LABEL);
  }

  // Ctrl+gulir = zoom di sekitar pointer. Pendengar non-pasif agar zoom halaman bisa dicegah.
  $effect(() => {
    const el = gulir;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      // Sebanding dengan putaran: satu klik roda (±100) ≈ 16 %, gulir touchpad halus.
      void ubahZoom(Math.exp(-e.deltaY * 0.0015), e.clientX - el.getBoundingClientRect().left);
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  });

  // Layar sentuh: dua jari mencubit = zoom; tekan lama klip/balok = menu aksi.
  let menuSentuh = $state<{ x: number; y: number } | null>(null);
  $effect(() => {
    const el = gulir;
    let cubit: { jarak: number; zoom: number } | null = null;
    let sasaran: { jenis: string; id: string } | null = null;
    const tekan = new TekanLama((x, y) => {
      if (!sasaran) return;
      const { jenis, id } = sasaran;
      if (!editor.pilihan?.ids.includes(id)) editor.pilihan = { jenis: jenis as NonNullable<typeof editor.pilihan>['jenis'], ids: [id] };
      menuSentuh = { x, y };
    });
    const turun = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || cubit) return;
      const bl = (e.target as Element).closest?.<HTMLElement>('.balok[data-id]');
      const uji = bl?.dataset.uji ?? '';
      sasaran = bl ? { jenis: uji === 'klip' ? 'klip' : uji.replace('balok-', ''), id: bl.dataset.id! } : null;
      if (sasaran) tekan.mulai(e.clientX, e.clientY);
    };
    const gerak = (e: PointerEvent) => {
      if (e.pointerType === 'touch') tekan.gerak(e.clientX, e.clientY);
    };
    const naik = () => tekan.batal();
    // Cubit memakai touch event: hanya preventDefault di sini yang mencegah WebView ikut memperbesar seluruh halaman.
    const titik = (t: TouchList) => [0, 1].map((i) => ({ x: t[i].clientX, y: t[i].clientY }));
    const sentuhMulai = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      tekan.batal();
      const [a, b] = titik(e.touches);
      cubit = { jarak: jarak(a, b), zoom };
    };
    const sentuhGerak = (e: TouchEvent) => {
      if (!cubit || e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = titik(e.touches);
      const tengah = (a.x + b.x) / 2 - el.getBoundingClientRect().left;
      void ubahZoom(zoomCubit(cubit.zoom, cubit.jarak, jarak(a, b)) / zoom, tengah);
    };
    const sentuhSelesai = (e: TouchEvent) => {
      if (e.touches.length < 2) cubit = null;
    };
    el.addEventListener('touchstart', sentuhMulai, { passive: false });
    el.addEventListener('touchmove', sentuhGerak, { passive: false });
    el.addEventListener('touchend', sentuhSelesai);
    el.addEventListener('touchcancel', sentuhSelesai);
    el.addEventListener('pointerdown', turun, true);
    el.addEventListener('pointermove', gerak, { capture: true, passive: false });
    el.addEventListener('pointerup', naik, true);
    el.addEventListener('pointercancel', naik, true);
    return () => {
      tekan.batal();
      el.removeEventListener('touchstart', sentuhMulai);
      el.removeEventListener('touchmove', sentuhGerak);
      el.removeEventListener('touchend', sentuhSelesai);
      el.removeEventListener('touchcancel', sentuhSelesai);
      el.removeEventListener('pointerdown', turun, true);
      el.removeEventListener('pointermove', gerak, true);
      el.removeEventListener('pointerup', naik, true);
      el.removeEventListener('pointercancel', naik, true);
    };
  });
  function aksiSentuh(f: () => void) {
    menuSentuh = null;
    f();
  }

  function gayaGelombang(bahanId: string, masuk: number, kecepatan: number): string {
    const path = editor.gelombang[bahanId];
    const b = bahanDari(bahanId);
    if (!path || !b) return '';
    const penuh = (b.info.durasi / kecepatan) * zoom;
    return `background-image:url("${editor.backend.urlDari(path)}");background-size:${penuh}px 100%;background-position:${-(masuk / kecepatan) * zoom}px 0`;
  }

  function labelMata(baris: Baris, mati: boolean) {
    const nama = labelBaris(baris);
    if (jenisBaris(baris) === 'suara') return mati ? `Bunyikan baris ${nama}` : `Bisukan baris ${nama}`;
    return mati ? `Tampilkan baris ${nama}` : `Sembunyikan baris ${nama}`;
  }
</script>

<svelte:window onpointermove={gerak} onpointerup={lepas}
  onpointerdown={(e) => { if (menuBaris && !(e.target as Element).closest?.('.menu-baris')) menuBaris = false; }} />

<section class="timeline" data-uji="timeline">
  {#if !tampilan.ringkas}
  <div class="alat">
    <button onclick={() => editor.potong()}>{label(T.potong)}</button>
    <button onclick={() => editor.hapusPilihan()} disabled={!editor.pilihan}>{label(T.hapus)}</button>
    <button class:aktif={p.magnet} onclick={() => editor.lakukan(aturMagnet(!p.magnet))} title="Klip di Video 1 selalu rapat tanpa celah">{label(T.rapat)}</button>
    <button onclick={() => editor.urungkan()} disabled={!editor.bisaUrungkan}>{label(T.urungkan)}</button>
    <button onclick={() => editor.ulangi()} disabled={!editor.bisaUlangi}>{label(T.ulangi)}</button>
    <span class="menu-baris">
      <button onclick={() => (menuBaris = !menuBaris)} aria-expanded={menuBaris} title="Tambah baris seperti track di Premiere">{T.tambahBaris}</button>
      {#if menuBaris}
        <span class="pilihan-baris" role="menu">
          {#each [['video', T.barisVideo, 'di atas baris video tertinggi'], ['suara', T.barisSuara, 'di paling bawah'], ['efek', T.barisEfek, 'hanya mengubah baris di bawahnya']] as const as [j, teks, ket] (j)}
            <button role="menuitem" disabled={jumlahTambahan(j) >= BATAS_BARIS_TAMBAHAN} title="Paling banyak {BATAS_BARIS_TAMBAHAN} baris tambahan; {ket}"
              onclick={() => { menuBaris = false; editor.lakukan(tambahBaris(j)); }}>{teks}</button>
          {/each}
        </span>
      {/if}
    </span>
    <span class="waktu">{timecode(editor.playhead, p.fps)} / {timecode(akhirProyek(p), p.fps)}</span>
    <span class="isi"></span>
    <span class="redup">Ctrl + gulir mouse untuk memperbesar</span>
    <button onclick={() => ubahZoom(1 / 1.5)} aria-label="Perkecil timeline">🔍 −</button>
    <button onclick={() => ubahZoom(1.5)} aria-label="Perbesar timeline">🔍 +</button>
  </div>
  {/if}
  <div class="gulir" bind:this={gulir} bind:clientWidth={lebarTampak}>
    <div class="isi-gulir" style:width="{lebar + LEBAR_LABEL}px">
      <div class="baris-penggaris">
        <div class="label" style:width="{LEBAR_LABEL}px"></div>
        <div class="penggaris" role="presentation" onclick={klikLajur}>
          {#each tanda as d (d)}
            <span class="tanda" style:left="{d * zoom}px">{timecode(Math.round(d * p.fps), p.fps).slice(0, 5)}</span>
          {/each}
          {#each p.penanda ?? [] as f (f)}
            <button class="penanda" data-uji="penanda" style:left="{x(f)}px" title="Penanda {timecode(f, p.fps)} (klik untuk lompat)"
              aria-label="Penanda {timecode(f, p.fps)}" onclick={(e) => { e.stopPropagation(); void editor.keFrame(f); }}></button>
          {/each}
        </div>
      </div>
      {#each barisTerlihat as baris (baris)}
        {@const mati = p.barisMati.includes(baris)}
        {@const jb = jenisBaris(baris)}
        {@const nama = labelBaris(baris)}
        <div class="baris" class:mati style:height="{tinggiBaris(baris)}px">
          <div class="label" style:width="{LEBAR_LABEL}px">
            <span class="nama-baris">{nama}</span>
            {#if barisTambahan(baris) && jb === 'efek'}
              <button class="kecil" onclick={() => editor.lakukan(pindahBaris(baris, -1))} disabled={!bisaNaik(baris)} aria-label="Naikkan baris {nama}" title="Naikkan baris">▲</button>
              <button class="kecil" onclick={() => editor.lakukan(pindahBaris(baris, 1))} disabled={!bisaTurun(baris)} aria-label="Turunkan baris {nama}" title="Turunkan baris">▼</button>
            {/if}
            {#if barisTambahan(baris)}
              <button class="kecil" onclick={() => editor.lakukan(hapusBaris(baris))} aria-label="Hapus baris {nama}" title="Hapus baris beserta isinya (bisa diurungkan)">✕</button>
            {/if}
            <button class="mata" onclick={() => editor.lakukan(aturBaris(baris, !mati))} aria-label={labelMata(baris, mati)} title={labelMata(baris, mati)}>
              {jb === 'suara' ? (mati ? '🔇' : '🔊') : mati ? '🚫' : '👁'}
            </button>
          </div>
          <div class="lajur" data-uji="baris-{baris}" data-lajur={baris} role="presentation" onpointerup={(e) => lepasDiLajur(e, baris)} onclick={klikLajur}>
            {#if jb === 'teks' || jb === 'efek'}
              {#each balokBaris[baris] ?? [] as { bl, jenis, lajur } (bl.id)}
                {@const r = tampil(bl.id, bl)}
                <div class="balok {jenis}" class:pilih={terpilih(bl.id)} class:padam={!bl.aktif} data-uji="balok-{jenis}" data-id={bl.id} data-tumpuk={lajur} role="button" tabindex="-1"
                  style:left="{x(r.mulai)}px" style:width="{x(r.durasi)}px" style:top="{3 + lajur * TINGGI_LAJUR}px" style:height="{TINGGI_LAJUR - 2}px"
                  onpointerdown={(e) => mulaiTarik(e, jenis, bl.id, 'geser')} onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
                  <span class="tepi kiri" role="presentation" onpointerdown={(e) => mulaiTarik(e, jenis, bl.id, 'awal')}></span>
                  <span class="nama">{'isi' in bl ? bl.isi : namaEfek(bl.efekId)}</span>
                  <span class="tepi kanan" role="presentation" onpointerdown={(e) => mulaiTarik(e, jenis, bl.id, 'akhir')}></span>
                </div>
              {/each}
            {:else}
              {#each p.klip.filter((k) => barisTampil(k, k.baris) === baris) as k (k.id)}
                {@const r = tampil(k.id, k)}
                {@const b = bahanDari(k.bahanId)}
                <div class="balok {baris === 'overlay' ? 'overlay' : (b?.jenis ?? 'video')}" class:pilih={terpilih(k.id)} class:hilang={b?.hilang}
                  class:sasaran-isi={tarik?.isi === k.id} class:pengganti={adalahPengganti(b)}
                  data-uji="klip" data-baris={baris} data-id={k.id} role="button" tabindex="-1"
                  style:left="{x(r.mulai)}px" style:width="{x(r.durasi)}px"
                  onpointerdown={(e) => mulaiTarik(e, 'klip', k.id, 'geser')} onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
                  {#if gayaGelombang(k.bahanId, k.masuk, k.kecepatan)}
                    <span class="gelombang" style={gayaGelombang(k.bahanId, k.masuk, k.kecepatan)}></span>
                  {/if}
                  <span class="tepi kiri" role="presentation" onpointerdown={(e) => mulaiTarik(e, 'klip', k.id, 'awal')}></span>
                  <span class="nama">{b ? namaBerkas(b.path) : '?'}{k.kecepatan !== 1 ? ` ×${k.kecepatan}` : ''}{k.bisu ? ' 🔇' : ''}</span>
                  <span class="tepi kanan" role="presentation" onpointerdown={(e) => mulaiTarik(e, 'klip', k.id, 'akhir')}></span>
                </div>
              {/each}
              {#each p.transisi.filter((t) => t.baris === baris) as t (t.id)}
                <button class="transisi" class:pilih={terpilih(t.id)} data-uji="transisi" title={namaEfek(t.efekId)}
                  style:left="{x(t.potonganDi - Math.floor(t.durasi / 2))}px" style:width="{Math.max(10, x(t.durasi))}px"
                  onpointerdown={(e) => mulaiTarik(e, 'transisi', t.id, 'geser')} onclick={(e) => e.stopPropagation()}
                  aria-label={`Transisi ${namaEfek(t.efekId)}`}></button>
              {/each}
            {/if}
          </div>
        </div>
      {/each}
      {#if tampilan.ringkas}
        <div class="tambah-baris">
          {#each [['video', '＋ Video'], ['suara', '＋ Suara'], ['efek', '＋ Efek']] as const as [j, teks] (j)}
            <button disabled={jumlahTambahan(j) >= BATAS_BARIS_TAMBAHAN} data-uji="tambah-baris-{j}" onclick={() => editor.lakukan(tambahBaris(j))}>{teks}</button>
          {/each}
        </div>
      {/if}
      <div class="playhead" style:left="{LEBAR_LABEL + x(editor.playhead)}px"></div>
    </div>
  </div>
</section>

{#if menuSentuh}
  <div class="lapis-menu" role="presentation" onpointerdown={() => (menuSentuh = null)}></div>
  <div class="menu-sentuh" role="menu" data-uji="menu-sentuh" style:left="{Math.min(menuSentuh.x, innerWidth - 200)}px" style:top="{Math.max(8, menuSentuh.y - 200)}px">
    <button role="menuitem" onclick={() => aksiSentuh(() => editor.potong())}>✂ Potong di playhead</button>
    <button role="menuitem" onclick={() => aksiSentuh(() => editor.duplikatPilihan())}>⧉ Duplikat</button>
    <button role="menuitem" onclick={() => aksiSentuh(() => editor.salin())}>📋 Salin</button>
    <button role="menuitem" class="bahaya" onclick={() => aksiSentuh(() => editor.hapusPilihan())}>🗑 Hapus</button>
  </div>
{/if}

<style>
  .timeline { display: flex; flex-direction: column; min-height: 0; min-width: 0; border-top: 1px solid var(--garis); background: var(--latar); }
  .alat { display: flex; gap: 6px; align-items: center; padding: 6px 8px; border-bottom: 1px solid var(--garis); flex-wrap: wrap; }
  .alat .isi { flex: 1; }
  .waktu { font-variant-numeric: tabular-nums; color: var(--redup); margin-left: 8px; }
  .redup { color: var(--redup); font-size: 12px; }
  .aktif { background: var(--aksen); border-color: var(--aksen); color: #fff; }
  .menu-baris { position: relative; }
  .pilihan-baris {
    position: absolute; top: 100%; left: 0; z-index: 10; display: flex; flex-direction: column; gap: 2px; padding: 4px; margin-top: 2px;
    background: var(--panel); border: 1px solid var(--garis); border-radius: 6px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  }
  .pilihan-baris button { text-align: left; white-space: nowrap; }
  /* pan-x pan-y: geser dengan jari tetap jalan, cubit tidak memperbesar halaman. */
  .gulir { overflow: auto; flex: 1; min-height: 0; touch-action: pan-x pan-y; }
  /* clip (bukan hidden): label penggaris di ujung tidak menambah lebar gulir, sticky tetap jalan. */
  .isi-gulir { position: relative; overflow-x: clip; }
  .baris, .baris-penggaris { display: flex; height: 34px; }
  .baris-penggaris { height: 22px; position: sticky; top: 0; z-index: 5; background: var(--latar); }
  .label {
    position: sticky; left: 0; z-index: 4; flex: none; padding: 0 4px 0 8px; box-sizing: border-box; gap: 2px;
    display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--redup); background: var(--panel); border-right: 1px solid var(--garis);
  }
  .nama-baris { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .kecil { min-height: 22px; padding: 0 3px; border: none; background: none; font-size: 11px; color: var(--redup); }
  .kecil:disabled { opacity: 0.3; }
  :global(.sentuh) .label button { min-height: 28px; min-width: 28px; }
  .mata { min-height: 22px; padding: 0 4px; border: none; background: none; font-size: 12px; }
  .lajur, .penggaris { position: relative; flex: 1; border-bottom: 1px solid #2a2a33; }
  .penggaris { cursor: pointer; }
  .tanda { position: absolute; top: 3px; font-size: 10px; color: var(--redup); border-left: 1px solid var(--garis); padding-left: 3px; }
  .mati .lajur { opacity: 0.4; }
  .balok {
    position: absolute; top: 3px; bottom: 3px; box-sizing: border-box; border-radius: 4px; overflow: hidden; cursor: grab;
    font-size: 12px; color: #fff; border: 1px solid transparent; touch-action: none; user-select: none;
  }
  .balok .nama { position: absolute; left: 7px; right: 7px; top: 0; bottom: 0; display: flex; align-items: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .gelombang { position: absolute; inset: 0; opacity: 0.55; background-repeat: no-repeat; pointer-events: none; }
  .tepi { position: absolute; top: 0; bottom: 0; width: 7px; cursor: ew-resize; z-index: 1; }
  .tepi.kiri { left: 0; }
  .tepi.kanan { right: 0; }
  .tepi:hover { background: rgba(255, 255, 255, 0.35); }
  .balok.video { background: #3b5bdb; }
  .balok.foto.pengganti { background: repeating-linear-gradient(135deg, #5c5f66 0 8px, #4a4d54 8px 16px); }
  .balok.sasaran-isi { outline: 3px solid #ffd43b; outline-offset: -2px; z-index: 3; }
  .balok.foto { background: #2f9e44; }
  .balok.audio { background: #7048e8; }
  .balok.overlay { background: #d6336c; }
  .balok.efek { background: #e8590c; }
  .balok.teks { background: #e0a800; color: #222; }
  .balok.hilang { background: #862e2e; }
  .balok.pilih, .transisi.pilih { border-color: #fff; box-shadow: 0 0 0 1px #fff; }
  .balok.padam { opacity: 0.45; }
  .transisi { position: absolute; top: 8px; bottom: 8px; min-height: 0; padding: 0; border-radius: 3px; background: rgba(255, 255, 255, 0.75); z-index: 2; }
  .penanda {
    position: absolute; bottom: 0; width: 10px; height: 10px; min-height: 0; padding: 0; margin-left: -5px; border: none; border-radius: 0;
    background: #ffd43b; clip-path: polygon(0 0, 100% 0, 50% 100%); cursor: pointer; z-index: 2;
  }
  .playhead { position: absolute; top: 0; bottom: 0; width: 2px; background: #ff4d4d; pointer-events: none; z-index: 3; }
  .lapis-menu { position: fixed; inset: 0; z-index: 54; }
  .menu-sentuh { position: fixed; z-index: 55; display: flex; flex-direction: column; min-width: 190px; padding: 4px; border-radius: 10px; background: var(--panel); border: 1px solid var(--garis); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5); }
  .menu-sentuh button { min-height: 44px; text-align: left; border: none; background: none; }
  .menu-sentuh .bahaya { color: var(--galat); }
  .tambah-baris { position: sticky; left: 0; z-index: 4; width: fit-content; background: var(--latar); display: flex; gap: 6px; padding: 6px 8px; box-sizing: border-box; }
  .tambah-baris button { min-height: 32px; padding: 0 10px; font-size: 12px; color: var(--redup); background: none; border-style: dashed; }
</style>
