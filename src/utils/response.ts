import type { Response } from "express";

export type PageMeta = { page: number; limit: number; total: number; totalPages: number };

export function sendSuccess<T>(res: Response, data: T, meta?: PageMeta, status = 200) {
  const body: { success: true; data: T; meta?: PageMeta } = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function sendCreated<T>(res: Response, data: T) {
  return sendSuccess(res, data, undefined, 201);
}

export function sendNoContent(res: Response) {
  return res.status(204).send();
}