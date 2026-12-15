import { Router } from "express";
import * as ctrl from "../controller/kriteria.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateBody } from "../middlewares/validate";
import {
  buatKriteriaSchema,
  buatSubkriteriaSchema,
  ubahBobotSchema,
  ubahKriteriaSchema,
  ubahSubkriteriaSchema,
} from "../schema/kriteria.schema";

export const kriteriaRouter = Router();
kriteriaRouter.use(authenticate);

kriteriaRouter.get("/", ctrl.daftar);
// /bobot harus di atas /:id agar tidak dianggap sebagai id.
kriteriaRouter.put("/bobot", authorize("ADMIN"), validateBody(ubahBobotSchema), ctrl.ubahBobot);
kriteriaRouter.get("/:id", ctrl.detail);
kriteriaRouter.post("/", authorize("ADMIN"), validateBody(buatKriteriaSchema), ctrl.buat);
kriteriaRouter.patch("/:id", authorize("ADMIN"), validateBody(ubahKriteriaSchema), ctrl.ubah);
kriteriaRouter.delete("/:id", authorize("ADMIN"), ctrl.hapus);
kriteriaRouter.post(
  "/:kriteriaId/subkriteria",
  authorize("ADMIN"),
  validateBody(buatSubkriteriaSchema),
  ctrl.buatSub,
);

export const subkriteriaRouter = Router();
subkriteriaRouter.use(authenticate, authorize("ADMIN"));

subkriteriaRouter.patch("/:id", validateBody(ubahSubkriteriaSchema), ctrl.ubahSub);
subkriteriaRouter.delete("/:id", ctrl.hapusSub);