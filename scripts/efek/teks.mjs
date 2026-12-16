import { angka, efek, warna } from './bantu.mjs';

export default [
  efek({
    id: 'teks-dramatis', nama: 'Teks dramatis', kelompok: 'teks', jenis: 'teks',
    sinonim: ['judul dramatis', 'kutipan', 'teks tengah', 'dramatic text'],
    parameter: [warna('warna', 'Warna', '#f3e3c3'), angka('ukuran', 'Ukuran', 24, 200, 72, { satuan: 'pt' })],
    teks: { tata: 'tengah', animasi: 'muncul', font: 'Cormorant Garamond', berat: 600, ukuran: 72, warna: '#f3e3c3', latar: null },
  }),
];
