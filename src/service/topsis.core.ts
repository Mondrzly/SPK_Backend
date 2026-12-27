import { Prisma } from "../../generated/prisma/client";
import type { AlternatifSaw, KriteriaSaw } from "./saw.core";
import { urutkanDenganPeringkat } from "./peringkat";

// inti dari perhitungan topsis
// 1 matriks keputusan -> 2 normalisasi vektor -> 3 normalisasi terbobot -> 4 solusi ideal
// memakai decimal agar bebas galat pembulatan desimal biner.
const D = Prisma.Decimal;
const BULAT = Prisma.Decimal.ROUND_HALF_UP;
const bulat = (x: Prisma.Decimal, digit = 6) => x.toDecimalPlaces(14).toDecimalPlaces(digit, BULAT).toNumber();

type Angka = Record<string, number>;

export type BarisTopsis = {
  peringkat: number;
  alternatifId: number;
  namaBarang: string;
  skor: Angka;
  normalisasi: Angka;
  terbobot: Angka;
  kuadratSelisihPositif: Angka;
  kuadratSelisihNegatif: Angka;
  jarakPositif: number;
  jarakNegatif: number;
  totalJarak: number;
  nilaiV: number;
};

export function hitungTopsis(kriteria: KriteriaSaw[], alternatif: AlternatifSaw[]) {
  // langkah 2: panjang vektor tiap kriteria, Lj = akar(jumlah x kuadrat).
  const panjang = new Map<string, Prisma.Decimal>();
  for (const k of kriteria) {
    const jumlahKuadrat = alternatif.reduce((t, a) => t.add(new D(a.skor[k.kode]).pow(2)), new D(0));
    panjang.set(k.kode, jumlahKuadrat.sqrt());
  }

  // langkah 2 dan 3: r = x / Lj, lalu y = bobot x r.
  const matriks = alternatif.map((a) => {
    const r = new Map<string, Prisma.Decimal>();
    const y = new Map<string, Prisma.Decimal>();
    for (const k of kriteria) {
      const nilaiR = new D(a.skor[k.kode]).div(panjang.get(k.kode)!);
      r.set(k.kode, nilaiR);
      y.set(k.kode, nilaiR.mul(k.bobot));
    }
    return { a, r, y };
  });

  // langkah 4: solusi ideal positif (terbaik) dan negatif (terburuk) per kriteria.
  const positif = new Map<string, Prisma.Decimal>();
  const negatif = new Map<string, Prisma.Decimal>();
  for (const k of kriteria) {
    const kolom = matriks.map((m) => m.y.get(k.kode)!);
    const terbesar = D.max(...kolom);
    const terkecil = D.min(...kolom);
    positif.set(k.kode, k.atribut === "BENEFIT" ? terbesar : terkecil);
    negatif.set(k.kode, k.atribut === "BENEFIT" ? terkecil : terbesar);
  }

  // langkah 5 dan 6: kuadrat selisih, jarak D+ dan D-, nilai preferensi V = D- / (D+ + D-).
  const baris = matriks.map(({ a, r, y }) => {
    const normalisasi: Angka = {};
    const terbobot: Angka = {};
    const kuadratPositif: Angka = {};
    const kuadratNegatif: Angka = {};
    let jumlahPositif = new D(0);
    let jumlahNegatif = new D(0);

    for (const k of kriteria) {
      const yj = y.get(k.kode)!;
      const kp = yj.sub(positif.get(k.kode)!).pow(2);
      const kn = yj.sub(negatif.get(k.kode)!).pow(2);
      jumlahPositif = jumlahPositif.add(kp);
      jumlahNegatif = jumlahNegatif.add(kn);
      normalisasi[k.kode] = bulat(r.get(k.kode)!);
      terbobot[k.kode] = bulat(yj);
      kuadratPositif[k.kode] = bulat(kp, 8);
      kuadratNegatif[k.kode] = bulat(kn, 8);
    }

    const dPositif = jumlahPositif.sqrt();
    const dNegatif = jumlahNegatif.sqrt();
    const total = dPositif.add(dNegatif);
    // bila semua alternatif identik (D+ = D- = 0) tidak ada pembeda; nilai tengah 0,5 dipakai.
    const nilaiV = total.isZero() ? new D(0.5) : dNegatif.div(total);

    return {
      alternatifId: a.alternatifId,
      namaBarang: a.namaBarang,
      skor: a.skor,
      normalisasi,
      terbobot,
      kuadratSelisihPositif: kuadratPositif,
      kuadratSelisihNegatif: kuadratNegatif,
      jarakPositif: bulat(dPositif),
      jarakNegatif: bulat(dNegatif),
      totalJarak: bulat(total),
      nilaiV: bulat(nilaiV),
    };
  });

  const hasil: BarisTopsis[] = urutkanDenganPeringkat(baris);

  const keAngka = (peta: Map<string, Prisma.Decimal>): Angka =>
    Object.fromEntries([...peta].map(([kode, nilai]) => [kode, bulat(nilai)]));

  return {
    pembagi: keAngka(panjang),
    solusiIdeal: { positif: keAngka(positif), negatif: keAngka(negatif) },
    hasil,
  };
}