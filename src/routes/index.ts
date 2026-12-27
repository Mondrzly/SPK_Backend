import { Router } from "express";
import { sendSuccess } from "../utils/response";
import authRoutes from "./auth.route";
import userRoutes from "./user.route";
import periodeRoutes from "./periode.route";
import { kriteriaRouter, subkriteriaRouter } from "./kriteria.route";
import alternatifRoutes from "./alternatif.route";
import sawRoutes from "./saw.route";
import laporanRoutes from "./laporan.route";

const router = Router();

router.get("/health", (_req, res) => {
  sendSuccess(res, { status: "ok" });
});

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/periode", periodeRoutes);
router.use("/kriteria", kriteriaRouter);
router.use("/subkriteria", subkriteriaRouter);
router.use("/alternatif", alternatifRoutes);
router.use("/saw", sawRoutes);
router.use("/perhitungan", sawRoutes); 
router.use("/laporan", laporanRoutes);


export default router;