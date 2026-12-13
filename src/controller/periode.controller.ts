import type { Request, Response } from "express";
import * as periodeService from "../service/periode.service";
import { parseIdParam } from "../middlewares/validate";
import { sendCreated, sendNoContent, sendSuccess } from "../utils/response";
import type { DaftarPeriodeQuery } from "../schema/periode.schema";

export async function daftar(_req: Request, res: Response) {
  const { data, meta } = await periodeService.daftar(res.locals.query as DaftarPeriodeQuery);
  sendSuccess(res, data, meta);
}

export async function detail(req: Request, res: Response) {
  sendSuccess(res, await periodeService.detail(parseIdParam(req.params.id)));
}

export async function buat(req: Request, res: Response) {
  sendCreated(res, await periodeService.buat(req.body));
}

export async function ubah(req: Request, res: Response) {
  sendSuccess(res, await periodeService.ubah(parseIdParam(req.params.id), req.body));
}

export async function hapus(req: Request, res: Response) {
  await periodeService.hapus(parseIdParam(req.params.id));
  sendNoContent(res);
}