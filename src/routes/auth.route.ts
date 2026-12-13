import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as ctrl from "../controller/auth.controller";
import { authenticate } from "../middlewares/auth";
import { validateBody } from "../middlewares/validate";
import { loginSchema, ubahPasswordSchema } from "../schema/auth.schema";

const router = Router();

// Membaatasi percobaan login dengan maksimal 20 kali per 15 menit per alamat IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: { code: "TOO_MANY_REQUESTS", message: "Terlalu banyak percobaan login. Coba lagi beberapa menit lagi" },
    });
  },
});

router.post("/login", loginLimiter, validateBody(loginSchema), ctrl.login);
router.get("/me", authenticate, ctrl.me);
router.patch("/password", authenticate, validateBody(ubahPasswordSchema), ctrl.ubahPassword);

export default router;