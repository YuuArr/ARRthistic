import { describe, expect, test } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { muatBawaan } from '../../src/efek/bawaan';
import { buatProyek, type Klip, type Proyek } from '../../src/inti/model';
import { bacaShotlist, bacaTabel, perintahShotlist, rencanakanShotlist, ringkasDilewati } from '../../src/shotlist/shotlist';
import { bacaXlsx } from '../../src/shotlist/xlsx';

const EFEK = muatBawaan().efek;
const JUDUL = ['No', 'Bab', 'Perkiraan waktu', 'Durasi (dtk)', 'VO', 'Jenis visual', 'Visual / adegan', 'ID katalog', 'Efek (Premiere Pro)', 'Transisi', 'Musik / SFX', 'Catatan'];
const baris = (no: number, waktu: string, jenis: string, visual: string, efek: string, transisi: string) =>
  [String(no), 'BAB A', waktu, '5', 'narasi contoh', jenis, visual, 'X-01', efek, transisi, 'Musik: contoh', ''];
const TABEL = [
  JUDUL,
  baris(1, '00:00–00:05', 'STOCK', 'Kota malam', "Lumetri preset 'Hangat-Redup'; Noise 6%; Speed 80% bila terlalu cepat", 'Dip to Black (masuk, 1 dtk)'),
  baris(2, '00:05–00:10', 'KLIP', 'Tokoh berjalan', "Lumetri preset 'Hangat-Redup'; Transform Scale 100→104% pelan; audio klip MUTE", 'Cross Dissolve 1 dtk'),
  baris(3, '00:10–00:14', 'PANEL', 'Panel komik', 'Ken Burns: Scale 100→110% + Position geser pelan; Lumetri preset; Noise 6%; latar hitam, panel ±85% layar', 'Cut'),
  baris(4, '00:14–00:18', 'TEKS', 'TEKS: "Kalimat contoh yang dramatis."', 'Latar hitam. Cormorant Garamond SemiBold 72pt, #F3E3C3, center; Opacity 0→100% (12 frame); Scale 100→103%', 'Dip to White 4 frame'),
  baris(5, '00:18–00:21', 'KARTU BAB', "KARTU BAB: label 'BAGIAN KEDUA' / judul 'Laut'", "Latar hitam + overlay debu (S-16). Label 'BAGIAN ...' Inter 24pt tracking 300, judul Cormorant 80pt; fade in 12 frame", 'Dip to Black 12 frame'),
  baris(6, '00:21–00:30', 'MONTASE', 'Potongan cepat', 'Potongan 0,5–1 dtk mengikuti ketukan musik; Gaussian Blur 30; Saturation 60%; Lumetri HSL Secondary: jaga biru', 'Cut tepat di tiap frasa'),
];

const klip = (id: string, mulai: number, durasi: number): Klip => ({
  id, bahanId: 'b1', baris: 'video1', mulai, durasi, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1,
});
const proyek = (): Proyek => ({
  ...buatProyek('A', '16:9', 30),
  bahan: [{ id: 'b1', path: 'a.mp4', jenis: 'video', pathKerja: null, pathProxy: null, info: { durasi: 99, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true } }],
  // Sambungan klip di 5, 14, dan 18 detik.
  klip: [klip('k1', 0, 150), klip('k2', 150, 270), klip('k3', 420, 120), klip('k4', 540, 360)],
});

