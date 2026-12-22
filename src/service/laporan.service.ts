import path from "node:path";
import { createRequire } from "node:module";
import pdfmake from "pdfmake";
import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { detail } from "./saw.service";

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

function tabel(lebar: (string | number)[], baris: TableCell[][]): Content {
  return {
    table: { headerRows: 1, widths: lebar, body: baris },
    layout: { hLineColor: () => "#9AA5B1", vLineColor: () => "#9AA5B1", hLineWidth: () => 0.5, vLineWidth: () => 0.5, paddingTop: () => 3, paddingBottom: () => 3 },
    fontSize: 9,
    margin: [0, 4, 0, 12],
  } as Content;
}

export async function buatPdf(id: number) {
  const e = await detail(id);
  const kriteria = e.kriteria as unknown as Kriteria[];
  const dikecualikan = e.dikecualikan as unknown as { namaBarang: string; alasan: string }[];
  const kodeKolom = kriteria.map((k) => k.kode);
  const lebarMatriks: (string | number)[] = ["*", ...kodeKolom.map(() => "auto")];

  const matriks = (ambil: (h: (typeof e.hasil)[number]) => Angka, digit: number, denganV = false): Content => {
    const kepalaBaris = [kepala("Alternatif", "left"), ...kodeKolom.map((k) => kepala(k)), ...(denganV ? [kepala("V")] : [])];
    const isi = e.hasil.map((h) => [
      sel(h.namaBarang),
      ...kodeKolom.map((k) => sel(koma(ambil(h)[k], digit), { alignment: "right" })),
      ...(denganV ? [sel(koma(h.nilaiV), { alignment: "right", bold: true })] : []),
    ]);
    return tabel(denganV ? [...lebarMatriks, "auto"] : lebarMatriks, [kepalaBaris, ...isi]);
  };

  const totalBobot = kriteria.reduce((t, k) => t + k.bobot, 0);

  const isi: Content[] = [
    { text: "LAPORAN PRIORITAS PENGADAAN", style: "judul", alignment: "center" },
    { text: "Alat dan Bahan Praktikum Laboratorium (Metode SAW)", alignment: "center", margin: [0, 0, 0, 12] },
    {
      table: {
        widths: [110, "*"],
        body: [
          ["Periode pengadaan", e.periode.nama],
          ["Tanggal perhitungan", tanggalIndonesia(e.dijalankanPada)],
          ["Dijalankan oleh", e.dijalankanOleh.nama],
          ["Alternatif dihitung", `${e.hasil.length} barang` + (dikecualikan.length ? ` (${dikecualikan.length} tidak ikut dihitung)` : "")],
        ],
      },
      layout: "noBorders",
      fontSize: 10,
      margin: [0, 0, 0, 10],
    },

    { text: "1. Kriteria dan Bobot", style: "bagian" },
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

    { text: "2. Hasil Perankingan", style: "bagian" },
    tabel(
      [55, "*", 80],
      [
        [kepala("Peringkat"), kepala("Nama Barang", "left"), kepala("Nilai V")],
        ...e.hasil.map((h) => [
          sel(String(h.peringkat), { alignment: "center", bold: h.peringkat === 1 }),
          sel(h.namaBarang, { bold: h.peringkat === 1 }),
          sel(koma(h.nilaiV), { alignment: "right", bold: h.peringkat === 1 }),
        ]),
      ],
    ),

    { text: "3. Matriks Keputusan (X)", style: "bagian", pageBreak: "before" },
    matriks((h) => h.skor as unknown as Angka, 0),
    { text: "4. Matriks Normalisasi (R)", style: "bagian" },
    matriks((h) => h.normalisasi as unknown as Angka, 4),
    { text: "5. Nilai Terbobot dan Nilai Preferensi (V)", style: "bagian" },
    matriks((h) => h.kontribusi as unknown as Angka, 4, true),
  ];

  if (dikecualikan.length > 0) {
    // Judul dan tabel dijaga satu halaman agar judul tidak tertinggal sendirian.
    isi.push({
      unbreakable: true,
      stack: [
        { text: "6. Barang yang Tidak Ikut Dihitung", style: "bagian" },
        tabel(
          ["*", 170],
          [
            [kepala("Nama Barang", "left"), kepala("Alasan", "left")],
            ...dikecualikan.map((d) => [sel(d.namaBarang), sel(ALASAN[d.alasan] ?? d.alasan)]),
          ],
        ),
      ],
    } as Content);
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
        { text: "SPK Prioritas Pengadaan Alat & Bahan Praktikum Lab", fontSize: 8, color: "#666666" },
        { text: `Halaman ${halaman} dari ${total}`, alignment: "right", fontSize: 8, color: "#666666" },
      ],
      margin: [40, 12, 40, 0],
    }),
  };

  const buffer = Buffer.from(await pdfmake.createPdf(dokumen).getBuffer());
  return { buffer, namaFile: `laporan-saw-${slug(e.periode.nama)}-${e.id}.pdf` };
}