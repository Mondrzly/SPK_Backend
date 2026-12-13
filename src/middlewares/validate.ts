import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";
import { AppError, type ErrorDetail } from "../utils/error";

function toDetails(issues: { path: PropertyKey[]; message: string }[]): ErrorDetail[] {
  return issues.map((i) => ({
    ...(i.path.length > 0 && { field: i.path.map(String).join(".") }),
    message: i.message,
  }));
}

// Validasi body. Hasil yang sudah bersih menggantikan req.body.
export const validateBody =
  <T>(schema: ZodType<T>) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) throw AppError.validation(toDetails(result.error.issues));
    req.body = result.data;
    next();
  };

// Validasi query string. Di Express 5 req.query tidak bisa ditimpa
// jadi hasilnya disimpan di res.locals.query.
export const validateQuery =
  <T>(schema: ZodType<T>) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) throw AppError.validation(toDetails(result.error.issues));
    res.locals.query = result.data;
    next();
  };

// Validasi parameter :id pada URL (bilangan bulat positif).
export const parseIdParam = (value: unknown, nama = "id"): number => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw AppError.validation([{ field: nama, message: "Harus berupa bilangan bulat positif" }]);
  }
  return n;
};