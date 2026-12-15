import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { seedKriteria } from "./kriteria.seed";
import { seedSimulasi } from "./simulasi";

// Password awal untuk akun contoh (hanya untuk pengembangan; ganti setelah login).
const PASSWORD_AWAL = "Password123";

const userContoh = [
  { nama: "Admin Lab", email: "admin@lab.test", role: "ADMIN" },
  { nama: "Kepala Lab", email: "kepala@lab.test", role: "KEPALA_LAB" },
  { nama: "Kaprodi", email: "kaprodi@lab.test", role: "KAPRODI" },
] as const;

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD_AWAL, 10);

  for (const u of userContoh) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {}, // user yang sudah ada tidak diubah
      create: { ...u, passwordHash },
    });
  }
  console.log(`Seed user selesai: ${userContoh.length} user contoh (password awal: ${PASSWORD_AWAL})`);

  await seedKriteria();
  await seedSimulasi();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());