import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import { buildMeta, toSkipTake } from "../utils/pagination";
import type { BuatPeriodeInput, DaftarPeriodeQuery, UbahPeriodeInput } from "../schema/periode.schema";

type PeriodeDb = {
  id: number;
  nama: string;
  tanggalMulai: Date;
  tanggalSelesai: Date;
  status: "BUKA" | "TUTUP";
  createdAt: Date;
  updatedAt: Date;
};

// Kolom tanggal saja dikirim sebagai "YYYY-MM-DD".
const tglKeString = (d: Date) => d.toISOString().slice(0, 10);
const stringKeTgl = (s: string) => new Date(`${s}T00:00:00.000Z`);

function format(p: PeriodeDb) {
  return { ...p, tanggalMulai: tglKeString(p.tanggalMulai), tanggalSelesai: tglKeString(p.tanggalSelesai) };
}

export async function daftar(query: DaftarPeriodeQuery) {
  const where = query.status ? { status: query.status } : {};
  const [data, total] = await Promise.all([
    prisma.periode.findMany({ where, orderBy: { tanggalMulai: "desc" }, ...toSkipTake(query) }),
    prisma.periode.count({ where }),
  ]);
  return { data: data.map(format), meta: buildMeta(query, total) };
}

async function ambil(id: number) {
  const periode = await prisma.periode.findUnique({ where: { id } });
  if (!periode) throw AppError.notFound("Periode tidak ditemukan");
  return periode;
}

export async function detail(id: number) {
  return format(await ambil(id));
}

export async function buat(input: BuatPeriodeInput) {
  const periode = await prisma.periode.create({
    data: {
      nama: input.nama,
      tanggalMulai: stringKeTgl(input.tanggalMulai),
      tanggalSelesai: stringKeTgl(input.tanggalSelesai),
      status: input.status,
    },
  });
  return format(periode);
}

export async function ubah(id: number, input: UbahPeriodeInput) {
  const lama = await ambil(id);

  // Cek urutan tanggal dengan menggabungkan nilai baru dan nilai lama.
  const mulai = input.tanggalMulai ?? tglKeString(lama.tanggalMulai);
  const selesai = input.tanggalSelesai ?? tglKeString(lama.tanggalSelesai);
  if (selesai < mulai) {
    throw AppError.validation([{ field: "tanggalSelesai", message: "tanggalSelesai tidak boleh sebelum tanggalMulai" }]);
  }

  const periode = await prisma.periode.update({
    where: { id },
    data: {
      ...(input.nama !== undefined && { Snama: input.nama }),
      ...(input.tanggalMulai !== undefined && { tanggalMulai: stringKeTgl(input.tanggalMulai) }),
      ...(input.tanggalSelesai !== undefined && { tanggalSelesai: stringKeTgl(input.tanggalSelesai) }),
      ...(input.status !== undefined && { status: input.status }),
    },
  });
  return format(periode);
}

export async function hapus(id: number) {
  await ambil(id);
  const [jumlahAlternatif, jumlahEksekusi] = await Promise.all([
    prisma.alternatif.count({ where: { periodeId: id } }),
    prisma.eksekusiSaw.count({ where: { periodeId: id } }),
  ]);
  if (jumlahAlternatif > 0 || jumlahEksekusi > 0) {
    throw AppError.conflict(
      "Periode tidak dapat dihapus karena sudah memiliki pengajuan atau hasil perhitungan",
      "DATA_DIPAKAI",
    );
  }
  await prisma.periode.delete({ where: { id } });
}