describe('shotlist gaya Premiere', () => {
  const r = rencanakanShotlist(bacaTabel(TABEL), EFEK, proyek());
  const efekId = (i: number) => r[i].efek.filter((c) => c.def).map((c) => c.def!.id);
  const diabaikan = (i: number) => r[i].efek.filter((c) => !c.def && c.alasan).map((c) => c.frasa);

  test('kolom_perkiraan_waktu_bukan_durasi', () => {
    expect(r.map((x) => [x.mulai, x.durasi])).toEqual([[0, 150], [150, 150], [300, 120], [420, 120], [540, 90], [630, 270]]);
  });

  test('istilah_premiere_jadi_efek_dengan_nilai', () => {
    expect(efekId(0)).toEqual(['hangat-redup', 'grain']);
    expect(r[0].efek.find((c) => c.def?.id === 'grain')!.nilai).toEqual({ kuat: 18 });
    expect(diabaikan(0)).toEqual(['Speed 80% bila terlalu cepat']);
    expect(efekId(1)).toEqual(['hangat-redup', 'zoom-pelan']);
    expect(r[1].efek.find((c) => c.def?.id === 'zoom-pelan')!.nilai).toEqual({ zoomAwal: 100, zoomAkhir: 104 });
    expect(diabaikan(1)).toEqual(['audio klip MUTE']);
    // "Lumetri preset" tanpa nama = preset terakhir yang disebut.
    expect(efekId(2)).toEqual(['ken-burns-kanan', 'hangat-redup', 'grain']);
    expect(r[2].efek.find((c) => c.def?.id === 'ken-burns-kanan')!.nilai).toEqual({ zoomAwal: 100, zoomAkhir: 110 });
    expect(efekId(5)).toEqual(['kabur', 'koreksi-warna']);
    expect(r[5].efek.find((c) => c.def?.id === 'koreksi-warna')!.nilai).toEqual({ saturasi: 60 });
    expect(r.flatMap((x) => x.efek).filter((c) => !c.def && !c.alasan)).toEqual([]);
  });

  test('transisi_premiere_dengan_lama', () => {
    expect(r.map((x) => x.transisi && [x.transisi.def?.id, x.transisi.durasi])).toEqual([
      ['fade-hitam', 30], ['larut', 30], null, ['dip-warna', 4], ['fade-hitam', 12], null,
    ]);
    expect(r[3].transisi!.nilai).toEqual({ warna: '#ffffff' });
  });

  test('teks_dan_kartu_bab_dari_kolom_visual', () => {
    expect(r[3].teks).toMatchObject({ isi: 'Kalimat contoh yang dramatis.', isiKecil: '', font: 'Cormorant Garamond', nilai: { ukuran: 72, warna: '#f3e3c3' } });
    expect(r[3].teks!.def.id).toBe('kartu-hitam');
    expect(efekId(3)).toEqual([]);
    expect(r[4].teks).toMatchObject({ isi: 'Laut', isiKecil: 'BAGIAN KEDUA', font: 'Cormorant Garamond', nilai: { ukuran: 80 } });
    expect(r[4].teks!.def.id).toBe('bab');
    expect(efekId(4)).toEqual(['debu-goresan']);
  });

  test('dipasang_dengan_nilai_font_dan_lama_transisi', () => {
    const { perintah, dilewati } = perintahShotlist(r);
    const q = perintah.jalankan(proyek());
    const zoom = q.efek.find((e) => e.efekId === 'zoom-pelan')!;
    expect(zoom.nilai).toMatchObject({ zoomAwal: 100, zoomAkhir: 104 });
    expect(q.teks.map((t) => [t.efekId, t.isi, t.isiKecil, t.font, t.nilai.ukuran])).toEqual([
      ['kartu-hitam', 'Kalimat contoh yang dramatis.', '', 'Cormorant Garamond', 72],
      ['bab', 'Laut', 'BAGIAN KEDUA', 'Cormorant Garamond', 80],
    ]);
    expect(q.transisi.map((t) => [t.efekId, t.potonganDi, t.durasi, t.nilai.warna ?? null])).toEqual([
      ['larut', 150, 30, null], ['dip-warna', 420, 4, '#ffffff'], ['fade-hitam', 540, 12, null],
    ]);
    // Transisi di awal video (tidak ada klip sebelumnya) dicatat dengan alasannya.
    expect(dilewati).toEqual([{ waktu: '00:00', pesan: 'awal video, tidak ada klip sebelumnya untuk disambung' }]);
    expect(ringkasDilewati(dilewati)).toBe('00:00: awal video, tidak ada klip sebelumnya untuk disambung');
  });

  test('hanya_transisi_untuk_footage_yang_masuk_belakangan', () => {
    const q = perintahShotlist(r, undefined, { hanyaTransisi: true }).perintah.jalankan(proyek());
    expect([q.efek.length, q.teks.length, q.transisi.length]).toEqual([0, 0, 3]);
  });

  test('frasa_panjang_dicoba_dari_kata_depan', () => {
    expect(rencanakanShotlist(bacaShotlist('Waktu\tEfek\n00:00\tzoom pelan ke wajah tokoh'), EFEK, proyek())[0].efek[0].def?.id).toBe('zoom-pelan');
  });

  test('kartu_info_di_kolom_visual_menang_atas_jenis', () => {
    const t = rencanakanShotlist(bacaTabel([JUDUL, baris(1, '00:00–00:03', 'KARTU BAB', 'KARTU INFO: "Berisi spoiler."', 'Latar hitam', 'Cut')]), EFEK, proyek())[0].teks;
    expect(t).toMatchObject({ isi: 'Berisi spoiler.', isiKecil: '' });
    expect(t!.def.id).toBe('kartu-hitam');
  });

  test('efek_warna_dan_tekstur_bersambung_jadi_satu_balok', () => {
    const q = perintahShotlist(r).perintah.jalankan(proyek());
    // Hangat redup di baris 1–3 (0–14 dtk) satu balok; grain baris 1 dan 3 tidak bersambung.
    expect(q.efek.filter((e) => e.efekId === 'hangat-redup').map((e) => [e.mulai, e.durasi])).toEqual([[0, 420]]);
    expect(q.efek.filter((e) => e.efekId === 'grain').map((e) => [e.mulai, e.durasi])).toEqual([[0, 150], [300, 120]]);
    // Zoom per shot tidak digabung (animasinya mulai ulang tiap shot).
    expect(q.efek.filter((e) => e.efekId === 'zoom-pelan')).toHaveLength(1);
  });

  test('koma_desimal_tidak_dipecah', () => {
    const b = bacaShotlist('Waktu\tEfek\n00:00\tzoom pelan, glitch 0,5 dtk');
    expect(b[0].efek).toEqual(['zoom pelan', 'glitch 0,5 dtk']);
  });

  test('tempelan_excel_dengan_sel_berkutip_berbaris_banyak', () => {
    const b = bacaShotlist('Waktu\tEfek\tVisual\n00:00\t"zoom pelan\nglitch"\tTEKS: "Halo"\n');
    expect(b).toHaveLength(1);
    expect(b[0].efek).toEqual(['zoom pelan', 'glitch']);
    expect(b[0].visual).toBe('TEKS: "Halo"');
  });
});

