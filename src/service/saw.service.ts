import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import { buildMeta, toSkipTake } from "../utils/pagination";
import { hitungSaw, type KriteriaSaw } from "./saw.core";
import { hitungTopsis } from "./topsis.core";
import { hitungSensitivitas } from "./sensitivitas.core";
import type { DaftarEksekusiQuery } from "../schema/saw.schema";

export type MetodeHitung = "SAW" | "TOPSIS";
type Pengguna = { id: number };
type Dikecualikan = { alternatifId: number; namaBarang: string; alasan: "BELUM_DIVERIFIKASI" | "DITOLAK" | "PENILAIAN_BELUM_LENGKAP" };
type Angka = Record<string, number>;

const nilai = (v: { toString(): string }) => Number(v.toString());
const URUTAN_METODE: MetodeHitung[] = ["TOPSIS", "SAW"];

// Hitung

// Tanpa `metode`, kedua metode dihitung sekaligus dari data yang sama.
export async function hitung(periodeId: number, metode: MetodeHitung | undefined, user: Pengguna) {
  const periode = await prisma.periode.findUnique({ where: { id: periodeId } });
  if (!periode) throw AppError.validation([{ field: "periodeId", message: "Periode tidak ditemukan" }]);

  const kriteriaDb = await prisma.kriteria.findMany({ orderBy: { urutan: "asc" } });
  const kriteria: KriteriaSaw[] = kriteriaDb.map((k) => ({
    kode: k.kode,
    nama: k.nama,
    atribut: k.atribut,
    bobot: nilai(k.bobot),
  }));

  // Total bobot harus 1,00 (toleransi 0,0001), dihitung dalam bilangan bulat per 10.000.
  const totalBobot = kriteria.reduce((t, k) => t + Math.round(k.bobot * 10000), 0);
  if (kriteria.length === 0 || Math.abs(totalBobot - 10000) > 1) {
    throw AppError.businessRule(
      "BOBOT_TIDAK_VALID",
      `Total bobot kriteria harus 1,00 (saat ini ${(totalBobot / 10000).toFixed(4)}). Perbaiki bobot lebih dulu`,
    );
  }

  const alternatif = await prisma.alternatif.findMany({
    where: { periodeId },
    orderBy: { id: "asc" },
    include: { penilaian: { include: { subkriteria: { select: { skor: true } } } } },
  });

  const layak: { alternatifId: number; namaBarang: string; skor: Angka }[] = [];
  const dikecualikan: Dikecualikan[] = [];

  for (const a of alternatif) {
    if (a.status === "MENUNGGU") {
      dikecualikan.push({ alternatifId: a.id, namaBarang: a.namaBarang, alasan: "BELUM_DIVERIFIKASI" });
      continue;
    }
    if (a.status === "DITOLAK") {
      dikecualikan.push({ alternatifId: a.id, namaBarang: a.namaBarang, alasan: "DITOLAK" });
      continue;
    }
    const perKriteria = new Map(a.penilaian.map((p) => [p.kriteriaId, p.subkriteria.skor]));
    const skor: Angka = {};
    let lengkap = true;
    for (const k of kriteriaDb) {
      const s = perKriteria.get(k.id);
      if (s === undefined) {
        lengkap = false;
        break;
      }
      skor[k.kode] = s;
    }
    if (lengkap) layak.push({ alternatifId: a.id, namaBarang: a.namaBarang, skor });
    else dikecualikan.push({ alternatifId: a.id, namaBarang: a.namaBarang, alasan: "PENILAIAN_BELUM_LENGKAP" });
  }

  if (layak.length < 2) {
    throw AppError.businessRule(
      "ALTERNATIF_KURANG",
      `Perhitungan memerlukan minimal 2 alternatif yang sudah disetujui dan lengkap dinilai (saat ini ${layak.length})`,
    );
  }

  const topsis = !metode || metode === "TOPSIS" ? hitungTopsis(kriteria, layak) : null;
  const saw = !metode || metode === "SAW" ? hitungSaw(kriteria, layak) : null;

  const baris: Prisma.HasilSawUncheckedCreateWithoutEksekusiInput[] = [];
  for (const h of topsis?.hasil ?? []) {
    baris.push({
      alternatifId: h.alternatifId,
      namaBarang: h.namaBarang,
      metode: "TOPSIS",
      skor: h.skor,
      normalisasi: h.normalisasi,
      kontribusi: h.terbobot, // pada TOPSIS kolom ini menyimpan matriks ternormalisasi terbobot (Y)
      nilaiV: h.nilaiV.toFixed(6),
      peringkat: h.peringkat,
      detail: {
        kuadratSelisihPositif: h.kuadratSelisihPositif,
        kuadratSelisihNegatif: h.kuadratSelisihNegatif,
        jarakPositif: h.jarakPositif,
        jarakNegatif: h.jarakNegatif,
        totalJarak: h.totalJarak,
      },
    });
  }
  for (const h of saw?.hasil ?? []) {
    baris.push({
      alternatifId: h.alternatifId,
      namaBarang: h.namaBarang,
      metode: "SAW",
      skor: h.skor,
      normalisasi: h.normalisasi,
      kontribusi: h.kontribusi,
      nilaiV: h.nilaiV.toFixed(6),
      peringkat: h.peringkat,
    });
  }

  const eksekusi = await prisma.eksekusiSaw.create({
    data: {
      periodeId,
      dijalankanOleh: user.id,
      kriteriaSnapshot: kriteria as unknown as Prisma.InputJsonValue,
      minMax: (saw?.minMax ?? {}) as Prisma.InputJsonValue,
      alternatifDikecualikan: dikecualikan as unknown as Prisma.InputJsonValue,
      ...(topsis && { detailTopsis: { pembagi: topsis.pembagi, solusiIdeal: topsis.solusiIdeal } }),
      hasil: { create: baris },
    },
  });
  return detail(eksekusi.id);
}

