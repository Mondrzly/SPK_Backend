import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import { buildMeta, toSkipTake } from "../utils/pagination";
import { cocokkanRentang } from "../utils/rentang";
import type {
  BuatAlternatifInput,
  DaftarAlternatifQuery,
  UbahAlternatifInput,
  VerifikasiInput,
} from "../schema/alternatif.schema";

type Pengguna = { id: number; role: "ADMIN" | "KEPALA_LAB" | "KAPRODI" };

const num = (v: { toString(): string } | null) => (v === null ? null : Number(v.toString()));

const includeAlt = {
  periode: { select: { id: true, nama: true } },
  pengusul: { select: { id: true, nama: true } },
  verifikator: { select: { id: true, nama: true } },
  _count: { select: { penilaian: true } },
} satisfies Prisma.AlternatifInclude;

type AlternatifDb = Prisma.AlternatifGetPayload<{ include: typeof includeAlt }>;

export const kelengkapan = (terisi: number, total: number) => ({ terisi, total, lengkap: total > 0 && terisi >= total });

function format(a: AlternatifDb, totalKriteria: number) {
  const hargaSatuan = Number(a.hargaSatuan.toString());
  return {
    id: a.id,
    periodeId: a.periodeId,
    periode: a.periode,
    pengusul: a.pengusul,
    verifikator: a.verifikator,
    namaBarang: a.namaBarang,
    jenis: a.jenis,
    spesifikasi: a.spesifikasi,
    jumlah: a.jumlah,
    satuan: a.satuan,
    hargaSatuan,
    jumlahPengguna: a.jumlahPengguna,
    alasan: a.alasan,
    status: a.status,
    diverifikasiPada: a.diverifikasiPada,
    catatanVerifikasi: a.catatanVerifikasi,
    totalBiaya: hargaSatuan * a.jumlah,
    kelengkapan: kelengkapan(a._count.penilaian, totalKriteria),
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

// Baca 

export async function daftar(query: DaftarAlternatifQuery) {
  const where: Prisma.AlternatifWhereInput = {
    ...(query.periodeId && { periodeId: query.periodeId }),
    ...(query.status && { status: query.status }),
    ...(query.jenis && { jenis: query.jenis }),
    ...(query.q && { namaBarang: { contains: query.q, mode: "insensitive" } }),
  };
  const [rows, total, totalKriteria] = await Promise.all([
    prisma.alternatif.findMany({
      where,
      include: includeAlt,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...toSkipTake(query),
    }),
    prisma.alternatif.count({ where }),
    prisma.kriteria.count(),
  ]);
  return { data: rows.map((r) => format(r, totalKriteria)), meta: buildMeta(query, total) };
}

export async function detail(id: number) {
  const [row, totalKriteria] = await Promise.all([
    prisma.alternatif.findUnique({ where: { id }, include: includeAlt }),
    prisma.kriteria.count(),
  ]);
  if (!row) throw AppError.notFound("Alternatif tidak ditemukan");
  return format(row, totalKriteria);
}

// Penilaian Otomatis (C5 dan C6)

// Hitung ulang dan simpan otomatis nilai kriteria Biaya dan Pengguna berdasarkan data terbaru alternatif.
// (jumlah pengguna) dengan mencocokkan nilainya ke rentang subkriteria.
async function sinkronOtomatis(
  tx: Prisma.TransactionClient,
  alt: { id: number; hargaSatuan: number; jumlah: number; jumlahPengguna: number },
) {
  const kriteria = await tx.kriteria.findMany({
    where: { sumberNilai: { in: ["BIAYA", "PENGGUNA"] } },
    include: { subkriteria: true },
  });

  for (const k of kriteria) {
    const nilai = k.sumberNilai === "BIAYA" ? alt.hargaSatuan * alt.jumlah : alt.jumlahPengguna;
    const sub = cocokkanRentang(
      nilai,
      k.subkriteria.map((s) => ({ ...s, batasMin: num(s.batasMin), batasMax: num(s.batasMax) })),
    );
    if (!sub) {
      throw AppError.businessRule(
        "NILAI_DI_LUAR_RENTANG",
        `Nilai ${nilai.toLocaleString("id-ID")} tidak cocok dengan rentang subkriteria "${k.nama}". Hubungi Admin untuk memeriksa rentang tersebut`,
      );
    }
    await tx.penilaian.upsert({
      where: { alternatifId_kriteriaId: { alternatifId: alt.id, kriteriaId: k.id } },
      update: { subkriteriaId: sub.id, dinilaiOleh: null },
      create: { alternatifId: alt.id, kriteriaId: k.id, subkriteriaId: sub.id },
    });
  }
}

export async function buat(input: BuatAlternatifInput, user: Pengguna) {
  const periode = await prisma.periode.findUnique({ where: { id: input.periodeId } });
  if (!periode) throw AppError.validation([{ field: "periodeId", message: "Periode tidak ditemukan" }]);
  if (periode.status !== "BUKA") {
    throw AppError.businessRule("PERIODE_TUTUP", "Periode sudah ditutup; pengajuan baru tidak dapat ditambahkan");
  }

  let pengusulId = user.id;
  if (input.pengusulId !== undefined && input.pengusulId !== user.id) {
    if (user.role !== "ADMIN") {
      throw AppError.forbidden("Hanya Admin yang dapat membuat pengajuan atas nama pengguna lain");
    }
    const target = await prisma.user.findUnique({ where: { id: input.pengusulId } });
    if (!target || !target.aktif || target.role !== "KEPALA_LAB") {
      throw AppError.validation([{ field: "pengusulId", message: "Harus berupa user Kepala Lab yang aktif" }]);
    }
    pengusulId = target.id;
  }

  const { pengusulId: _abaikan, ...data } = input;
  const id = await prisma.$transaction(async (tx) => {
    const alt = await tx.alternatif.create({ data: { ...data, pengusulId } });
    await sinkronOtomatis(tx, {
      id: alt.id,
      hargaSatuan: input.hargaSatuan,
      jumlah: input.jumlah,
      jumlahPengguna: input.jumlahPengguna,
    });
    return alt.id;
  });
  return detail(id);
}

type UntukCek = { id: number; pengusulId: number; status: "MENUNGGU" | "DISETUJUI" | "DITOLAK"; periode: { status: "BUKA" | "TUTUP" } };

// Aturan siapa boleh mengubah/menghapus pengajuan.
async function cekBolehUbah(alt: UntukCek, user: Pengguna) {
  if (user.role === "ADMIN") {
    const dipakai = await prisma.hasilSaw.count({ where: { alternatifId: alt.id } });
    if (dipakai > 0) {
      throw AppError.conflict(
        "Alternatif sudah tercantum di hasil perhitungan SAW sehingga tidak dapat diubah atau dihapus",
        "DATA_DIPAKAI",
      );
    }
    return;
  }
  if (alt.pengusulId !== user.id) throw AppError.forbidden("Anda hanya dapat mengubah pengajuan milik Anda sendiri");
  if (alt.status !== "MENUNGGU") {
    throw AppError.businessRule("STATUS_TIDAK_VALID", "Pengajuan yang sudah diverifikasi tidak dapat diubah atau dihapus");
  }
  if (alt.periode.status !== "BUKA") {
    throw AppError.businessRule("PERIODE_TUTUP", "Periode sudah ditutup; pengajuan tidak dapat diubah");
  }
}

async function ambilUntukCek(id: number) {
  const alt = await prisma.alternatif.findUnique({ where: { id }, include: { periode: { select: { status: true } } } });
  if (!alt) throw AppError.notFound("Alternatif tidak ditemukan");
  return alt;
}

export async function ubah(id: number, input: UbahAlternatifInput, user: Pengguna) {
  const alt = await ambilUntukCek(id);
  await cekBolehUbah(alt, user);

  await prisma.$transaction(async (tx) => {
    await tx.alternatif.update({ where: { id }, data: input });
    if (input.hargaSatuan !== undefined || input.jumlah !== undefined || input.jumlahPengguna !== undefined) {
      await sinkronOtomatis(tx, {
        id,
        hargaSatuan: input.hargaSatuan ?? Number(alt.hargaSatuan.toString()),
        jumlah: input.jumlah ?? alt.jumlah,
        jumlahPengguna: input.jumlahPengguna ?? alt.jumlahPengguna,
      });
    }
  });
  return detail(id);
}

export async function hapus(id: number, user: Pengguna) {
  const alt = await ambilUntukCek(id);
  await cekBolehUbah(alt, user);
  await prisma.alternatif.delete({ where: { id } }); // penilaian ikut terhapus 
}

export async function verifikasi(id: number, input: VerifikasiInput, user: Pengguna) {
  const alt = await prisma.alternatif.findUnique({ where: { id } });
  if (!alt) throw AppError.notFound("Alternatif tidak ditemukan");
  if (alt.status !== "MENUNGGU") {
    throw AppError.businessRule("STATUS_TIDAK_VALID", `Pengajuan sudah berstatus ${alt.status} dan tidak dapat diverifikasi lagi`);
  }
  await prisma.alternatif.update({
    where: { id },
    data: {
      status: input.status,
      verifikatorId: user.id,
      diverifikasiPada: new Date(),
      catatanVerifikasi: input.catatan ? input.catatan : null,
    },
  });
  return detail(id);
}