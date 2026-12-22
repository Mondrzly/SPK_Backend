import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import { buildMeta, toSkipTake } from "../utils/pagination";
import { hitungSaw, type KriteriaSaw } from "./saw.core";
import { hitungSensitivitas } from "./sensitivitas.core";
import type { DaftarEksekusiQuery } from "../schema/saw.schema";

type Pengguna = { id: number };
type Dikecualikan = { alternatifId: number; namaBarang: string; alasan: "BELUM_DIVERIFIKASI" | "DITOLAK" | "PENILAIAN_BELUM_LENGKAP" };

const nilai = (v: { toString(): string }) => Number(v.toString());

// Hitung

export async function hitung(periodeId: number, user: Pengguna) {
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

  const layak: { alternatifId: number; namaBarang: string; skor: Record<string, number> }[] = [];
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
    const skor: Record<string, number> = {};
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

  const { minMax, hasil } = hitungSaw(kriteria, layak);

  const eksekusi = await prisma.eksekusiSaw.create({
    data: {
      periodeId,
      dijalankanOleh: user.id,
      kriteriaSnapshot: kriteria as unknown as Prisma.InputJsonValue,
      minMax: minMax as Prisma.InputJsonValue,
      alternatifDikecualikan: dikecualikan as unknown as Prisma.InputJsonValue,
      hasil: {
        create: hasil.map((h) => ({
          alternatifId: h.alternatifId,
          namaBarang: h.namaBarang,
          skor: h.skor,
          normalisasi: h.normalisasi,
          kontribusi: h.kontribusi,
          nilaiV: h.nilaiV.toFixed(4),
          peringkat: h.peringkat,
        })),
      },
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
  return {
    id: e.id,
    periodeId: e.periodeId,
    periode: e.periode,
    dijalankanPada: e.dijalankanPada,
    dijalankanOleh: e.pelaksana,
    kriteria: e.kriteriaSnapshot,
    minMax: e.minMax,
    hasil: e.hasil.map((h) => ({
      peringkat: h.peringkat,
      alternatifId: h.alternatifId,
      namaBarang: h.namaBarang,
      skor: h.skor,
      normalisasi: h.normalisasi,
      kontribusi: h.kontribusi,
      nilaiV: nilai(h.nilaiV),
    })),
    dikecualikan: e.alternatifDikecualikan,
  };
}

export async function ranking(id: number) {
  const e = await prisma.eksekusiSaw.findUnique({
    where: { id },
    include: { periode: { select: { id: true, nama: true } }, hasil: { orderBy: [{ peringkat: "asc" }, { id: "asc" }] } },
  });
  if (!e) throw AppError.notFound("Hasil perhitungan tidak ditemukan");
  return {
    eksekusiId: e.id,
    periode: e.periode,
    dijalankanPada: e.dijalankanPada,
    ranking: e.hasil.map((h) => ({
      peringkat: h.peringkat,
      alternatifId: h.alternatifId,
      namaBarang: h.namaBarang,
      nilaiV: nilai(h.nilaiV),
    })),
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
        hasil: { where: { peringkat: 1 }, orderBy: { id: "asc" }, take: 1 },
      },
    }),
    prisma.eksekusiSaw.count({ where }),
  ]);
  const data = rows.map((e) => ({
    id: e.id,
    periodeId: e.periodeId,
    periode: e.periode,
    dijalankanPada: e.dijalankanPada,
    dijalankanOleh: e.pelaksana,
    jumlahAlternatif: e._count.hasil,
    jumlahDikecualikan: Array.isArray(e.alternatifDikecualikan) ? e.alternatifDikecualikan.length : 0,
    peringkatSatu: e.hasil[0]
      ? { alternatifId: e.hasil[0].alternatifId, namaBarang: e.hasil[0].namaBarang, nilaiV: nilai(e.hasil[0].nilaiV) }
      : null,
  }));
  return { data, meta: buildMeta(query, total) };
}

export async function hapus(id: number) {
  const ada = await prisma.eksekusiSaw.findUnique({ where: { id }, select: { id: true } });
  if (!ada) throw AppError.notFound("Hasil perhitungan tidak ditemukan");
  await prisma.eksekusiSaw.delete({ where: { id } }); // hasil per alternatif ikut terhapus (CASCADE)
}

// Sensitivitas

// Dihitung langsung di memori data dan hasilnya tidak disimpan di database
export async function sensitivitas(id: number) {
  const e = await prisma.eksekusiSaw.findUnique({
    where: { id },
    include: { hasil: { orderBy: [{ peringkat: "asc" }, { id: "asc" }] } },
  });
  if (!e) throw AppError.notFound("Hasil perhitungan tidak ditemukan");

  const kriteria = e.kriteriaSnapshot as unknown as KriteriaSaw[];
  const alternatif = e.hasil.map((h) => ({
    alternatifId: h.alternatifId,
    namaBarang: h.namaBarang,
    skor: h.skor as unknown as Record<string, number>,
  }));
  const dasar = e.hasil.map((h) => ({
    alternatifId: h.alternatifId,
    namaBarang: h.namaBarang,
    peringkat: h.peringkat,
    nilaiV: nilai(h.nilaiV),
  }));

  return { eksekusiId: e.id, dasar, ...hitungSensitivitas(kriteria, alternatif, dasar) };
}