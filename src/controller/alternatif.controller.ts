import type { Request, Response } from "express";
import * as alternatifService from "../service/alternatif.service";
import * as penilaianService from "../service/penilaian.service";
import { parseIdParam } from "../middlewares/validate";
import { sendCreated, sendNoContent, sendSuccess } from "../utils/response";
import type { DaftarAlternatifQuery } from "../schema/alternatif.schema";

export async function daftar(_req: Request, res: Response) {
  const { data, meta } = await alternatifService.daftar(res.locals.query as DaftarAlternatifQuery);
  sendSuccess(res, data, meta);
}

export async function detail(req: Request, res: Response) {
  sendSuccess(res, await alternatifService.detail(parseIdParam(req.params.id)));
}

export async function buat(req: Request, res: Response) {
  sendCreated(res, await alternatifService.buat(req.body, req.user!));
}

export async function ubah(req: Request, res: Response) {
  sendSuccess(res, await alternatifService.ubah(parseIdParam(req.params.id), req.body, req.user!));
}

export async function hapus(req: Request, res: Response) {
  await alternatifService.hapus(parseIdParam(req.params.id), req.user!);
  sendNoContent(res);
}

export async function verifikasi(req: Request, res: Response) {
  sendSuccess(res, await alternatifService.verifikasi(parseIdParam(req.params.id), req.body, req.user!));
}

export async function ambilPenilaian(req: Request, res: Response) {
  sendSuccess(res, await penilaianService.ambil(parseIdParam(req.params.id)));
}

export async function simpanPenilaian(req: Request, res: Response) {
  sendSuccess(res, await penilaianService.simpan(parseIdParam(req.params.id), req.body, req.user!.id));
}