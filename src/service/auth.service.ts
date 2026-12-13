import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";
import type { LoginInput, UbahPasswordInput } from "../schema/auth.schema";

// Mempersulit orang lain untuk menebak email yang terdaftar
const DUMMY_HASH = bcrypt.hashSync("password-pura-pura", 10);

const userPublik = {
  id: true,
  nama: true,
  email: true,
  role: true,
  aktif: true,
} as const;

export async function login({ email, password }: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const cocok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !cocok) {
    throw AppError.unauthenticated("Email atau password salah");
  }
  if (!user.aktif) {
    throw AppError.unauthenticated("Akun Anda sudah dinonaktifkan. Hubungi admin");
  }

  const token = jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, nama: user.nama, email: user.email, role: user.role },
  };
}

export async function profil(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userPublik });
  if (!user) throw AppError.notFound("User tidak ditemukan");
  return user;
}

export async function ubahPassword(userId: number, { passwordLama, passwordBaru }: UbahPasswordInput) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw AppError.notFound("User tidak ditemukan");

  const cocok = await bcrypt.compare(passwordLama, user.passwordHash);
  if (!cocok) {
    throw AppError.validation([{ field: "passwordLama", message: "Password lama salah" }]);
  }
  if (passwordLama === passwordBaru) {
    throw AppError.validation([{ field: "passwordBaru", message: "Password baru harus berbeda dari password lama" }]);
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(passwordBaru, 10) },
  });
}