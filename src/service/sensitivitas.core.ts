import { hitungSaw, type AlternatifSaw, type KriteriaSaw } from "./saw.core";

// Uji sensitivitas bobot (fungsi murni): bobot satu kriteria dinaikkan/diturunkan 20% (relatif),
// bobot lain diskalakan proporsional agar total tetap 1, ditambah skenario bobot sama rata.
const FAKTOR = 0.2;
const bulat12 = (x: number) => Number(x.toFixed(12));

function skenarioBobot(kriteria: KriteriaSaw[], j: number, faktor: number): number[] {
  const w = kriteria.map((k) => k.bobot);
  const baru = Math.min(1, w[j] * faktor);
  const sisaLama = 1 - w[j];
  const sisaBaru = 1 - baru;
  return w.map((x, i) => (i === j ? baru : sisaLama > 0 ? (x * sisaBaru) / sisaLama : 0));
}

// Penghitung peringkat yang dapat dipakai uji sensitivitas (hitung saw atau hitung topsis).
export type Penghitung = (
  kriteria: KriteriaSaw[],
  alternatif: AlternatifSaw[],
) => { hasil: { alternatifId: number; namaBarang: string; peringkat: number; nilaiV: number }[] };

export type DasarPeringkat = { alternatifId: number; namaBarang: string; peringkat: number; nilaiV: number };

export function hitungSensitivitas(
  kriteria: KriteriaSaw[],
  alternatif: AlternatifSaw[],
  dasar: DasarPeringkat[],
  hitung: Penghitung = hitungSaw,
) {
  const peringkatDasar = new Map(dasar.map((d) => [d.alternatifId, d.peringkat]));
  const idSatuDasar = new Set(dasar.filter((d) => d.peringkat === 1).map((d) => d.alternatifId));

  const daftar: { nama: string; bobot: number[] }[] = [];
  kriteria.forEach((k, j) => {
    daftar.push({ nama: `${k.kode} +20%`, bobot: skenarioBobot(kriteria, j, 1 + FAKTOR) });
    daftar.push({ nama: `${k.kode} -20%`, bobot: skenarioBobot(kriteria, j, 1 - FAKTOR) });
  });
  daftar.push({ nama: "Bobot sama rata", bobot: kriteria.map(() => 1 / kriteria.length) });

  const skenario = daftar.map((s) => {
    const kr = kriteria.map((k, i) => ({ ...k, bobot: bulat12(s.bobot[i]) }));
    const { hasil } = hitung(kr, alternatif);
    const idSatu = new Set(hasil.filter((h) => h.peringkat === 1).map((h) => h.alternatifId));
    const peringkatSatuBerubah = idSatu.size !== idSatuDasar.size || [...idSatu].some((id) => !idSatuDasar.has(id));
    return {
      skenario: s.nama,
      bobot: Object.fromEntries(kr.map((k) => [k.kode, Number(k.bobot.toFixed(4))])),
      ranking: hasil.map((h) => ({
        alternatifId: h.alternatifId,
        namaBarang: h.namaBarang,
        peringkat: h.peringkat,
        nilaiV: h.nilaiV,
        // positif = naik peringkat dibanding perhitungan dasar
        selisihPeringkat: (peringkatDasar.get(h.alternatifId) ?? h.peringkat) - h.peringkat,
      })),
      peringkatSatuBerubah,
    };
  });

  const ringkasanAlternatif = dasar.map((d) => {
    const semua = skenario.map((s) => s.ranking.find((r) => r.alternatifId === d.alternatifId)?.peringkat ?? d.peringkat);
    return {
      alternatifId: d.alternatifId,
      namaBarang: d.namaBarang,
      peringkatDasar: d.peringkat,
      peringkatTerbaik: Math.min(d.peringkat, ...semua),
      peringkatTerburuk: Math.max(d.peringkat, ...semua),
    };
  });
  const jumlahBerubah = skenario.filter((s) => s.peringkatSatuBerubah).length;

  return {
    skenario,
    ringkasan: {
      jumlahSkenario: skenario.length,
      jumlahPeringkatSatuBerubah: jumlahBerubah,
      peringkatSatuStabil: jumlahBerubah === 0,
      alternatif: ringkasanAlternatif,
    },
  };
}