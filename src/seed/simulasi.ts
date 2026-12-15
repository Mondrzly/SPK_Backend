import { prisma } from "../lib/prisma";
import { cocokkanRentang } from "../utils/rentang";

const NAMA_PERIODE = "Semester Genap 2026/2027";

type Skor = { C1: number; C2: number; C3: number; C4: number };
type Barang = {
  namaBarang: string;
  jenis: "ALAT" | "BAHAN";
  spesifikasi: string;
  jumlah: number;
  satuan: string;
  hargaSatuan: number;
  jumlahPengguna: number;
  alasan: string;
  status: "MENUNGGU" | "DISETUJUI" | "DITOLAK";
  catatanVerifikasi?: string;
  // Skor C1–C4 (1–5) = pilihan subkriteria. Kosong/sebagian = penilaian belum lengkap.
  skor: Partial<Skor>;
};

// DATA SIMULASI (dummy) untuk pengujian sistem. Skor C1–C4 adalah asumsi:
// C1 kebutuhan, C2 kondisi (cost: 1 = tidak ada barang, 5 = sangat baik),
// C3 frekuensi pakai, C4 dampak pembelajaran. C5 dan C6 dihitung otomatis.
const barang: Barang[] = [
  { namaBarang: "PC Desktop Praktikum", jenis: "ALAT", spesifikasi: "Core i5, RAM 16 GB, SSD 512 GB", jumlah: 10, satuan: "unit", hargaSatuan: 8500000, jumlahPengguna: 120, alasan: "Sebagian PC lama rusak berat dan tidak dapat dipakai praktikum", status: "DISETUJUI", skor: { C1: 5, C2: 2, C3: 5, C4: 5 } },
  { namaBarang: "Monitor LED 24 inci", jenis: "ALAT", spesifikasi: "Full HD, HDMI + VGA", jumlah: 10, satuan: "unit", hargaSatuan: 1800000, jumlahPengguna: 120, alasan: "Layar lama bergaris dan berkedip", status: "DISETUJUI", skor: { C1: 4, C2: 3, C3: 5, C4: 4 } },
  { namaBarang: "AC Split 1 PK", jenis: "ALAT", spesifikasi: "Hemat listrik, low watt", jumlah: 2, satuan: "unit", hargaSatuan: 4200000, jumlahPengguna: 150, alasan: "AC lama kurang dingin sehingga perangkat cepat panas", status: "DISETUJUI", skor: { C1: 4, C2: 3, C3: 5, C4: 3 } },
  { namaBarang: "Dongle WiFi USB", jenis: "ALAT", spesifikasi: "Dual band, USB 3.0", jumlah: 5, satuan: "unit", hargaSatuan: 150000, jumlahPengguna: 60, alasan: "Praktikum jaringan nirkabel belum memiliki perangkat", status: "DISETUJUI", skor: { C1: 3, C2: 1, C3: 4, C4: 3 } },
  { namaBarang: "Keyboard USB", jenis: "ALAT", spesifikasi: "Standar, kabel USB", jumlah: 12, satuan: "unit", hargaSatuan: 120000, jumlahPengguna: 120, alasan: "Beberapa tombol tidak berfungsi", status: "DISETUJUI", skor: { C1: 4, C2: 3, C3: 5, C4: 4 } },
  { namaBarang: "Mouse Optik", jenis: "ALAT", spesifikasi: "Kabel USB", jumlah: 12, satuan: "unit", hargaSatuan: 60000, jumlahPengguna: 120, alasan: "Penggantian rutin", status: "DISETUJUI", skor: { C1: 3, C2: 4, C3: 5, C4: 3 } },
  { namaBarang: "Switch Jaringan 24 Port", jenis: "ALAT", spesifikasi: "Gigabit, unmanaged", jumlah: 2, satuan: "unit", hargaSatuan: 2750000, jumlahPengguna: 120, alasan: "Switch lama sering putus sehingga jaringan lab terganggu", status: "DISETUJUI", skor: { C1: 5, C2: 2, C3: 5, C4: 5 } },
  { namaBarang: "Proyektor", jenis: "ALAT", spesifikasi: "3.500 lumen, HDMI", jumlah: 1, satuan: "unit", hargaSatuan: 6500000, jumlahPengguna: 150, alasan: "Proyektor ruang praktikum masih berfungsi, usulan peningkatan", status: "DISETUJUI", skor: { C1: 3, C2: 4, C3: 3, C4: 4 } },
  { namaBarang: "UPS 1000 VA", jenis: "ALAT", spesifikasi: "Line interactive", jumlah: 3, satuan: "unit", hargaSatuan: 1500000, jumlahPengguna: 60, alasan: "Belum ada proteksi listrik untuk server lab", status: "DISETUJUI", skor: { C1: 4, C2: 1, C3: 4, C4: 3 } },
  { namaBarang: "Kabel UTP Cat6 (305 m)", jenis: "BAHAN", spesifikasi: "Satu kotak 305 meter", jumlah: 2, satuan: "kotak", hargaSatuan: 1100000, jumlahPengguna: 60, alasan: "Stok kabel habis untuk praktikum instalasi jaringan", status: "DISETUJUI", skor: { C1: 3, C2: 1, C3: 3, C4: 3 } },
  { namaBarang: "Konektor RJ45", jenis: "BAHAN", spesifikasi: "Isi 100 pcs", jumlah: 5, satuan: "pak", hargaSatuan: 90000, jumlahPengguna: 60, alasan: "Stok konektor habis", status: "DISETUJUI", skor: { C1: 4, C2: 1, C3: 4, C4: 4 } },
  // Disetujui tetapi penilaian belum lengkap (hanya C1 dan C2) -> dikecualikan dari perhitungan.
  { namaBarang: "Crimping Tool", jenis: "ALAT", spesifikasi: "RJ45/RJ11", jumlah: 3, satuan: "unit", hargaSatuan: 150000, jumlahPengguna: 30, alasan: "Alat lama aus", status: "DISETUJUI", skor: { C1: 4, C2: 3 } },
  // Belum diverifikasi Kaprodi.
  { namaBarang: "Router WiFi", jenis: "ALAT", spesifikasi: "Dual band, 4 antena", jumlah: 2, satuan: "unit", hargaSatuan: 450000, jumlahPengguna: 90, alasan: "Praktikum jaringan membutuhkan router tambahan", status: "MENUNGGU", skor: {} },
  // Ditolak Kaprodi.
  { namaBarang: "Printer Laser", jenis: "ALAT", spesifikasi: "Monokrom, jaringan", jumlah: 1, satuan: "unit", hargaSatuan: 2900000, jumlahPengguna: 25, alasan: "Usulan printer untuk cetak laporan", status: "DITOLAK", catatanVerifikasi: "Anggaran periode ini difokuskan pada perangkat praktikum utama", skor: {} },
];

