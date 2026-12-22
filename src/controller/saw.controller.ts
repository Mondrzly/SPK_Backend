import type { Request, Response } from "express";
import * as sawService from "../service/saw.service";
import { parseIdParam } from "../middlewares/validate";
import { sendCreated, sendNoContent, sendSuccess } from "../utils/response";
import type { DaftarEksekusiQuery } from "../schema/saw.schema";

export async function sensitivitas(req: Request, res: Response) {
  sendSuccess(res, await sawService.sensitivitas(parseIdParam(req.params.id)));
}

export async function hitung(req: Request, res: Response) {
  sendCreated(res, await sawService.hitung(req.body.periodeId, req.user!));
}

export async function daftar(_req: Request, res: Response) {
  const { data, meta } = await sawService.daftar(res.locals.query as DaftarEksekusiQuery);
  sendSuccess(res, data, meta);
}

export async function detail(req: Request, res: Response) {
  sendSuccess(res, await sawService.detail(parseIdParam(req.params.id)));
}

export async function ranking(req: Request, res: Response) {
  sendSuccess(res, await sawService.ranking(parseIdParam(req.params.id)));
}

export async function hapus(req: Request, res: Response) {
  await sawService.hapus(parseIdParam(req.params.id));
  sendNoContent(res);
}