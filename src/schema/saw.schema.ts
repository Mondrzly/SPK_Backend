import { z } from "zod";
import { paginationSchema } from "../utils/pagination";

export const hitungSawSchema = z.object({
  periodeId: z.number("periodeId wajib diisi dan berupa angka").int("periodeId harus bilangan bulat").min(1, "periodeId minimal 1"),
});

export const daftarEksekusiQuery = paginationSchema.extend({
  periodeId: z.coerce.number().int().min(1).optional(),
});

export type HitungSawInput = z.infer<typeof hitungSawSchema>;
export type DaftarEksekusiQuery = z.infer<typeof daftarEksekusiQuery>;