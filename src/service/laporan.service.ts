import path from "node:path";
import { createRequire } from "node:module";
import pdfmake from "pdfmake";
import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { detail, pilihMetode, type MetodeHitung } from "./saw.service";

// Font Roboto bawaan pustaka pdfmake.
const require = createRequire(import.meta.url);
const folderFont = path.join(path.dirname(require.resolve("pdfmake/package.json")), "fonts", "Roboto");
pdfmake.setFonts({
  Roboto: {
    normal: path.join(folderFont, "Roboto-Regular.ttf"),
    bold: path.join(folderFont, "Roboto-Medium.ttf"),
    italics: path.join(folderFont, "Roboto-Italic.ttf"),
    bolditalics: path.join(folderFont, "Roboto-MediumItalic.ttf"),
  },
});
// Hanya font bawaan yang boleh dibaca dari disk; tidak ada akses URL luar.
pdfmake.setLocalAccessPolicy((jalur: string) => path.resolve(jalur).startsWith(folderFont));
pdfmake.setUrlAccessPolicy(() => false);

type Kriteria = { kode: string; nama: string; atribut: "BENEFIT" | "COST"; bobot: number };
type Angka = Record<string, number>;
type Dikecualikan = { namaBarang: string; alasan: string };
type Hasil = Awaited<ReturnType<typeof detail>>;

const koma = (n: number, digit = 4) => n.toFixed(digit).replace(".", ",");
const ALASAN: Record<string, string> = {
  BELUM_DIVERIFIKASI: "Belum diverifikasi Kaprodi",
  DITOLAK: "Ditolak Kaprodi",
  PENILAIAN_BELUM_LENGKAP: "Penilaian belum lengkap",
};
const tanggalIndonesia = (d: Date) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(d) + " WIB";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const sel = (text: string, opsi: Partial<TableCell> = {}): TableCell => ({ text, ...opsi }) as TableCell;
const kepala = (text: string, rata: "left" | "center" | "right" = "center"): TableCell =>
  ({ text, bold: true, fillColor: "#E8EEF7", alignment: rata }) as TableCell;

function tabel(lebar: (string | number)[], baris: TableCell[][], ukuran = 9): Content {
  return {
    table: { headerRows: 1, widths: lebar, body: baris },
    layout: { hLineColor: () => "#9AA5B1", vLineColor: () => "#9AA5B1", hLineWidth: () => 0.5, vLineWidth: () => 0.5, paddingTop: () => 3, paddingBottom: () => 3 },
    fontSize: ukuran,
    margin: [0, 4, 0, 12],
  } as Content;
}

// Judul dan isinya dijaga satu halaman agar judul tidak tertinggal sendirian.
const bagian = (judul: string, ...isi: Content[]): Content =>
  ({ unbreakable: true, stack: [{ text: judul, style: "bagian" }, ...isi] }) as Content;

type BarisMatriks = { namaBarang: string; data: Angka };

function matriks(baris: BarisMatriks[], kode: string[], digit: number, ukuran = 9): Content {
  const kepalaBaris = [kepala("Alternatif", "left"), ...kode.map((k) => kepala(k))];
  const isi = baris.map((b) => [sel(b.namaBarang), ...kode.map((k) => sel(koma(b.data[k], digit), { alignment: "right" }))]);
  return tabel(["*", ...kode.map(() => "auto")], [kepalaBaris, ...isi], ukuran);
}

function barisAngka(label: string, data: Angka, kode: string[], digit: number): TableCell[] {
  return [sel(label, { bold: true }), ...kode.map((k) => sel(koma(data[k], digit), { alignment: "right" }))];
}

const catatan = (teks: string): Content => ({ text: teks, fontSize: 9, margin: [0, 0, 0, 2] });

type BarisTopsisPdf = {
  peringkat: number; namaBarang: string; skor: Angka; normalisasi: Angka; terbobot: Angka;
  kuadratSelisihPositif: Angka; kuadratSelisihNegatif: Angka; jarakPositif: number; jarakNegatif: number;
  totalJarak: number; nilaiV: number;
};
type BarisSawPdf = { peringkat: number; namaBarang: string; skor: Angka; normalisasi: Angka; kontribusi: Angka; nilaiV: number };

