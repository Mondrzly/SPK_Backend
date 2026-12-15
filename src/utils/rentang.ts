// Mencocokkan nilai (total biaya atau jumlah pengguna) ke subkriteria bersumber BIAYA/PENGGUNA.
// dan nilai dibulatkan ke atas ke bilangan bulat sebelum dicocokkan.
export type SubRentang = { skor: number; batasMin: number | null; batasMax: number | null };

export function cocokkanRentang<T extends SubRentang>(nilai: number, daftar: T[]): T | undefined {
  const n = Math.ceil(nilai);
  return daftar.find(
    (s) => (s.batasMin === null || n >= s.batasMin) && (s.batasMax === null || n <= s.batasMax),
  );
}