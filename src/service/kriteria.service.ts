import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import type {
  BuatKriteriaInput,
  BuatSubkriteriaInput,
  UbahBobotInput,
  UbahKriteriaInput,
  UbahSubkriteriaInput,
} from "../schema/kriteria.schema";

// Decimal dari database dikirim sebagai number.
const num = (v: { toString(): string } | null) => (v === null ? null : Number(v.toString()));

const includeSub = { subkriteria: { orderBy: { skor: "desc" as const } } };

type SubDb = {
  id: number;
  kriteriaId: number;
  label: string;
  skor: number;
  batasMin: { toString(): string } | null;
  batasMax: { toString(): string } | null;
  keterangan: string | null;
};

function formatSub(s: SubDb) {
  return {
    id: s.id,
    kriteriaId: s.kriteriaId,
    label: s.label,
    skor: s.skor,
    batasMin: num(s.batasMin),
    batasMax: num(s.batasMax),
    keterangan: s.keterangan,
  };
}

type KriteriaDb = {
  id: number;
  kode: string;
  nama: string;
  atribut: "BENEFIT" | "COST";
  bobot: { toString(): string };
  sumberNilai: "PILIHAN" | "BIAYA" | "PENGGUNA";
  urutan: number;
  subkriteria: SubDb[];
};

function formatKriteria(k: KriteriaDb) {
  return {
    id: k.id,
    kode: k.kode,
    nama: k.nama,
    atribut: k.atribut,
    bobot: num(k.bobot),
    sumberNilai: k.sumberNilai,
    urutan: k.urutan,
    subkriteria: k.subkriteria.map(formatSub),
  };
}

// Kriteria

export async function daftar() {
  const data = await prisma.kriteria.findMany({ orderBy: { urutan: "asc" }, include: includeSub });
  return data.map(formatKriteria);
}

async function ambil(id: number) {
  const k = await prisma.kriteria.findUnique({ where: { id }, include: includeSub });
  if (!k) throw AppError.notFound("Kriteria tidak ditemukan");
  return k;
}

export async function detail(id: number) {
  return formatKriteria(await ambil(id));
}

export async function buat(input: BuatKriteriaInput) {
  const kembar = await prisma.kriteria.findUnique({ where: { kode: input.kode } });
  if (kembar) throw AppError.conflict(`Kode ${input.kode} sudah dipakai kriteria lain`);

  let urutan = input.urutan;
  if (urutan === undefined) {
    const maks = await prisma.kriteria.aggregate({ _max: { urutan: true } });
    urutan = (maks._max.urutan ?? 0) + 1;
  }
  const k = await prisma.kriteria.create({
    data: {
      kode: input.kode,
      nama: input.nama,
      atribut: input.atribut,
      sumberNilai: input.sumberNilai,
      bobot: input.bobot,
      urutan,
    },
    include: includeSub,
  });
  return formatKriteria(k);
}

export async function ubah(id: number, input: UbahKriteriaInput) {
  const lama = await ambil(id);

  // Sumber nilai menentukan isi subkriteria dan cara penilaian, jadi dikunci
  // bila kriteria sudah punya subkriteria atau penilaian.
  if (input.sumberNilai !== undefined && input.sumberNilai !== lama.sumberNilai) {
    const pakai = await prisma.penilaian.count({ where: { kriteriaId: id } });
    if (pakai > 0 || lama.subkriteria.length > 0) {
      throw AppError.conflict(
        "sumberNilai tidak dapat diubah karena kriteria sudah memiliki subkriteria atau penilaian",
        "DATA_DIPAKAI",
      );
    }
  }
  const k = await prisma.kriteria.update({ where: { id }, data: input, include: includeSub });
  return formatKriteria(k);
}

export async function hapus(id: number) {
  await ambil(id);
  const pakai = await prisma.penilaian.count({ where: { kriteriaId: id } });
  if (pakai > 0) {
    throw AppError.conflict("Kriteria tidak dapat dihapus karena sudah dipakai pada penilaian", "DATA_DIPAKAI");
  }
  await prisma.$transaction([
    prisma.subkriteria.deleteMany({ where: { kriteriaId: id } }),
    prisma.kriteria.delete({ where: { id } }),
  ]);
}

// Ubah bobot semua kriteria sekaligus; total harus 1,00 (toleransi 0,0001).
export async function ubahBobot(items: UbahBobotInput) {
  const semua = await prisma.kriteria.findMany({ select: { id: true } });
  const idDb = new Set(semua.map((k) => k.id));
  const idKirim = items.map((i) => i.id);

  if (new Set(idKirim).size !== idKirim.length) {
    throw AppError.businessRule("BOBOT_TIDAK_VALID", "Daftar bobot memuat id kriteria ganda");
  }
  const tidakDikenal = idKirim.filter((i) => !idDb.has(i));
  if (tidakDikenal.length > 0) {
    throw AppError.businessRule("BOBOT_TIDAK_VALID", `Id kriteria tidak dikenal: ${tidakDikenal.join(", ")}`);
  }
  if (idKirim.length !== idDb.size) {
    throw AppError.businessRule("BOBOT_TIDAK_VALID", "Daftar bobot harus memuat semua kriteria tepat satu kali");
  }

  const totalPersepuluhRibu = items.reduce((t, i) => t + Math.round(i.bobot * 10000), 0);
  if (Math.abs(totalPersepuluhRibu - 10000) > 1) {
    throw AppError.businessRule(
      "BOBOT_TIDAK_VALID",
      `Total bobot harus 1,00 (saat ini ${(totalPersepuluhRibu / 10000).toFixed(4)})`,
    );
  }

  await prisma.$transaction(items.map((i) => prisma.kriteria.update({ where: { id: i.id }, data: { bobot: i.bobot } })));
  return daftar();
}

