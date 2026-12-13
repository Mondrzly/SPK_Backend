import { Router } from "express";
import * as ctrl from "../controller/periode.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateBody, validateQuery } from "../middlewares/validate";
import { buatPeriodeSchema, daftarPeriodeQuery, ubahPeriodeSchema } from "../schema/periode.schema";

const router = Router();

router.use(authenticate);

router.get("/", validateQuery(daftarPeriodeQuery), ctrl.daftar);
router.get("/:id", ctrl.detail);
router.post("/", authorize("ADMIN"), validateBody(buatPeriodeSchema), ctrl.buat);
router.patch("/:id", authorize("ADMIN"), validateBody(ubahPeriodeSchema), ctrl.ubah);
router.delete("/:id", authorize("ADMIN"), ctrl.hapus);

export default router;