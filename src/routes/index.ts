import { Router } from "express";
import { sendSuccess } from "../utils/response";
import authRoutes from "./auth.route";

const router = Router();

router.get("/health", (_req, res) => {
  sendSuccess(res, { status: "ok" });
});

router.use("/auth", authRoutes);

export default router;