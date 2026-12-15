import { z } from "zod";

const atribut = z.enum(["BENEFIT", "COST"], "Atribut harus BENEFIT atau COST");
const sumberNilai = z.enum(["PILIHAN", "BIAYA", "PENGGUNA"], "sumberNilai harus PILIHAN, BIAYA, atau PENGGUNA");

// Bobot 0–1 dengan maksimal 4 angka di belakang koma.
const bobot = z
  .number("Bobot harus berupa angka")
  .min(0, "Bobot minimal 0")
  .max(1, "Bobot maksimal 1")
  .refine((v) => Math.abs(v * 10000 - Math.round(v * 10000)) < 1e-6, "Bobot maksimal 4 angka di belakang koma");

export const buatKriteriaSchema = z.object({
  kode: z
    .string("Kode wajib diisi")
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(z.string().regex(/^[A-Z][A-Z0-9]{0,9}$/, "Kode berupa huruf/angka, diawali huruf, maksimal 10 karakter (mis. C7)")),
  nama: z.string("Nama wajib diisi").trim().min(1, "Nama wajib diisi"),
  atribut,
  sumberNilai: sumberNilai.default("PILIHAN"),
  bobot: bobot.default(0),
  urutan: z.number().int().min(1).optional(),
});

export const ubahKriteriaSchema = z
  .object({
    nama: z.string().trim().min(1, "Nama tidak boleh kosong"),
    atribut,
    sumberNilai,
    urutan: z.number().int().min(1, "Urutan minimal 1"),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Minimal satu field harus diubah");

export const ubahBobotSchema = z
  .array(
    z.object({
      id: z.number("id harus berupa angka").int().min(1),
      bobot,
    }),
    "Body harus berupa daftar { id, bobot }",
  )
  .min(1, "Daftar bobot tidak boleh kosong");

const batas = z.number("Batas harus berupa angka").min(0, "Batas tidak boleh negatif").nullable();

export const buatSubkriteriaSchema = z.object({
  label: z.string("Label wajib diisi").trim().min(1, "Label wajib diisi"),
  skor: z.number("Skor harus berupa angka").int("Skor harus bilangan bulat").min(1, "Skor minimal 1").max(5, "Skor maksimal 5"),
  batasMin: batas.optional(),
  batasMax: batas.optional(),
  keterangan: z.string().trim().nullable().optional(),
});

export const ubahSubkriteriaSchema = buatSubkriteriaSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Minimal satu field harus diubah");

export type BuatKriteriaInput = z.infer<typeof buatKriteriaSchema>;
export type UbahKriteriaInput = z.infer<typeof ubahKriteriaSchema>;
export type UbahBobotInput = z.infer<typeof ubahBobotSchema>;
export type BuatSubkriteriaInput = z.infer<typeof buatSubkriteriaSchema>;
export type UbahSubkriteriaInput = z.infer<typeof ubahSubkriteriaSchema>;