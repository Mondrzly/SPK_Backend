/*
  Warnings:

  - A unique constraint covering the columns `[eksekusi_id,alternatif_id,metode]` on the table `hasil_saw` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "Metode" AS ENUM ('SAW', 'TOPSIS');

-- DropIndex
DROP INDEX "hasil_saw_eksekusi_id_alternatif_id_key";

-- DropIndex
DROP INDEX "hasil_saw_eksekusi_id_peringkat_idx";

-- AlterTable
ALTER TABLE "eksekusi_saw" ADD COLUMN     "detail_topsis" JSONB;

-- AlterTable
ALTER TABLE "hasil_saw" ADD COLUMN     "detail" JSONB,
ADD COLUMN     "metode" "Metode" NOT NULL DEFAULT 'SAW',
ALTER COLUMN "nilai_v" SET DATA TYPE DECIMAL(8,6);

-- CreateIndex
CREATE INDEX "hasil_saw_eksekusi_id_metode_peringkat_idx" ON "hasil_saw"("eksekusi_id", "metode", "peringkat");

-- CreateIndex
CREATE UNIQUE INDEX "hasil_saw_eksekusi_id_alternatif_id_metode_key" ON "hasil_saw"("eksekusi_id", "alternatif_id", "metode");
