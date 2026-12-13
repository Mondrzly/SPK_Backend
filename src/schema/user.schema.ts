import { z } from "zod";
import { paginationSchema } from "../utils/pagination";

const roleEnum = z.enum(["ADMIN", "KEPALA_LAB", "KAPRODI"], "Role harus ADMIN, KEPALA_LAB, atau KAPRODI");
const email = z.email("Format email salah").transform((v) => v.toLowerCase());
const password = z.string("Password wajib diisi").min(8, "Password minimal 8 karakter");

export const buatUserSchema = z.object({
  nama: z.string("Nama wajib diisi").trim().min(1, "Nama wajib diisi"),
  email,
  password,
  role: roleEnum,
});

export const ubahUserSchema = z
  .object({
    nama: z.string().trim().min(1, "Nama tidak boleh kosong"),
    email,
    role: roleEnum,
    aktif: z.boolean("aktif harus true atau false"),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Minimal satu field harus diubah");

export const resetPasswordSchema = z.object({ passwordBaru: password });

export const daftarUserQuery = paginationSchema.extend({
  role: roleEnum.optional(),
  aktif: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  q: z.string().trim().min(1).optional(),
});

export type BuatUserInput = z.infer<typeof buatUserSchema>;
export type UbahUserInput = z.infer<typeof ubahUserSchema>;
export type DaftarUserQuery = z.infer<typeof daftarUserQuery>;