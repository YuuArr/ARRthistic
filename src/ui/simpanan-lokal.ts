// Preferensi kecil di localStorage: hitungan pakai efek dan efek favorit.
const KUNCI_PAKAI = 'arrthistic.pakai';
const KUNCI_FAVORIT = 'arrthistic.favorit';

function baca<T>(kunci: string, bawaan: T): T {
  try {
    const isi = localStorage.getItem(kunci);
    return isi ? (JSON.parse(isi) as T) : bawaan;
  } catch {
    return bawaan;
  }
}

function tulis(kunci: string, nilai: unknown) {
  try {
    localStorage.setItem(kunci, JSON.stringify(nilai));
  } catch {
    /* penyimpanan lokal penuh/tidak tersedia: abaikan */
  }
}

export const bacaPakai = () => baca<Record<string, number>>(KUNCI_PAKAI, {});

export function catatPakai(id: string) {
  const pakai = bacaPakai();
  pakai[id] = (pakai[id] ?? 0) + 1;
  tulis(KUNCI_PAKAI, pakai);
}

export const bacaFavorit = () => new Set(baca<string[]>(KUNCI_FAVORIT, []));

export function aturFavorit(id: string, favorit: boolean): Set<string> {
  const s = bacaFavorit();
  if (favorit) s.add(id);
  else s.delete(id);
  tulis(KUNCI_FAVORIT, [...s]);
  return s;
}
