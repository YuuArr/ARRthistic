import { efek, KEPALA_TRANSISI } from './bantu.mjs';

export default [
  efek({
    id: 'larut', nama: 'Larut (dissolve)', kelompok: 'transisi', jenis: 'transisi',
    sinonim: ['dissolve', 'cross dissolve', 'pudar silang', 'crossfade'],
    shader: `${KEPALA_TRANSISI}
void main() { warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), u_progres); }`,
  }),
];