// Sub Kriteria

type Batas = { min: number | null; max: number | null };

// Rentang bersifat inklusif di kedua ujung; null = tak terbatas.
function bertumpuk(a: Batas, b: Batas) {
  const aMinLeBMax = a.min === null || b.max === null || a.min <= b.max;
  const bMinLeAMax = b.min === null || a.max === null || b.min <= a.max;
  return aMinLeBMax && bMinLeAMax;
}

// Aturan yang sama untuk tambah dan ubah; `sendiri` = id subkriteria yang sedang diubah.
async function validasiSub(
  kriteria: { id: number; sumberNilai: "PILIHAN" | "BIAYA" | "PENGGUNA" },
  nilai: { skor: number; batasMin: number | null; batasMax: number | null },
  sendiri?: number,
) {
  const lain = await prisma.subkriteria.findMany({
    where: { kriteriaId: kriteria.id, ...(sendiri && { id: { not: sendiri } }) },
  });

  if (lain.some((s) => s.skor === nilai.skor)) {
    throw AppError.conflict(`Skor ${nilai.skor} sudah dipakai subkriteria lain pada kriteria ini`);
  }

  const adaBatas = nilai.batasMin !== null || nilai.batasMax !== null;
  if (kriteria.sumberNilai === "PILIHAN") {
    if (adaBatas) {
      throw AppError.validation([
        { field: "batasMin", message: "batasMin/batasMax hanya untuk kriteria bersumber BIAYA atau PENGGUNA" },
      ]);
    }
    return;
  }

  if (!adaBatas) {
    throw AppError.validation([
      { field: "batasMin", message: "Salah satu dari batasMin atau batasMax wajib diisi untuk kriteria ini" },
    ]);
  }
  if (nilai.batasMin !== null && nilai.batasMax !== null && nilai.batasMin > nilai.batasMax) {
    throw AppError.validation([{ field: "batasMax", message: "batasMax tidak boleh lebih kecil dari batasMin" }]);
  }

  const baru: Batas = { min: nilai.batasMin, max: nilai.batasMax };
  const bentrok = lain.find((s) => bertumpuk(baru, { min: num(s.batasMin), max: num(s.batasMax) }));
  if (bentrok) {
    throw AppError.businessRule("RENTANG_TUMPANG_TINDIH", `Rentang tumpang tindih dengan subkriteria "${bentrok.label}"`);
  }
}

export async function buatSub(kriteriaId: number, input: BuatSubkriteriaInput) {
  const kriteria = await ambil(kriteriaId);
  const nilai = { skor: input.skor, batasMin: input.batasMin ?? null, batasMax: input.batasMax ?? null };
  await validasiSub(kriteria, nilai);

  const s = await prisma.subkriteria.create({
    data: {
      kriteriaId,
      label: input.label,
      skor: nilai.skor,
      batasMin: nilai.batasMin,
      batasMax: nilai.batasMax,
      keterangan: input.keterangan ?? null,
    },
  });
  return formatSub(s);
}

export async function ubahSub(id: number, input: UbahSubkriteriaInput) {
  const lama = await prisma.subkriteria.findUnique({ where: { id }, include: { kriteria: true } });
  if (!lama) throw AppError.notFound("Subkriteria tidak ditemukan");

  // Gabungkan nilai baru dengan nilai lama, lalu validasi hasil akhirnya.
  const nilai = {
    skor: input.skor ?? lama.skor,
    batasMin: input.batasMin !== undefined ? input.batasMin : num(lama.batasMin),
    batasMax: input.batasMax !== undefined ? input.batasMax : num(lama.batasMax),
  };
  await validasiSub(lama.kriteria, nilai, id);

  const s = await prisma.subkriteria.update({
    where: { id },
    data: {
      ...(input.label !== undefined && { label: input.label }),
      skor: nilai.skor,
      batasMin: nilai.batasMin,
      batasMax: nilai.batasMax,
      ...(input.keterangan !== undefined && { keterangan: input.keterangan }),
    },
  });
  return formatSub(s);
}

export async function hapusSub(id: number) {
  const ada = await prisma.subkriteria.findUnique({ where: { id } });
  if (!ada) throw AppError.notFound("Subkriteria tidak ditemukan");
  const pakai = await prisma.penilaian.count({ where: { subkriteriaId: id } });
  if (pakai > 0) {
    throw AppError.conflict("Subkriteria tidak dapat dihapus karena sudah dipakai pada penilaian", "DATA_DIPAKAI");
  }
  await prisma.subkriteria.delete({ where: { id } });
}