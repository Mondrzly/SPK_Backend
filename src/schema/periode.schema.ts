import { z } from "zod";
import { paginationSchema } from "../utils/pagination";

const tanggal = (nama: string) => z.iso.date(`${nama} harus berformat YYYY-MM-DD`);
const statusEnum = z.enum(["BUKA", "TUTUP"], "Status harus BUKA atau TUTUP");

export const buatPeriodeSchema = z
  .object({
    nama: z.string("Nama wajib diisi").trim().min(1, "Nama wajib diisi"),
    tanggalMulai: tanggal("tanggalMulai"),
    tanggalSelesai: tanggal("tanggalSelesai"),
    status: statusEnum.default("BUKA"),
  })
  .refine((v) => v.tanggalSelesai >= v.tanggalMulai, {
    path: ["tanggalSelesai"],
    message: "tanggalSelesai tidak boleh sebelum tanggalMulai",
  });

export const ubahPeriodeSchema = z
  .object({
    nama: z.string().trim().min(1, "Nama tidak boleh kosong"),
    tanggalMulai: tanggal("tanggalMulai"),
    tanggalSelesai: tanggal("tanggalSelesai"),
    status: statusEnum,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Minimal satu field harus diubah");

export const daftarPeriodeQuery = paginationSchema.extend({
  status: statusEnum.optional(),
});

export type BuatPeriodeInput = z.infer<typeof buatPeriodeSchema>;
export type UbahPeriodeInput = z.infer<typeof ubahPeriodeSchema>;
export type DaftarPeriodeQuery = z.infer<typeof daftarPeriodeQuery>;