-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'PENGUSUL', 'KEPALA_LAB');

-- CreateEnum
CREATE TYPE "StatusPeriode" AS ENUM ('BUKA', 'TUTUP');

-- CreateEnum
CREATE TYPE "Atribut" AS ENUM ('BENEFIT', 'COST');

-- CreateEnum
CREATE TYPE "SumberNilai" AS ENUM ('PILIHAN', 'BIAYA', 'PENGGUNA');

-- CreateEnum
CREATE TYPE "JenisBarang" AS ENUM ('ALAT', 'BAHAN');

-- CreateEnum
CREATE TYPE "StatusAlternatif" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periode" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "status" "StatusPeriode" NOT NULL DEFAULT 'BUKA',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kriteria" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "atribut" "Atribut" NOT NULL,
    "bobot" DECIMAL(5,4) NOT NULL,
    "sumber_nilai" "SumberNilai" NOT NULL,
    "urutan" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kriteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subkriteria" (
    "id" SERIAL NOT NULL,
    "kriteria_id" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "skor" INTEGER NOT NULL,
    "batas_min" DECIMAL(15,2),
    "batas_max" DECIMAL(15,2),
    "keterangan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subkriteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alternatif" (
    "id" SERIAL NOT NULL,
    "periode_id" INTEGER NOT NULL,
    "pengusul_id" INTEGER NOT NULL,
    "nama_barang" TEXT NOT NULL,
    "jenis" "JenisBarang" NOT NULL,
    "spesifikasi" TEXT,
    "jumlah" INTEGER NOT NULL,
    "satuan" TEXT NOT NULL,
    "harga_satuan" DECIMAL(15,2) NOT NULL,
    "jumlah_pengguna" INTEGER NOT NULL,
    "alasan" TEXT NOT NULL,
    "status" "StatusAlternatif" NOT NULL DEFAULT 'MENUNGGU',
    "verifikator_id" INTEGER,
    "diverifikasi_pada" TIMESTAMP(3),
    "catatan_verifikasi" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alternatif_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penilaian" (
    "id" SERIAL NOT NULL,
    "alternatif_id" INTEGER NOT NULL,
    "kriteria_id" INTEGER NOT NULL,
    "subkriteria_id" INTEGER NOT NULL,
    "dinilai_oleh" INTEGER,
    "catatan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "penilaian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eksekusi_saw" (
    "id" SERIAL NOT NULL,
    "periode_id" INTEGER NOT NULL,
    "dijalankan_oleh" INTEGER NOT NULL,
    "dijalankan_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kriteria_snapshot" JSONB NOT NULL,
    "min_max" JSONB NOT NULL,
    "alternatif_dikecualikan" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eksekusi_saw_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hasil_saw" (
    "id" SERIAL NOT NULL,
    "eksekusi_id" INTEGER NOT NULL,
    "alternatif_id" INTEGER NOT NULL,
    "nama_barang" TEXT NOT NULL,
    "skor" JSONB NOT NULL,
    "normalisasi" JSONB NOT NULL,
    "kontribusi" JSONB NOT NULL,
    "nilai_v" DECIMAL(6,4) NOT NULL,
    "peringkat" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hasil_saw_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "periode_nama_key" ON "periode"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "kriteria_kode_key" ON "kriteria"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "subkriteria_kriteria_id_skor_key" ON "subkriteria"("kriteria_id", "skor");

-- CreateIndex
CREATE INDEX "alternatif_periode_id_status_idx" ON "alternatif"("periode_id", "status");

-- CreateIndex
CREATE INDEX "penilaian_alternatif_id_idx" ON "penilaian"("alternatif_id");

-- CreateIndex
CREATE UNIQUE INDEX "penilaian_alternatif_id_kriteria_id_key" ON "penilaian"("alternatif_id", "kriteria_id");

-- CreateIndex
CREATE INDEX "hasil_saw_eksekusi_id_peringkat_idx" ON "hasil_saw"("eksekusi_id", "peringkat");

-- CreateIndex
CREATE UNIQUE INDEX "hasil_saw_eksekusi_id_alternatif_id_key" ON "hasil_saw"("eksekusi_id", "alternatif_id");

-- AddForeignKey
ALTER TABLE "subkriteria" ADD CONSTRAINT "subkriteria_kriteria_id_fkey" FOREIGN KEY ("kriteria_id") REFERENCES "kriteria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternatif" ADD CONSTRAINT "alternatif_periode_id_fkey" FOREIGN KEY ("periode_id") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternatif" ADD CONSTRAINT "alternatif_pengusul_id_fkey" FOREIGN KEY ("pengusul_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternatif" ADD CONSTRAINT "alternatif_verifikator_id_fkey" FOREIGN KEY ("verifikator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian" ADD CONSTRAINT "penilaian_alternatif_id_fkey" FOREIGN KEY ("alternatif_id") REFERENCES "alternatif"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian" ADD CONSTRAINT "penilaian_kriteria_id_fkey" FOREIGN KEY ("kriteria_id") REFERENCES "kriteria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian" ADD CONSTRAINT "penilaian_subkriteria_id_fkey" FOREIGN KEY ("subkriteria_id") REFERENCES "subkriteria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian" ADD CONSTRAINT "penilaian_dinilai_oleh_fkey" FOREIGN KEY ("dinilai_oleh") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eksekusi_saw" ADD CONSTRAINT "eksekusi_saw_periode_id_fkey" FOREIGN KEY ("periode_id") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eksekusi_saw" ADD CONSTRAINT "eksekusi_saw_dijalankan_oleh_fkey" FOREIGN KEY ("dijalankan_oleh") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_saw" ADD CONSTRAINT "hasil_saw_eksekusi_id_fkey" FOREIGN KEY ("eksekusi_id") REFERENCES "eksekusi_saw"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_saw" ADD CONSTRAINT "hasil_saw_alternatif_id_fkey" FOREIGN KEY ("alternatif_id") REFERENCES "alternatif"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
