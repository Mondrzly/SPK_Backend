import { Router } from "express";
import * as ctrl from "../controller/laporan.controller";
import { authenticate, authorize } from "../middlewares/auth";

const router = Router();
router.use(authenticate);

router.get("/eksekusi/:id/pdf", authorize("ADMIN", "KEPALA_LAB", "KAPRODI"), ctrl.pdf);

export default router;