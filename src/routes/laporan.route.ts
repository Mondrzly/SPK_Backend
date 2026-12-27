import { Router } from "express";
import * as ctrl from "../controller/laporan.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateQuery } from "../middlewares/validate";
import { metodeQuery } from "../schema/saw.schema";

const router = Router();
router.use(authenticate);

router.get("/eksekusi/:id/pdf", authorize("ADMIN", "KEPALA_LAB", "KAPRODI"), validateQuery(metodeQuery), ctrl.pdf);

export default router;