describe('xlsx', () => {
  const xml = (s: string) => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`);
  const sel = (ref: string, v: string | number) =>
    typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${v.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</t></is></c>`;
  function buku(lembar: Record<string, (string | number)[][]>, bersama: string[] = []): Uint8Array {
    const nama = Object.keys(lembar);
    const berkas: Record<string, Uint8Array> = {
      'xl/workbook.xml': xml(`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nama.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
      'xl/_rels/workbook.xml.rels': xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${nama.map((_, i) => `<Relationship Id="rId${i + 1}" Type="worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`),
      'xl/sharedStrings.xml': xml(`<sst>${bersama.map((s) => `<si><r><t>${s.slice(0, 2)}</t></r><r><t xml:space="preserve">${s.slice(2)}</t></r></si>`).join('')}</sst>`),
    };
    nama.forEach((n, i) => {
      const rows = lembar[n].map((r, y) => `<row r="${y + 1}">${r.map((v, x) => (v === '' ? '' : sel(`${String.fromCharCode(65 + x)}${y + 1}`, v))).join('')}</row>`).join('');
      berkas[`xl/worksheets/sheet${i + 1}.xml`] = xml(`<worksheet><sheetData>${rows}</sheetData></worksheet>`);
    });
    return zipSync(berkas);
  }

  test('pilih_lembar_shotlist_dan_baca_sel', () => {
    const data = buku({ '1. Kerangka': [['Bagian', 'Isi'], ['HOOK', 'teks']], '5. Shot List': TABEL.slice(0, 3) });
    const h = bacaXlsx(data);
    expect(h.lembar).toBe('5. Shot List');
    expect(h.tabel[0][2]).toBe('Perkiraan waktu');
    expect(h.tabel[1][8]).toBe("Lumetri preset 'Hangat-Redup'; Noise 6%; Speed 80% bila terlalu cepat");
  });

  test('string_bersama_kolom_lompat_dan_angka', () => {
    const berkas = zipSync({
      'xl/workbook.xml': xml('<workbook xmlns:r="r"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': xml('<Relationships><Relationship Id="rId1" Target="/xl/worksheets/sheet1.xml"/></Relationships>'),
      'xl/sharedStrings.xml': xml('<sst><si><t>Waktu</t></si><si><t>Efek</t></si><si><r><t>zoom </t></r><r><t>pelan &amp; glitch</t></r></si></sst>'),
      'xl/worksheets/sheet1.xml': xml('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>5.5</v></c><c r="C2" t="s"><v>2</v></c></row></sheetData></worksheet>'),
    });
    expect(bacaXlsx(berkas).tabel).toEqual([['Waktu', '', 'Efek'], ['5.5', '', 'zoom pelan & glitch']]);
  });

  test('bukan_xlsx_ditolak', () => {
    expect(() => bacaXlsx(strToU8('bukan zip'))).toThrow(/xlsx/i);
  });
});

describe('variasi penulisan Premiere', () => {
  const tabel = [
    ['No', 'Waktu', 'Efek', 'Transisi'],
    ['1', '00:00–00:05', "Lumetri: preset 'Hangat-Redup'; Transform Scale 100→104% pelan; AUDIO ASLI ON", 'Fade from black'],
    ['2', '00:05–00:10', "Ken Burns kanan; Noise 6%; zoom ke tulisan 'Contoh'", 'Fade to black 6 frame'],
    ['3', '00:10–00:15', 'Lumetri preset; guncangan: Transform Position keyframe acak 6 frame; Lumetri Vignette lebih kuat (-2)', 'Cut'],
    ['4', '00:15–00:20', 'Lumetri: Saturation turun ke 70 untuk adegan malam; boleh audio asli ON 3 dtk', ''],
    ['5', '00:20–00:25', 'zoom ke wajah', ''],
  ];
  const r = rencanakanShotlist(bacaTabel(tabel), EFEK, proyek());
  const efekId = (i: number) => r[i].efek.filter((c) => c.def).map((c) => c.def!.id);
  const merah = r.flatMap((x) => x.efek.filter((c) => !c.def && !c.alasan).map((c) => c.frasa));

  test('tidak_ada_yang_merah', () => {
    expect(merah).toEqual([]);
    expect(r.every((x) => !x.transisi || x.transisi.def)).toBe(true);
  });

  test('lumetri_dengan_titik_dua_dan_saturasi_turun_ke', () => {
    expect(efekId(0)).toEqual(['hangat-redup', 'zoom-pelan']);
    expect(r[3].efek.find((c) => c.def?.id === 'koreksi-warna')?.nilai).toEqual({ saturasi: 70 });
  });

  test('audio_asli_diabaikan_dengan_alasan', () => {
    expect(r[0].efek.find((c) => /AUDIO/.test(c.frasa))?.alasan).toMatch(/panel klip/);
    expect(r[3].efek.find((c) => /audio asli/.test(c.frasa))?.alasan).toMatch(/panel klip/);
  });

  test('guncangan_vignette_dan_zoom_ke_titik', () => {
    expect(efekId(2)).toEqual(['hangat-redup', 'guncangan', 'vignette-kuat']);
    expect(efekId(4)).toEqual(['zoom-pelan']);
    // Baris dengan Ken Burns: "zoom ke ..." tidak menambah zoom kedua.
    expect(efekId(1)).toEqual(['ken-burns-kanan', 'grain']);
    expect(r[1].efek.find((c) => /zoom ke/.test(c.frasa))?.alasan).toMatch(/Ken Burns/);
  });

  test('fade_from_black_jadi_celup_hitam', () => {
    expect(r[0].transisi?.def?.id).toBe('fade-hitam');
    expect(r[1].transisi).toMatchObject({ durasi: 6 });
    expect(r[1].transisi?.def?.id).toBe('fade-hitam');
  });
});
