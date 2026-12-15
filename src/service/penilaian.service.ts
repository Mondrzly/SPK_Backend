import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import type { SimpanPenilaianInput } from "../schema/alternatif.schema";
import { kelengkapan } from "./alternatif.service";

export async function ambil(alternatifId: number) {
  const alt = await prisma.alternatif.findUnique({ where: { id: alternatifId }, select: { id: true, status: true } });
  if (!alt) throw AppError.notFound("Alternatif tidak ditemukan");

  const [kriteria, rows] = await Promise.all([
    prisma.kriteria.findMany({ orderBy: { urutan: "asc" } }),
    prisma.penilaian.findMany({
      where: { alternatifId },
      include: {
        subkriteria: { select: { id: true, label: true, skor: true } },
        penilai: { select: { id: true, nama: true } },
      },
    }),
  ]);
  const perKriteria = new Map(rows.map((r) => [r.kriteriaId, r]));

  const penilaian = kriteria.map((k) => {
    const r = perKriteria.get(k.id);
    return {
      kriteria: { id: k.id, kode: k.kode, nama: k.nama, atribut: k.atribut, sumberNilai: k.sumberNilai },
      otomatis: k.sumberNilai !== "PILIHAN",
      terisi: r !== undefined,
      subkriteria: r ? r.subkriteria : null,
      skor: r ? r.subkriteria.skor : null,
      catatan: r?.catatan ?? null,
      dinilaiOleh: r?.penilai ?? null,
    };
  });
  const terisi = penilaian.filter((p) => p.terisi).length;
  return { alternatifId: alt.id, status: alt.status, kelengkapan: kelengkapan(terisi, kriteria.length), penilaian };
}

// Simpan penilaian kriteria bersumber PILIHAN (C1–C4). Boleh sebagian yang tidak dikirim tidak diubah.
export async function simpan(alternatifId: number, input: SimpanPenilaianInput, penilaiId: number) {
  const alt = await prisma.alternatif.findUnique({ where: { id: alternatifId }, select: { id: true, status: true } });
  if (!alt) throw AppError.notFound("Alternatif tidak ditemukan");
  if (alt.status !== "DISETUJUI") {
    throw AppError.businessRule("STATUS_TIDAK_VALID", "Penilaian hanya dapat diisi untuk pengajuan yang berstatus DISETUJUI");
  }

  const items = input.penilaian;
  const [kriteria, subkriteria] = await Promise.all([
    prisma.kriteria.findMany({ where: { id: { in: items.map((i) => i.kriteriaId) } } }),
    prisma.subkriteria.findMany({ where: { id: { in: items.map((i) => i.subkriteriaId) } } }),
  ]);
  const kriteriaById = new Map(kriteria.map((k) => [k.id, k]));
  const subById = new Map(subkriteria.map((s) => [s.id, s]));

  for (const item of items) {
    const k = kriteriaById.get(item.kriteriaId);
    if (!k) throw AppError.notFound(`Kriteria dengan id ${item.kriteriaId} tidak ditemukan`);
    if (k.sumberNilai !== "PILIHAN") {
      throw AppError.businessRule("KRITERIA_OTOMATIS", `Kriteria ${k.kode} dinilai otomatis dan tidak dapat diisi manual`);
    }
    const s = subById.get(item.subkriteriaId);
    if (!s) throw AppError.notFound(`Subkriteria dengan id ${item.subkriteriaId} tidak ditemukan`);
    if (s.kriteriaId !== k.id) {
      throw AppError.businessRule("SUBKRITERIA_TIDAK_SESUAI", `Subkriteria ${s.id} bukan milik kriteria ${k.kode}`);
    }
  }

  await prisma.$transaction(
    items.map((item) =>
      prisma.penilaian.upsert({
        where: { alternatifId_kriteriaId: { alternatifId, kriteriaId: item.kriteriaId } },
        update: {
          subkriteriaId: item.subkriteriaId,
          dinilaiOleh: penilaiId,
          ...(item.catatan !== undefined && { catatan: item.catatan }),
        },
        create: {
          alternatifId,
          kriteriaId: item.kriteriaId,
          subkriteriaId: item.subkriteriaId,
          dinilaiOleh: penilaiId,
          catatan: item.catatan ?? null,
        },
      }),
    ),
  );
  return ambil(alternatifId);
}