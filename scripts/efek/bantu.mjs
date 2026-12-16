// Bantuan penulisan efek bawaan: kepala shader, parameter umum.
export const KEPALA = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 warna;
uniform sampler2D u_sumber;
uniform vec2 u_resolusi;
uniform float u_progres;
uniform float u_waktu;
uniform float u_seed;
`;

export const KEPALA_TRANSISI = `${KEPALA}uniform sampler2D u_tujuan;
`;

export const efek = (o) => ({
  format: 1, versi: 1, jenis: 'efek', parameter: [], shader: null, resep: null, teks: null, ...o,
});

export const angka = (id, label, min, maks, bawaan, lain = {}) => ({ id, label, tipe: 'angka', min, maks, bawaan, ...lain });
export const pilihan = (id, label, daftar, bawaan) => ({ id, label, tipe: 'pilihan', pilihan: daftar, bawaan: bawaan ?? daftar[0] });
export const titik = (id, label, bawaan = [0.5, 0.5]) => ({ id, label, tipe: 'titik', bawaan });
export const warna = (id, label, bawaan) => ({ id, label, tipe: 'warna', bawaan });
