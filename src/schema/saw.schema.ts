import { z } from "zod";
import { paginationSchema } from "../utils/pagination";

const metode = z.enum(["SAW", "TOPSIS"], "metode harus SAW atau TOPSIS");

export const hitungSawSchema = z.object({
  periodeId: z.number("periodeId wajib diisi dan berupa angka").int("periodeId harus bilangan bulat").min(1, "periodeId minimal 1"),
  // Kosong = hitung TOPSIS dan SAW sekaligus.
  metode: metode.optional(),
});

export const metodeQuery = z.object({ metode: metode.optional() });

export const daftarEksekusiQuery = paginationSchema.extend({
  periodeId: z.coerce.number().int().min(1).optional(),
});

export type HitungSawInput = z.infer<typeof hitungSawSchema>;
export type MetodeQuery = z.infer<typeof metodeQuery>;
export type DaftarEksekusiQuery = z.infer<typeof daftarEksekusiQuery>;