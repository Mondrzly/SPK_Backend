import { Router } from "express";
import * as ctrl from "../controller/saw.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateBody, validateQuery } from "../middlewares/validate";
import { daftarEksekusiQuery, hitungSawSchema, metodeQuery } from "../schema/saw.schema";

const router = Router();
router.use(authenticate);

const semuaPeran = authorize("ADMIN", "KEPALA_LAB", "KAPRODI");

router.post("/hitung", authorize("ADMIN", "KEPALA_LAB"), validateBody(hitungSawSchema), ctrl.hitung);
router.get("/eksekusi", semuaPeran, validateQuery(daftarEksekusiQuery), ctrl.daftar);
router.get("/eksekusi/:id", semuaPeran, ctrl.detail);
router.get("/eksekusi/:id/ranking", semuaPeran, validateQuery(metodeQuery), ctrl.ranking);
router.get("/eksekusi/:id/sensitivitas", semuaPeran, validateQuery(metodeQuery), ctrl.sensitivitas);
router.delete("/eksekusi/:id", authorize("ADMIN"), ctrl.hapus);

export default router;