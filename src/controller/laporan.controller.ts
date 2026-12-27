import type { Request, Response } from "express";
import * as laporanService from "../service/laporan.service";
import { parseIdParam } from "../middlewares/validate";
import type { MetodeQuery } from "../schema/saw.schema";

export async function pdf(req: Request, res: Response) {
  const { metode } = res.locals.query as MetodeQuery;
  const { buffer, namaFile } = await laporanService.buatPdf(parseIdParam(req.params.id), metode);
  res
    .status(200)
    .set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${namaFile}"`,
      "Content-Length": String(buffer.length),
    })
    .send(buffer);
}