// Baca

const includeDetail = {
  periode: { select: { id: true, nama: true } },
  pelaksana: { select: { id: true, nama: true } },
  hasil: { orderBy: [{ peringkat: "asc" as const }, { id: "asc" as const }] },
} satisfies Prisma.EksekusiSawInclude;

export async function detail(id: number) {
  const e = await prisma.eksekusiSaw.findUnique({ where: { id }, include: includeDetail });
  if (!e) throw AppError.notFound("Hasil perhitungan tidak ditemukan");

  const barisTopsis = e.hasil.filter((h) => h.metode === "TOPSIS");
  const barisSaw = e.hasil.filter((h) => h.metode === "SAW");
  const dt = (e.detailTopsis ?? {}) as { pembagi?: Angka; solusiIdeal?: { positif: Angka; negatif: Angka } };

  const topsis = barisTopsis.length
    ? {
        pembagi: dt.pembagi ?? {},
        solusiIdeal: dt.solusiIdeal ?? { positif: {}, negatif: {} },
        hasil: barisTopsis.map((h) => ({
          peringkat: h.peringkat,
          alternatifId: h.alternatifId,
          namaBarang: h.namaBarang,
          skor: h.skor,
          normalisasi: h.normalisasi,
          terbobot: h.kontribusi,
          ...((h.detail ?? {}) as Record<string, unknown>),
          nilaiV: nilai(h.nilaiV),
        })),
      }
    : null;

  const saw = barisSaw.length
    ? {
        minMax: e.minMax,
        hasil: barisSaw.map((h) => ({
          peringkat: h.peringkat,
          alternatifId: h.alternatifId,
          namaBarang: h.namaBarang,
          skor: h.skor,
          normalisasi: h.normalisasi,
          kontribusi: h.kontribusi,
          nilaiV: nilai(h.nilaiV),
        })),
      }
    : null;

  // Perbandingan hanya ada bila kedua metode dihitung. selisihPeringkat = peringkat SAW - peringkat TOPSIS
  // (positif: lebih baik di TOPSIS).
  const perbandingan =
    topsis && saw
      ? topsis.hasil.map((t) => {
          const s = barisSaw.find((x) => x.alternatifId === t.alternatifId)!;
          return {
            alternatifId: t.alternatifId,
            namaBarang: t.namaBarang,
            peringkatTopsis: t.peringkat,
            nilaiTopsis: t.nilaiV,
            peringkatSaw: s.peringkat,
            nilaiSaw: nilai(s.nilaiV),
            selisihPeringkat: s.peringkat - t.peringkat,
          };
        })
      : null;

  return {
    id: e.id,
    periodeId: e.periodeId,
    periode: e.periode,
    dijalankanPada: e.dijalankanPada,
    dijalankanOleh: e.pelaksana,
    metode: URUTAN_METODE.filter((m) => (m === "TOPSIS" ? topsis : saw)),
    kriteria: e.kriteriaSnapshot,
    dikecualikan: e.alternatifDikecualikan,
    topsis,
    saw,
    perbandingan,
  };
}

// Tanpa metode yang diminta: TOPSIS bila ada, selain itu SAW.
export function pilihMetode(tersedia: MetodeHitung[], diminta?: MetodeHitung): MetodeHitung {
  if (diminta) {
    if (!tersedia.includes(diminta)) {
      throw AppError.notFound(`Hasil metode ${diminta} tidak tersedia pada perhitungan ini (tersedia: ${tersedia.join(", ")})`);
    }
    return diminta;
  }
  return tersedia.includes("TOPSIS") ? "TOPSIS" : "SAW";
}

