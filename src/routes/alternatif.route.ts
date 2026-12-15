import { Router } from "express";
import * as ctrl from "../controller/alternatif.controller";
import { authenticate, authorize } from "../middlewares/auth";
import { validateBody, validateQuery } from "../middlewares/validate";
import {
  buatAlternatifSchema,
  daftarAlternatifQuery,
  simpanPenilaianSchema,
  ubahAlternatifSchema,
  verifikasiSchema,
} from "../schema/alternatif.schema";

const router = Router();
router.use(authenticate);

router.get("/", validateQuery(daftarAlternatifQuery), ctrl.daftar);
router.get("/:id", ctrl.detail);
router.post("/", authorize("ADMIN", "KEPALA_LAB"), validateBody(buatAlternatifSchema), ctrl.buat);
router.patch("/:id/verifikasi", authorize("KAPRODI"), validateBody(verifikasiSchema), ctrl.verifikasi);
router.patch("/:id", authorize("ADMIN", "KEPALA_LAB"), validateBody(ubahAlternatifSchema), ctrl.ubah);
router.delete("/:id", authorize("ADMIN", "KEPALA_LAB"), ctrl.hapus);

router.get("/:id/penilaian", ctrl.ambilPenilaian);
router.put("/:id/penilaian", authorize("ADMIN", "KEPALA_LAB"), validateBody(simpanPenilaianSchema), ctrl.simpanPenilaian);

export default router;