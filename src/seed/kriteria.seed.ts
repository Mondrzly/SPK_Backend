import { prisma } from "../lib/prisma";

type Sub = { skor: number; label: string; batasMin?: number; batasMax?: number };
type Kriteria = {
  kode: string;
  nama: string;
  atribut: "BENEFIT" | "COST";
  bobot: number;
  sumberNilai: "PILIHAN" | "BIAYA" | "PENGGUNA";
  subkriteria: Sub[];
};

// Kriteria, bobot, dan skala subkriteria mengacu pada jurnal Rianto dkk. (Sistematis, Vol. 3 No. 1, 2026), diadaptasi untuk lab.
const data: Kriteria[] = [
  {
    kode: "C1", nama: "Tingkat Kebutuhan", atribut: "BENEFIT", bobot: 0.2, sumberNilai: "PILIHAN",
    subkriteria: [
      { skor: 5, label: "Sangat Dibutuhkan" },
      { skor: 4, label: "Dibutuhkan" },
      { skor: 3, label: "Cukup Dibutuhkan" },
      { skor: 2, label: "Kurang Dibutuhkan" },
      { skor: 1, label: "Tidak Dibutuhkan" },
    ],
  },
  {
    kode: "C2", nama: "Kondisi Barang", atribut: "COST", bobot: 0.15, sumberNilai: "PILIHAN",
    subkriteria: [
      { skor: 5, label: "Sangat Baik" },
      { skor: 4, label: "Baik" },
      { skor: 3, label: "Rusak Ringan" },
      { skor: 2, label: "Rusak Berat" },
      { skor: 1, label: "Tidak Ada Barang" },
    ],
  },
  {
    kode: "C3", nama: "Frekuensi Penggunaan", atribut: "BENEFIT", bobot: 0.15, sumberNilai: "PILIHAN",
    subkriteria: [
      { skor: 5, label: "Sangat Sering" },
      { skor: 4, label: "Sering" },
      { skor: 3, label: "Cukup Sering" },
      { skor: 2, label: "Jarang" },
      { skor: 1, label: "Sangat Jarang" },
    ],
  },
  {
    kode: "C4", nama: "Dampak terhadap Pembelajaran", atribut: "BENEFIT", bobot: 0.15, sumberNilai: "PILIHAN",
    subkriteria: [
      { skor: 5, label: "Sangat Berdampak" },
      { skor: 4, label: "Berdampak" },
      { skor: 3, label: "Cukup Berdampak" },
      { skor: 2, label: "Kurang Berdampak" },
      { skor: 1, label: "Tidak Berdampak" },
    ],
  },
  {
    // Rentang memekai rupiah (batas atan dan bawah ikut dihitung) dan total biaya dibulatkan keatas
    kode: "C5", nama: "Biaya Pengadaan", atribut: "COST", bobot: 0.2, sumberNilai: "BIAYA",
    subkriteria: [
      { skor: 5, label: "Lebih dari Rp5.000.000", batasMin: 5000001 },
      { skor: 4, label: "Rp3.000.001–Rp5.000.000", batasMin: 3000001, batasMax: 5000000 },
      { skor: 3, label: "Rp1.000.001–Rp3.000.000", batasMin: 1000001, batasMax: 3000000 },
      { skor: 2, label: "Rp500.001–Rp1.000.000", batasMin: 500001, batasMax: 1000000 },
      { skor: 1, label: "Rp500.000 atau kurang", batasMax: 500000 },
    ],
  },
  {
    kode: "C6", nama: "Jumlah Pengguna", atribut: "BENEFIT", bobot: 0.15, sumberNilai: "PENGGUNA",
    subkriteria: [
      { skor: 5, label: "Sangat Banyak (>300)", batasMin: 301 },
      { skor: 4, label: "Banyak (100–300)", batasMin: 100, batasMax: 300 },
      { skor: 3, label: "Cukup Banyak (50–99)", batasMin: 50, batasMax: 99 },
      { skor: 2, label: "Sedikit (20–49)", batasMin: 20, batasMax: 49 },
      { skor: 1, label: "Sangat Sedikit (<20)", batasMax: 19 },
    ],
  },
];

// Aman untuk dijalankan berkali kali karena data yang sudah ada tidak di timpa atau perubahan admin lewat SIP tetap terjaga
export async function seedKriteria() {
  let urutan = 0;
  for (const k of data) {
    urutan += 1;
    const kriteria = await prisma.kriteria.upsert({
      where: { kode: k.kode },
      update: {},
      create: { kode: k.kode, nama: k.nama, atribut: k.atribut, bobot: k.bobot, sumberNilai: k.sumberNilai, urutan },
    });
    for (const s of k.subkriteria) {
      await prisma.subkriteria.upsert({
        where: { kriteriaId_skor: { kriteriaId: kriteria.id, skor: s.skor } },
        update: {},
        create: {
          kriteriaId: kriteria.id,
          skor: s.skor,
          label: s.label,
          batasMin: s.batasMin ?? null,
          batasMax: s.batasMax ?? null,
        },
      });
    }
  }
  const jumlahSub = data.reduce((t, k) => t + k.subkriteria.length, 0);
  console.log(`Seed kriteria selesai: ${data.length} kriteria, ${jumlahSub} subkriteria`);
}