const num = (v: { toString(): string } | null) => (v === null ? null : Number(v.toString()));

export async function seedSimulasi() {
  const periode = await prisma.periode.upsert({
    where: { nama: NAMA_PERIODE },
    update: {},
    create: {
      nama: NAMA_PERIODE,
      tanggalMulai: new Date("2027-02-01T00:00:00.000Z"),
      tanggalSelesai: new Date("2027-06-30T00:00:00.000Z"),
      status: "BUKA",
    },
  });

  const sudahAda = await prisma.alternatif.count({ where: { periodeId: periode.id } });
  if (sudahAda > 0) {
    console.log(`Seed simulasi dilewati: periode "${NAMA_PERIODE}" sudah memiliki ${sudahAda} alternatif`);
    return;
  }

  const kepalaLab = await prisma.user.findUnique({ where: { email: "kepala@lab.test" } });
  const kaprodi = await prisma.user.findUnique({ where: { email: "kaprodi@lab.test" } });
  if (!kepalaLab || !kaprodi) throw new Error("Akun kepala@lab.test / kaprodi@lab.test belum ada. Jalankan seed user dulu.");

  const kriteria = await prisma.kriteria.findMany({ include: { subkriteria: true } });
  const kriteriaByKode = new Map(kriteria.map((k) => [k.kode, k]));
  const ambil = (kode: string) => {
    const k = kriteriaByKode.get(kode);
    if (!k) throw new Error(`Kriteria ${kode} belum ada. Jalankan seed kriteria dulu.`);
    return k;
  };
  const subDari = (kode: string, skor: number) => {
    const s = ambil(kode).subkriteria.find((x) => x.skor === skor);
    if (!s) throw new Error(`Subkriteria ${kode} skor ${skor} tidak ditemukan`);
    return s;
  };
  const subRentang = (kode: string) =>
    ambil(kode).subkriteria.map((s) => ({ ...s, batasMin: num(s.batasMin), batasMax: num(s.batasMax) }));

  for (const b of barang) {
    const alt = await prisma.alternatif.create({
      data: {
        periodeId: periode.id,
        pengusulId: kepalaLab.id,
        namaBarang: b.namaBarang,
        jenis: b.jenis,
        spesifikasi: b.spesifikasi,
        jumlah: b.jumlah,
        satuan: b.satuan,
        hargaSatuan: b.hargaSatuan,
        jumlahPengguna: b.jumlahPengguna,
        alasan: b.alasan,
        status: b.status,
        ...(b.status !== "MENUNGGU" && {
          verifikatorId: kaprodi.id,
          diverifikasiPada: new Date(),
          catatanVerifikasi: b.catatanVerifikasi ?? null,
        }),
      },
    });

    // C5 (total biaya) dan C6 (jumlah pengguna): dikonversi otomatis
    const totalBiaya = b.hargaSatuan * b.jumlah;
    const sub5 = cocokkanRentang(totalBiaya, subRentang("C5"));
    const sub6 = cocokkanRentang(b.jumlahPengguna, subRentang("C6"));
    if (!sub5 || !sub6) throw new Error(`Nilai ${b.namaBarang} tidak cocok dengan rentang subkriteria`);
    await prisma.penilaian.createMany({
      data: [
        { alternatifId: alt.id, kriteriaId: sub5.kriteriaId, subkriteriaId: sub5.id },
        { alternatifId: alt.id, kriteriaId: sub6.kriteriaId, subkriteriaId: sub6.id },
      ],
    });

    // C1–C4: diisi Kepala Lab, hanya untuk yang sudah disetujui.
    if (b.status === "DISETUJUI") {
      for (const [kode, skor] of Object.entries(b.skor)) {
        const sub = subDari(kode, skor);
        await prisma.penilaian.create({
          data: { alternatifId: alt.id, kriteriaId: sub.kriteriaId, subkriteriaId: sub.id, dinilaiOleh: kepalaLab.id },
        });
      }
    }
  }
  console.log(`Seed simulasi selesai: periode "${NAMA_PERIODE}" dengan ${barang.length} alternatif`);
}