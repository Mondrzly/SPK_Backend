import { Router } from "express";
import * as ctrl from "../controller/saw.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateBody, validateQuery } from "../middlewares/validate";
import { daftarEksekusiQuery, hitungSawSchema } from "../schema/saw.schema";

const router = Router();
router.use(authenticate);

router.post("/hitung", authorize("ADMIN", "KEPALA_LAB"), validateBody(hitungSawSchema), ctrl.hitung);
router.get("/eksekusi", authorize("ADMIN", "KEPALA_LAB", "KAPRODI"), validateQuery(daftarEksekusiQuery), ctrl.daftar);
router.get("/eksekusi/:id", authorize("ADMIN", "KEPALA_LAB", "KAPRODI"), ctrl.detail);
router.get("/eksekusi/:id/ranking", authorize("ADMIN", "KEPALA_LAB", "KAPRODI"), ctrl.ranking);
router.get("/eksekusi/:id/sensitivitas", authorize("ADMIN", "KEPALA_LAB", "KAPRODI"), ctrl.sensitivitas);
router.delete("/eksekusi/:id", authorize("ADMIN"), ctrl.hapus);

export default router;