async function ambilEksekusiRingan(id: number) {
  const e = await prisma.eksekusiSaw.findUnique({
    where: { id },
    include: {
      periode: { select: { id: true, nama: true } },
      hasil: { orderBy: [{ peringkat: "asc" }, { id: "asc" }] },
    },
  });
  if (!e) throw AppError.notFound("Hasil perhitungan tidak ditemukan");
  const tersedia = URUTAN_METODE.filter((m) => e.hasil.some((h) => h.metode === m));
  return { e, tersedia };
}

export async function ranking(id: number, diminta?: MetodeHitung) {
  const { e, tersedia } = await ambilEksekusiRingan(id);
  const metode = pilihMetode(tersedia, diminta);
  return {
    eksekusiId: e.id,
    metode,
    periode: e.periode,
    dijalankanPada: e.dijalankanPada,
    ranking: e.hasil
      .filter((h) => h.metode === metode)
      .map((h) => ({ peringkat: h.peringkat, alternatifId: h.alternatifId, namaBarang: h.namaBarang, nilaiV: nilai(h.nilaiV) })),
  };
}

export async function daftar(query: DaftarEksekusiQuery) {
  const where: Prisma.EksekusiSawWhereInput = query.periodeId ? { periodeId: query.periodeId } : {};
  const [rows, total] = await Promise.all([
    prisma.eksekusiSaw.findMany({
      where,
      orderBy: [{ dijalankanPada: "desc" }, { id: "desc" }],
      ...toSkipTake(query),
      include: {
        periode: { select: { id: true, nama: true } },
        pelaksana: { select: { id: true, nama: true } },
        _count: { select: { hasil: true } },
        hasil: { where: { peringkat: 1 }, orderBy: { id: "asc" } },
      },
    }),
    prisma.eksekusiSaw.count({ where }),
  ]);

  const data = rows.map((e) => {
    const satuTopsis = e.hasil.find((h) => h.metode === "TOPSIS");
    const satuSaw = e.hasil.find((h) => h.metode === "SAW");
    const metode = URUTAN_METODE.filter((m) => (m === "TOPSIS" ? satuTopsis : satuSaw));
    const ringkas = (h?: (typeof e.hasil)[number]) =>
      h ? { alternatifId: h.alternatifId, namaBarang: h.namaBarang, nilaiV: nilai(h.nilaiV) } : null;
    return {
      id: e.id,
      periodeId: e.periodeId,
      periode: e.periode,
      dijalankanPada: e.dijalankanPada,
      dijalankanOleh: e.pelaksana,
      metode,
      jumlahAlternatif: metode.length > 0 ? e._count.hasil / metode.length : 0,
      jumlahDikecualikan: Array.isArray(e.alternatifDikecualikan) ? e.alternatifDikecualikan.length : 0,
      peringkatSatu: { topsis: ringkas(satuTopsis), saw: ringkas(satuSaw) },
    };
  });
  return { data, meta: buildMeta(query, total) };
}

export async function hapus(id: number) {
  const ada = await prisma.eksekusiSaw.findUnique({ where: { id }, select: { id: true } });
  if (!ada) throw AppError.notFound("Hasil perhitungan tidak ditemukan");
  await prisma.eksekusiSaw.delete({ where: { id } }); // hasil per alternatif ikut terhapus (CASCADE)
}

// sensitifitas

// Dihitung langsung dari data snapshot perhitungan; tidak disimpan ke DB.
export async function sensitivitas(id: number, diminta?: MetodeHitung) {
  const { e, tersedia } = await ambilEksekusiRingan(id);
  const metode = pilihMetode(tersedia, diminta);
  const baris = e.hasil.filter((h) => h.metode === metode);

  const kriteria = e.kriteriaSnapshot as unknown as KriteriaSaw[];
  const alternatif = baris.map((h) => ({
    alternatifId: h.alternatifId,
    namaBarang: h.namaBarang,
    skor: h.skor as unknown as Angka,
  }));
  const dasar = baris.map((h) => ({
    alternatifId: h.alternatifId,
    namaBarang: h.namaBarang,
    peringkat: h.peringkat,
    nilaiV: nilai(h.nilaiV),
  }));

  const hasil = hitungSensitivitas(kriteria, alternatif, dasar, metode === "TOPSIS" ? hitungTopsis : hitungSaw);
  return { eksekusiId: e.id, metode, dasar, ...hasil };
}