export async function buatPdf(id: number, diminta?: MetodeHitung) {
  const e: Hasil = await detail(id);
  const metode = pilihMetode(e.metode, diminta);
  const kriteria = e.kriteria as unknown as Kriteria[];
  const dikecualikan = e.dikecualikan as unknown as Dikecualikan[];
  const kode = kriteria.map((k) => k.kode);
  const totalBobot = kriteria.reduce((t, k) => t + k.bobot, 0);
  const jumlahAlternatif = (metode === "TOPSIS" ? e.topsis?.hasil.length : e.saw?.hasil.length) ?? 0;

  const isi: Content[] = [
    { text: "LAPORAN PRIORITAS PENGADAAN", style: "judul", alignment: "center" },
    { text: `Alat dan Bahan Praktikum Laboratorium (Metode ${metode})`, alignment: "center", margin: [0, 0, 0, 12] },
    {
      table: {
        widths: [110, "*"],
        body: [
          ["Periode pengadaan", e.periode.nama],
          ["Tanggal perhitungan", tanggalIndonesia(e.dijalankanPada)],
          ["Dijalankan oleh", e.dijalankanOleh.nama],
          ["Metode", metode === "TOPSIS" ? "TOPSIS (Technique for Order Preference by Similarity to Ideal Solution)" : "SAW (Simple Additive Weighting)"],
          ["Alternatif dihitung", `${jumlahAlternatif} barang` + (dikecualikan.length ? ` (${dikecualikan.length} tidak ikut dihitung)` : "")],
        ],
      },
      layout: "noBorders",
      fontSize: 10,
      margin: [0, 0, 0, 10],
    },
    bagian(
      "1. Kriteria dan Bobot",
      tabel(
        [40, "*", 60, 50],
        [
          [kepala("Kode"), kepala("Kriteria", "left"), kepala("Atribut"), kepala("Bobot")],
          ...kriteria.map((k) => [
            sel(k.kode, { alignment: "center" }),
            sel(k.nama),
            sel(k.atribut === "BENEFIT" ? "Benefit" : "Cost", { alignment: "center" }),
            sel(koma(k.bobot, 2), { alignment: "right" }),
          ]),
          [sel(""), sel("Total", { bold: true }), sel(""), sel(koma(totalBobot, 2), { alignment: "right", bold: true })],
        ],
      ),
    ),
  ];

  if (metode === "TOPSIS" && e.topsis) {
    const t = e.topsis;
    const hasil = t.hasil as unknown as BarisTopsisPdf[];
    const ambil = (f: (h: BarisTopsisPdf) => Angka) => hasil.map((h) => ({ namaBarang: h.namaBarang, data: f(h) }));

    isi.push(
      bagian("2. Matriks Keputusan (X)", matriks(ambil((h) => h.skor), kode, 0)),
      bagian(
        "3. Normalisasi Vektor (R)",
        catatan("Panjang vektor Lj = akar dari jumlah kuadrat tiap kolom; rij = xij / Lj."),
        tabel(["auto", ...kode.map(() => "*")], [[kepala("", "left"), ...kode.map((k) => kepala(k))], barisAngka("Lj", t.pembagi as Angka, kode, 4)]),
        matriks(ambil((h) => h.normalisasi), kode, 6),
      ),
      bagian("4. Matriks Ternormalisasi Terbobot (Y)", catatan("yij = wj x rij"), matriks(ambil((h) => h.terbobot), kode, 6)),
      bagian(
        "5. Solusi Ideal Positif dan Negatif",
        catatan("A+ = nilai terbaik tiap kriteria (maksimum untuk benefit, minimum untuk cost); A- = nilai terburuk (kebalikannya)."),
        tabel(
          ["auto", ...kode.map(() => "*")],
          [
            [kepala("Acuan", "left"), ...kode.map((k) => kepala(k))],
            barisAngka("Ideal positif A+", t.solusiIdeal.positif, kode, 6),
            barisAngka("Ideal negatif A-", t.solusiIdeal.negatif, kode, 6),
          ],
        ),
      ),
      bagian(
        "6. Jarak Euclidean terhadap Kedua Solusi Ideal",
        catatan("Di = akar dari jumlah (yij - yj*)^2. Matriks berikut memuat kuadrat selisih per kriteria."),
        { text: "Terhadap A+", bold: true, fontSize: 9 },
        matriks(ambil((h) => h.kuadratSelisihPositif), kode, 8, 8),
        { text: "Terhadap A-", bold: true, fontSize: 9 },
        matriks(ambil((h) => h.kuadratSelisihNegatif), kode, 8, 8),
      ),
      bagian(
        "7. Nilai Preferensi dan Peringkat",
        catatan("Vi = Di- / (Di+ + Di-). Nilai tertinggi mendapat peringkat 1."),
        tabel(
          [45, "*", "auto", "auto", "auto", "auto"],
          [
            [kepala("Peringkat"), kepala("Alternatif", "left"), kepala("D+"), kepala("D-"), kepala("Total jarak"), kepala("V")],
            ...hasil.map((h) => [
              sel(String(h.peringkat), { alignment: "center", bold: h.peringkat === 1 }),
              sel(h.namaBarang, { bold: h.peringkat === 1 }),
              sel(koma(h.jarakPositif, 6), { alignment: "right" }),
              sel(koma(h.jarakNegatif, 6), { alignment: "right" }),
              sel(koma(h.totalJarak, 6), { alignment: "right" }),
              sel(koma(h.nilaiV, 6), { alignment: "right", bold: true }),
            ]),
          ],
          8.5,
        ),
      ),
    );
  }

  if (metode === "SAW" && e.saw) {
    const s = e.saw;
    const hasil = s.hasil as unknown as BarisSawPdf[];
    const ambil = (f: (h: BarisSawPdf) => Angka) => hasil.map((h) => ({ namaBarang: h.namaBarang, data: f(h) }));
    const minMax = s.minMax as Angka;

    isi.push(
      bagian("2. Matriks Keputusan (X)", matriks(ambil((h) => h.skor), kode, 0)),
      bagian(
        "3. Nilai Acuan dan Normalisasi (R)",
        catatan("Benefit: rij = xij / maksimum kolom. Cost: rij = minimum kolom / xij."),
        tabel(["auto", ...kode.map(() => "*")], [[kepala("", "left"), ...kode.map((k) => kepala(k))], barisAngka("Acuan terbaik", minMax, kode, 0)]),
        matriks(ambil((h) => h.normalisasi), kode, 4),
      ),
      bagian("4. Kontribusi Tiap Kriteria", catatan("yij = wj x rij"), matriks(ambil((h) => h.kontribusi), kode, 4)),
      bagian(
        "5. Nilai Preferensi dan Peringkat",
        catatan("Vi = jumlah yij. Nilai tertinggi mendapat peringkat 1."),
        tabel(
          [55, "*", 80],
          [
            [kepala("Peringkat"), kepala("Nama Barang", "left"), kepala("Nilai V")],
            ...hasil.map((h) => [
              sel(String(h.peringkat), { alignment: "center", bold: h.peringkat === 1 }),
              sel(h.namaBarang, { bold: h.peringkat === 1 }),
              sel(koma(h.nilaiV), { alignment: "right", bold: h.peringkat === 1 }),
            ]),
          ],
        ),
      ),
    );
  }

  let nomor = metode === "TOPSIS" ? 8 : 6;

  if (e.perbandingan) {
    isi.push(
      bagian(
        `${nomor}. Perbandingan Peringkat TOPSIS dan SAW`,
        catatan("Selisih = peringkat SAW dikurangi peringkat TOPSIS (positif: lebih baik di TOPSIS)."),
        tabel(
          ["*", "auto", "auto", "auto", "auto", "auto"],
          [
            [kepala("Alternatif", "left"), kepala("Peringkat TOPSIS"), kepala("V TOPSIS"), kepala("Peringkat SAW"), kepala("V SAW"), kepala("Selisih")],
            ...e.perbandingan.map((p) => [
              sel(p.namaBarang),
              sel(String(p.peringkatTopsis), { alignment: "center" }),
              sel(koma(p.nilaiTopsis, 4), { alignment: "right" }),
              sel(String(p.peringkatSaw), { alignment: "center" }),
              sel(koma(p.nilaiSaw, 4), { alignment: "right" }),
              sel((p.selisihPeringkat > 0 ? "+" : "") + p.selisihPeringkat, { alignment: "center" }),
            ]),
          ],
          8.5,
        ),
      ),
    );
    nomor += 1;
  }

  if (dikecualikan.length > 0) {
    isi.push(
      bagian(
        `${nomor}. Barang yang Tidak Ikut Dihitung`,
        tabel(["*", 170], [[kepala("Nama Barang", "left"), kepala("Alasan", "left")], ...dikecualikan.map((d) => [sel(d.namaBarang), sel(ALASAN[d.alasan] ?? d.alasan)])]),
      ),
    );
  }

  isi.push({
    unbreakable: true,
    margin: [0, 24, 0, 0],
    fontSize: 10,
    columns: [
      { width: "*", alignment: "center", stack: ["Mengetahui,", "Kaprodi", { text: "\n\n\n( ................................ )" }] },
      { width: "*", alignment: "center", stack: ["Dibuat oleh,", "Kepala Laboratorium", { text: "\n\n\n( ................................ )" }] },
    ],
  } as Content);

  const dokumen: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [40, 40, 40, 50],
    defaultStyle: { font: "Roboto", fontSize: 10 },
    styles: {
      judul: { fontSize: 15, bold: true },
      bagian: { fontSize: 11, bold: true, margin: [0, 6, 0, 2] },
    },
    content: isi,
    footer: (halaman: number, total: number) => ({
      columns: [
        { text: `SPK Prioritas Pengadaan Alat & Bahan Praktikum Lab - ${metode}`, fontSize: 8, color: "#666666" },
        { text: `Halaman ${halaman} dari ${total}`, alignment: "right", fontSize: 8, color: "#666666" },
      ],
      margin: [40, 12, 40, 0],
    }),
  };

  const buffer = Buffer.from(await pdfmake.createPdf(dokumen).getBuffer());
  return { buffer, namaFile: `laporan-${metode.toLowerCase()}-${slug(e.periode.nama)}-${e.id}.pdf` };
}