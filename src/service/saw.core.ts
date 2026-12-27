import { Prisma } from "../../generated/prisma/client";
import { urutkanDenganPeringkat } from "./peringkat";

// inti perhitungan saw
// memakai Decimal agar bebas galat pembulatan desimal biner.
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

  const hasil: BarisHasil[] = urutkanDenganPeringkat(baris);

  return { minMax, hasil };
}