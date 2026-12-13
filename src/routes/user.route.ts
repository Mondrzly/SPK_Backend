import { Router } from "express";
import * as ctrl from "../controller/user.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateBody, validateQuery } from "../middlewares/validate";
import {
  buatUserSchema,
  daftarUserQuery,
  resetPasswordSchema,
  ubahUserSchema,
} from "../schema/user.schema";

const router = Router();

// modul user khusus Admin.
router.use(authenticate, authorize("ADMIN"));

router.get("/", validateQuery(daftarUserQuery), ctrl.daftar);
router.post("/", validateBody(buatUserSchema), ctrl.buat);
router.get("/:id", ctrl.detail);
router.patch("/:id", validateBody(ubahUserSchema), ctrl.ubah);
router.patch("/:id/reset-password", validateBody(resetPasswordSchema), ctrl.resetPassword);

export default router;