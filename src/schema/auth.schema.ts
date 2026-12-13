import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Format email salah"),
  password: z.string("Password wajib diisi").min(1, "Password wajib diisi"),
});

export const ubahPasswordSchema = z.object({
  passwordLama: z.string("Password lama wajib diisi").min(1, "Password lama wajib diisi"),
  passwordBaru: z.string("Password baru wajib diisi").min(8, "Password baru minimal 8 karakter"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type UbahPasswordInput = z.infer<typeof ubahPasswordSchema>;