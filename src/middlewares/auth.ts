import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "../../generated/prisma/client";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/error";

// Wajib login: cek token, lalu memuat user terbaru dari database
// agar user yang dinonaktifkan atau diubah role-nya langsung berlaku.
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw AppError.unauthenticated("Token tidak ditemukan. Gunakan header Authorization: Bearer <token>");
  }
  const token = header.slice("Bearer ".length).trim();

  let userId: number;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    userId = Number(payload.sub);
    if (!Number.isInteger(userId)) throw new Error("sub tidak valid");
  } catch {
    throw AppError.unauthenticated("Token tidak valid atau sudah kedaluwarsa");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, nama: true, email: true, role: true, aktif: true },
  });
  if (!user || !user.aktif) {
    throw AppError.unauthenticated("Akun tidak ditemukan atau sudah dinonaktifkan");
  }

  req.user = { id: user.id, nama: user.nama, email: user.email, role: user.role };
  next();
}

// Membatasi akses berdasarkan role dan dipakai setelah autentikasi
export const authorize =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw AppError.unauthenticated();
    if (!roles.includes(req.user.role)) throw AppError.forbidden();
    next();
  };