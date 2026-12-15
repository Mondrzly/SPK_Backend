import type { Request, Response } from "express";
import * as service from "../service/kriteria.service";
import { parseIdParam } from "../middlewares/validate";
import { sendCreated, sendNoContent, sendSuccess } from "../utils/response";

export async function daftar(_req: Request, res: Response) {
  sendSuccess(res, await service.daftar());
}

export async function detail(req: Request, res: Response) {
  sendSuccess(res, await service.detail(parseIdParam(req.params.id)));
}

export async function buat(req: Request, res: Response) {
  sendCreated(res, await service.buat(req.body));
}

export async function ubah(req: Request, res: Response) {
  sendSuccess(res, await service.ubah(parseIdParam(req.params.id), req.body));
}

export async function hapus(req: Request, res: Response) {
  await service.hapus(parseIdParam(req.params.id));
  sendNoContent(res);
}

export async function ubahBobot(req: Request, res: Response) {
  sendSuccess(res, await service.ubahBobot(req.body));
}

export async function buatSub(req: Request, res: Response) {
  sendCreated(res, await service.buatSub(parseIdParam(req.params.kriteriaId, "kriteriaId"), req.body));
}

export async function ubahSub(req: Request, res: Response) {
  sendSuccess(res, await service.ubahSub(parseIdParam(req.params.id), req.body));
}

export async function hapusSub(req: Request, res: Response) {
  await service.hapusSub(parseIdParam(req.params.id));
  sendNoContent(res);
}