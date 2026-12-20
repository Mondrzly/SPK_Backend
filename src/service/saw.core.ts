import { Prisma } from "../../generated/prisma/client";

// Inti perhitungan SAW dengan memakai desimal
const D = Prisma.Decimal;
const BULAT = Prisma.Decimal.ROUND_HALF_UP;
const empat = (x: Prisma.Decimal) => x.toDecimalPlaces(12).toDecimalPlaces(4, BULAT).toNumber();

export type KriteriaSaw = { kode: string; nama: string; atribut: "BENEFIT" | "COST"; bobot: number };
export type AlternatifSaw = { alternatifId: number; namaBarang: string; skor: Record<string, number> };
export type BarisHasil = {
  peringkat: number;
  alternatifId: number;
  namaBarang: string;
  skor: Record<string, number>;
  normalisasi: Record<string, number>;
  kontribusi: Record<string, number>;
  nilaiV: number;
};

export function hitungSaw(kriteria: KriteriaSaw[], alternatif: AlternatifSaw[]) {
  // Nilai max (benefit) / min (cost) tiap kriteria, hanya dari alternatif yang ikut dihitung.
  const minMax: Record<string, number> = {};
  for (const k of kriteria) {
    const nilai = alternatif.map((a) => a.skor[k.kode]);
    minMax[k.kode] = k.atribut === "BENEFIT" ? Math.max(...nilai) : Math.min(...nilai);
  }

  const baris = alternatif.map((a) => {
    let total = new D(0);
    const normalisasi: Record<string, number> = {};
    const kontribusi: Record<string, number> = {};
    for (const k of kriteria) {
      const x = new D(a.skor[k.kode]);
      const r = k.atribut === "BENEFIT" ? x.div(minMax[k.kode]) : new D(minMax[k.kode]).div(x);
      const c = r.mul(k.bobot);
      total = total.add(c);
      normalisasi[k.kode] = empat(r);
      kontribusi[k.kode] = empat(c);
    }
    return { alternatifId: a.alternatifId, namaBarang: a.namaBarang, skor: a.skor, normalisasi, kontribusi, nilaiV: empat(total) };
  });

  // Urutan: V terbesar; seri -> skor C1 lebih tinggi -> skor C4 lebih tinggi -> nama barang abjad.
  const banding = (a: (typeof baris)[number], b: (typeof baris)[number]) =>
    b.nilaiV - a.nilaiV ||
    (b.skor["C1"] ?? 0) - (a.skor["C1"] ?? 0) ||
    (b.skor["C4"] ?? 0) - (a.skor["C4"] ?? 0) ||
    a.namaBarang.localeCompare(b.namaBarang, "id");

  const urut = [...baris].sort(banding);
  const hasil: BarisHasil[] = urut.map((b, i) => ({
    ...b,
    // Seri penuh (semua pembanding sama) diberi peringkat yang sama.
    peringkat: i > 0 && banding(urut[i - 1], b) === 0 ? 0 : i + 1,
  }));
  for (let i = 1; i < hasil.length; i++) if (hasil[i].peringkat === 0) hasil[i].peringkat = hasil[i - 1].peringkat;

  return { minMax, hasil };
}