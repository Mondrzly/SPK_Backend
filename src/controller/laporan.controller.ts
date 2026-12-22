import type { Request, Response } from "express";
import * as laporanService from "../service/laporan.service";
import { parseIdParam } from "../middlewares/validate";

export async function pdf(req: Request, res: Response) {
  const { buffer, namaFile } = await laporanService.buatPdf(parseIdParam(req.params.id));
  res
    .status(200)
    .set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${namaFile}"`,
      "Content-Length": String(buffer.length),
    })
    .send(buffer);
}