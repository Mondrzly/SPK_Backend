// pengurutan dan pemberian peringkat bersama untuk semua metode (SAW dan TOPSIS).
type DapatDiurut = { namaBarang: string; skor: Record<string, number>; nilaiV: number };

// urutan: V terbesar; seri -> skor C1 lebih tinggi -> skor C4 lebih tinggi -> nama barang abjad.
// semua pembanding sama mendapat peringkat yang sama (mis. 1, 2, 2, 4).
export function urutkanDenganPeringkat<T extends DapatDiurut>(baris: T[]): (T & { peringkat: number })[] {
  const banding = (a: T, b: T) =>
    b.nilaiV - a.nilaiV ||
    (b.skor["C1"] ?? 0) - (a.skor["C1"] ?? 0) ||
    (b.skor["C4"] ?? 0) - (a.skor["C4"] ?? 0) ||
    a.namaBarang.localeCompare(b.namaBarang, "id");

  const urut = [...baris].sort(banding);
  const hasil = urut.map((b, i) => ({ ...b, peringkat: i > 0 && banding(urut[i - 1], b) === 0 ? 0 : i + 1 }));
  for (let i = 1; i < hasil.length; i++) if (hasil[i].peringkat === 0) hasil[i].peringkat = hasil[i - 1].peringkat;
  return hasil;
}