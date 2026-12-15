import { z } from "zod";
import { paginationSchema } from "../utils/pagination";

const jenis = z.enum(["ALAT", "BAHAN"], "Jenis harus ALAT atau BAHAN");
const status = z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"], "Status harus MENUNGGU, DISETUJUI, atau DITOLAK");

const teks = (nama: string) => z.string(`${nama} wajib diisi`).trim().min(1, `${nama} wajib diisi`);
const bulat = (nama: string, min: number) =>
  z.number(`${nama} harus berupa angka`).int(`${nama} harus bilangan bulat`).min(min, `${nama} minimal ${min}`);
const harga = z
  .number("hargaSatuan harus berupa angka")
  .min(0, "hargaSatuan tidak boleh negatif")
  .max(999_999_999_999, "hargaSatuan terlalu besar");

const dataAlternatif = z.object({
  namaBarang: teks("namaBarang"),
  jenis,
  spesifikasi: z.string().trim().nullable().optional(),
  jumlah: bulat("jumlah", 1),
  satuan: teks("satuan"),
  hargaSatuan: harga,
  jumlahPengguna: bulat("jumlahPengguna", 0),
  alasan: teks("alasan"),
});

export const buatAlternatifSchema = dataAlternatif.extend({
  periodeId: bulat("periodeId", 1),
  pengusulId: bulat("pengusulId", 1).optional(),
});

export const ubahAlternatifSchema = dataAlternatif
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Minimal satu field harus diubah");

export const daftarAlternatifQuery = paginationSchema.extend({
  periodeId: z.coerce.number().int().min(1).optional(),
  status: status.optional(),
  jenis: jenis.optional(),
  q: z.string().trim().min(1).optional(),
});

export const verifikasiSchema = z
  .object({
    status: z.enum(["DISETUJUI", "DITOLAK"], "Status harus DISETUJUI atau DITOLAK"),
    catatan: z.string().trim().optional(),
  })
  .refine((v) => v.status !== "DITOLAK" || (v.catatan !== undefined && v.catatan.length > 0), {
    path: ["catatan"],
    message: "Catatan wajib diisi bila pengajuan ditolak",
  });

export const simpanPenilaianSchema = z.object({
  penilaian: z
    .array(
      z.object({
        kriteriaId: bulat("kriteriaId", 1),
        subkriteriaId: bulat("subkriteriaId", 1),
        catatan: z.string().trim().nullable().optional(),
      }),
      "penilaian harus berupa daftar",
    )
    .min(1, "Minimal satu penilaian")
    .refine((arr) => new Set(arr.map((x) => x.kriteriaId)).size === arr.length, "kriteriaId tidak boleh ganda"),
});

export type BuatAlternatifInput = z.infer<typeof buatAlternatifSchema>;
export type UbahAlternatifInput = z.infer<typeof ubahAlternatifSchema>;
export type DaftarAlternatifQuery = z.infer<typeof daftarAlternatifQuery>;
export type VerifikasiInput = z.infer<typeof verifikasiSchema>;
export type SimpanPenilaianInput = z.infer<typeof simpanPenilaianSchema>;