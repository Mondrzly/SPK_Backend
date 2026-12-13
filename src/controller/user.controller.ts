import type { Request, Response } from "express";
import * as userService from "../service/user.service";
import { parseIdParam } from "../middlewares/validate";
import { sendCreated, sendSuccess } from "../utils/response";
import type { DaftarUserQuery } from "../schema/user.schema";

export async function daftar(_req: Request, res: Response) {
  const { data, meta } = await userService.daftar(res.locals.query as DaftarUserQuery);
  sendSuccess(res, data, meta);
}

export async function detail(req: Request, res: Response) {
  sendSuccess(res, await userService.detail(parseIdParam(req.params.id)));
}

export async function buat(req: Request, res: Response) {
  sendCreated(res, await userService.buat(req.body));
}

export async function ubah(req: Request, res: Response) {
  const hasil = await userService.ubah(parseIdParam(req.params.id), req.body, req.user!.id);
  sendSuccess(res, hasil);
}

export async function resetPassword(req: Request, res: Response) {
  await userService.resetPassword(parseIdParam(req.params.id), req.body.passwordBaru);
  sendSuccess(res, { message: "Password berhasil direset" });
}