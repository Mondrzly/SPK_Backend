import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import { buildMeta, toSkipTake } from "../utils/pagination";
import type { BuatUserInput, DaftarUserQuery, UbahUserInput } from "../schema/user.schema";

const select = {
  id: true,
  nama: true,
  email: true,
  role: true,
  aktif: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function daftar(query: DaftarUserQuery) {
  const where = {
    ...(query.role && { role: query.role }),
    ...(query.aktif !== undefined && { aktif: query.aktif }),
    ...(query.q && {
      OR: [
        { nama: { contains: query.q, mode: "insensitive" as const } },
        { email: { contains: query.q, mode: "insensitive" as const } },
      ],
    }),
  };
  const [data, total] = await Promise.all([
    prisma.user.findMany({ where, select, orderBy: { id: "asc" }, ...toSkipTake(query) }),
    prisma.user.count({ where }),
  ]);
  return { data, meta: buildMeta(query, total) };
}

export async function detail(id: number) {
  const user = await prisma.user.findUnique({ where: { id }, select });
  if (!user) throw AppError.notFound("User tidak ditemukan");
  return user;
}

export async function buat(input: BuatUserInput) {
  const { password, ...data } = input;
  return prisma.user.create({
    data: { ...data, passwordHash: await bcrypt.hash(password, 10) },
    select,
  });
}

export async function ubah(id: number, input: UbahUserInput, adminId: number) {
  await detail(id); // 404 bila tidak ada

  // Admin tidak boleh mengunci dirinya sendiri.
  if (id === adminId) {
    if (input.aktif === false) {
      throw AppError.businessRule("TIDAK_BOLEH_UBAH_DIRI", "Anda tidak dapat menonaktifkan akun Anda sendiri");
    }
    if (input.role !== undefined && input.role !== "ADMIN") {
      throw AppError.businessRule("TIDAK_BOLEH_UBAH_DIRI", "Anda tidak dapat mengubah role akun Anda sendiri");
    }
  }
  return prisma.user.update({ where: { id }, data: input, select });
}

export async function resetPassword(id: number, passwordBaru: string) {
  await detail(id);
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(passwordBaru, 10) },
  });
}