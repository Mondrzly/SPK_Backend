import type { Request, Response } from "express";
import * as authService from "../service/auth.service";
import { sendSuccess } from "../utils/response";

export async function login(req: Request, res: Response) {
  const hasil = await authService.login(req.body);
  sendSuccess(res, hasil);
}

export async function me(req: Request, res: Response) {
  const user = await authService.profil(req.user!.id);
  sendSuccess(res, user);
}

export async function ubahPassword(req: Request, res: Response) {
  await authService.ubahPassword(req.user!.id, req.body);
  sendSuccess(res, { message: "Password berhasil diubah" });
}