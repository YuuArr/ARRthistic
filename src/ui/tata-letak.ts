// Tata letak ruang kerja: panel mana di slot mana, ukuran slot, dan panel yang disembunyikan.
// Disimpan di localStorage; data rusak kembali ke bawaan.
export type Panel = 'bahan' | 'pratinjau' | 'pengaturan' | 'timeline';
export type Slot = 'kiri' | 'tengah' | 'kanan' | 'bawah';
export type UkuranSlot = 'kiri' | 'kanan' | 'bawah';

export interface TataLetak {
  slot: Record<Slot, Panel>;
  /** Lebar slot kiri/kanan dan tinggi slot bawah, dalam piksel. */
  kiri: number;
  kanan: number;
  bawah: number;
  sembunyi: Panel[];
}

export const PANEL: Panel[] = ['bahan', 'pratinjau', 'pengaturan', 'timeline'];
export const SLOT: Slot[] = ['kiri', 'tengah', 'kanan', 'bawah'];
export const NAMA_PANEL: Record<Panel, string> = { bahan: 'Bahan', pratinjau: 'Pratinjau', pengaturan: 'Pengaturan', timeline: 'Timeline' };
export const NAMA_SLOT: Record<Slot, string> = { kiri: 'Kiri', tengah: 'Tengah', kanan: 'Kanan', bawah: 'Bawah' };
/** Pratinjau dan Timeline selalu tampil. */
export const BISA_DISEMBUNYIKAN: Panel[] = ['bahan', 'pengaturan'];

export const TATA_BAWAAN: TataLetak = {
  slot: { kiri: 'bahan', tengah: 'pratinjau', kanan: 'pengaturan', bawah: 'timeline' },
  kiri: 220,
  kanan: 280,
  bawah: 260,
  sembunyi: [],
};

const BATAS: Record<UkuranSlot, [number, number]> = { kiri: [160, 560], kanan: [160, 560], bawah: [140, 900] };
const KUNCI = 'arrthistic.tataLetak';

export const slotDari = (t: TataLetak, panel: Panel): Slot => SLOT.find((s) => t.slot[s] === panel) ?? 'tengah';
export const terlihat = (t: TataLetak, panel: Panel) => !t.sembunyi.includes(panel);

/** Pindahkan panel ke slot; panel yang ada di slot itu pindah ke tempat asal panel ini. */
export function pindahKe(t: TataLetak, panel: Panel, ke: Slot): TataLetak {
  const dari = slotDari(t, panel);
  if (dari === ke) return t;
  return { ...t, slot: { ...t.slot, [dari]: t.slot[ke], [ke]: panel } };
}

export function aturUkuran(t: TataLetak, s: UkuranSlot, px: number): TataLetak {
  const [min, maks] = BATAS[s];
  return { ...t, [s]: Math.round(Math.min(maks, Math.max(min, px))) };
}

export function sembunyikan(t: TataLetak, panel: Panel, ya: boolean): TataLetak {
  if (!BISA_DISEMBUNYIKAN.includes(panel) || ya === !terlihat(t, panel)) return t;
  return { ...t, sembunyi: ya ? [...t.sembunyi, panel] : t.sembunyi.filter((x) => x !== panel) };
}

function sah(x: unknown): x is TataLetak {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  const slot = o.slot as Record<string, unknown> | undefined;
  if (!slot || typeof slot !== 'object') return false;
  const isi = SLOT.map((s) => slot[s]);
  if (new Set(isi).size !== 4 || !isi.every((p) => PANEL.includes(p as Panel))) return false;
  const ukuran = (['kiri', 'kanan', 'bawah'] as const).every((k) => typeof o[k] === 'number' && Number.isFinite(o[k]));
  return ukuran && Array.isArray(o.sembunyi) && o.sembunyi.every((p) => BISA_DISEMBUNYIKAN.includes(p as Panel));
}

export function bacaTataLetak(): TataLetak {
  try {
    const d: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? 'null');
    if (!sah(d)) return TATA_BAWAAN;
    let t: TataLetak = { slot: { ...d.slot }, kiri: d.kiri, kanan: d.kanan, bawah: d.bawah, sembunyi: [...d.sembunyi] };
    for (const s of ['kiri', 'kanan', 'bawah'] as const) t = aturUkuran(t, s, t[s]);
    return t;
  } catch {
    return TATA_BAWAAN;
  }
}

export function simpanTataLetak(t: TataLetak) {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(t));
  } catch {
    /* penyimpanan lokal penuh/tidak tersedia: abaikan */
  }
}
