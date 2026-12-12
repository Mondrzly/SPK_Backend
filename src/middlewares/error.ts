import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/error";

function fail(res: Response, status: number, code: string, message: string, details?: unknown) {
  const error: Record<string, unknown> = { code, message };
  if (details) error.details = details;
  return res.status(status).json({ success: false, error });
}

export function notFoundHandler(req: Request, res: Response) {
  return fail(res, 404, "NOT_FOUND", `Rute ${req.method} ${req.originalUrl} tidak ditemukan`);
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return fail(res, err.status, err.code, err.message, err.details);
  }

  const e = err as { type?: string; code?: unknown; meta?: unknown };

  // JSON pada body rusak (dari express.json)
  if (e?.type === "entity.parse.failed") {
    return fail(res, 400, "VALIDATION_ERROR", "Format JSON tidak valid");
  }

  // Kesalahan Prisma (kode P....)
  if (typeof e?.code === "string" && /^P\d{4}$/.test(e.code)) {
    if (e.code === "P2002") return fail(res, 409, "CONFLICT", "Data dengan nilai tersebut sudah ada");
    if (e.code === "P2003") return fail(res, 409, "DATA_DIPAKAI", "Data masih dipakai oleh data lain");
    if (e.code === "P2025") return fail(res, 404, "NOT_FOUND", "Data tidak ditemukan");
  }

  console.error(err);
  return fail(res, 500, "INTERNAL_ERROR", "Terjadi kesalahan pada server");
}