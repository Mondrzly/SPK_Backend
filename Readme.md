# SPK Prioritas Pengadaan Alat & Bahan Praktikum Laboratorium (Back End)

REST API sistem penunjang keputusan untuk menentukan prioritas pengadaan alat dan bahan praktikum laboratorium.
Metode: **TOPSIS (utama)** dan **SAW (pembanding)**; keduanya dihitung sekaligus dari data yang sama.
Kriteria, bobot, dan skala subkriteria mengacu pada Rianto dkk. (Sistematis, Vol. 3 No. 1, 2026) dan diadaptasi untuk laboratorium.

## Fitur
- Login (JWT) dengan 3 role: **Admin**, **Kepala Lab**, **Kaprodi**
- Kelola user, periode pengadaan, kriteria, bobot, dan subkriteria
- Pengajuan barang oleh Kepala Lab, verifikasi oleh Kaprodi, penilaian C1–C4 (C5 biaya dan C6 jumlah pengguna dikonversi otomatis)
- Perhitungan **TOPSIS** dan **SAW** dengan seluruh tabel proses, plus perbandingan peringkat
- Uji sensitivitas bobot (13 skenario) dan laporan PDF per metode

## Teknologi
Node.js, Express 5, TypeScript, PostgreSQL, Prisma 7, JWT, Zod, pdfmake, Vitest.

## Prasyarat (harus ada)
Node.js (LTS), Git, PostgreSQL.

## Instalasi
1. `git clone https://github.com/<nama-anda>/<nama-repo>.git`, lalu masuk ke foldernya.
2. Buat database kosong bernama `spk_lab` (pgAdmin, atau `CREATE DATABASE spk_lab;` di `psql`).
3. `npm install`
4. Salin `.env.example` menjadi `.env`, lalu isi:
   - `DATABASE_URL` : ganti `ISI_PASSWORD` dengan password PostgreSQL Anda
   - `JWT_SECRET` : teks acak minimal 16 karakter
   - `CORS_ORIGIN` : alamat front end (mis. `http://localhost:5173`), harus persis sama
5. `npx prisma migrate deploy`  (membuat tabel dari migrasi yang sudah ada)
6. `npx prisma generate`  (wajib setelah clone dan setiap skema berubah)
7. `npm run db:seed`  (akun demo, 6 kriteria, 30 subkriteria, 1 periode, 14 barang simulasi)
8. `npm run dev`

Server berjalan di `http://localhost:3000`. Cek: `GET http://localhost:3000/api/v1/health`.

## Akun demo (password semuanya `Password123`)
| Role | Email |
|---|---|
| Admin | admin@lab.test |
| Kepala Lab | kepala@lab.test |
| Kaprodi | kaprodi@lab.test |

## Dasar pemakaian API
- **Base URL:** `http://localhost:3000/api/v1`
- **Login:** `POST /auth/login` dengan body `{"email":"...","password":"..."}` mengembalikan `data.token` (berlaku 8 jam).
- **Semua endpoint lain** membutuhkan header `Authorization: Bearer <token>`.
- **Body:** JSON (`Content-Type: application/json`). Angka dikirim tanpa tanda kutip.
- **Paginasi daftar:** `?page=1&limit=10` (limit maksimal 100). Tanggal berformat `YYYY-MM-DD`.

**Respons sukses**
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 10, "total": 25, "totalPages": 3 } }
```
`meta` hanya ada pada daftar berpaginasi.

**Respons error**
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Data tidak valid", "details": [ { "field": "email", "message": "Format email salah" } ] } }
```

| Status | `error.code` | Arti |
|---|---|---|
| 400 | VALIDATION_ERROR | Isian tidak valid atau JSON rusak |
| 401 | UNAUTHENTICATED | Token tidak ada, salah, atau kedaluwarsa; login gagal |
| 403 | FORBIDDEN | Role tidak berhak |
| 404 | NOT_FOUND | Data atau rute tidak ada |
| 409 | CONFLICT, DATA_DIPAKAI | Data kembar, atau masih dipakai sehingga tidak bisa dihapus |
| 422 | BUSINESS_RULE | Aturan bisnis dilanggar; kode spesifik di `error.details[0].code` (mis. `PERIODE_TUTUP`, `STATUS_TIDAK_VALID`, `BOBOT_TIDAK_VALID`, `ALTERNATIF_KURANG`) |
| 429 | TOO_MANY_REQUESTS | Terlalu banyak percobaan login |

## Endpoint
Role: **A** Admin, **L** Kepala Lab, **K** Kaprodi, **Semua** = semua yang sudah login.

| Method | Path | Role | Fungsi |
|---|---|---|---|
| GET | /health | publik | Cek server |
| POST | /auth/login | publik | Login |
| GET | /auth/me | Semua | Profil sendiri |
| PATCH | /auth/password | Semua | Ubah password sendiri |
| GET, POST | /users | A | Daftar (filter `role`, `aktif`, `q`), tambah |
| GET, PATCH | /users/:id | A | Detail, ubah (nama, email, role, aktif) |
| PATCH | /users/:id/reset-password | A | Reset password |
| GET | /periode, /periode/:id | Semua | Daftar (filter `status`), detail |
| POST, PATCH, DELETE | /periode, /periode/:id | A | Kelola periode |
| GET | /kriteria, /kriteria/:id | Semua | Kriteria beserta subkriteria |
| POST, PATCH, DELETE | /kriteria, /kriteria/:id | A | Kelola kriteria |
| PUT | /kriteria/bobot | A | Ubah semua bobot sekaligus (total harus 1,00) |
| POST | /kriteria/:id/subkriteria | A | Tambah subkriteria |
| PATCH, DELETE | /subkriteria/:id | A | Ubah, hapus subkriteria |
| GET | /alternatif, /alternatif/:id | Semua | Barang usulan (filter `periodeId`, `status`, `jenis`, `q`) |
| POST, PATCH, DELETE | /alternatif, /alternatif/:id | A, L | Ajukan, ubah, hapus barang |
| PATCH | /alternatif/:id/verifikasi | K | Setujui atau tolak |
| GET | /alternatif/:id/penilaian | Semua | Penilaian per kriteria |
| PUT | /alternatif/:id/penilaian | A, L | Simpan penilaian C1–C4 |
| POST | /saw/hitung | A, L | Hitung TOPSIS dan SAW (opsional `metode`) |
| GET | /saw/eksekusi | A, L, K | Riwayat perhitungan |
| GET | /saw/eksekusi/:id | A, L, K | Detail lengkap semua tabel proses |
| GET | /saw/eksekusi/:id/ranking?metode= | A, L, K | Ranking ringkas |
| GET | /saw/eksekusi/:id/sensitivitas?metode= | A, L, K | Uji sensitivitas |
| DELETE | /saw/eksekusi/:id | A | Hapus riwayat |
| GET | /laporan/eksekusi/:id/pdf?metode= | A, L, K | Unduh PDF |

Awalan `/perhitungan/...` sama dengan `/saw/...` dan boleh dipakai.
Isi permintaan dan respons tiap endpoint ada di [docs/05-perancangan-api.md](docs/05-perancangan-api.md).

## Alur pemakaian
1. Login lalu `GET /auth/me`.
2. Kepala Lab: `GET /periode`, lalu `POST /alternatif` (nilai C5 dan C6 terisi otomatis).
3. Kaprodi: `PATCH /alternatif/:id/verifikasi` (`DISETUJUI` atau `DITOLAK`; penolakan wajib `catatan`).
4. Kepala Lab: `GET /kriteria` (ambil id subkriteria), lalu `PUT /alternatif/:id/penilaian` untuk C1–C4. Cek `kelengkapan.lengkap`.
5. Kepala Lab: `POST /saw/hitung` dengan `{"periodeId": 1}`, lalu tampilkan hasilnya.

## Hasil perhitungan (untuk tampilan per langkah)
`POST /saw/hitung` dan `GET /saw/eksekusi/:id` mengembalikan:
- `topsis`: `pembagi`, `solusiIdeal` (positif, negatif), dan `hasil[]` berisi `skor`, `normalisasi`, `terbobot`, `kuadratSelisihPositif`, `kuadratSelisihNegatif`, `jarakPositif`, `jarakNegatif`, `totalJarak`, `nilaiV`, `peringkat`
- `saw`: `minMax` dan `hasil[]` berisi `skor`, `normalisasi`, `kontribusi`, `nilaiV`, `peringkat`
- `perbandingan[]`: peringkat dan nilai tiap metode per barang
- `dikecualikan[]`: barang yang tidak ikut dihitung beserta alasannya
- `kriteria[]`: kode, nama, atribut (BENEFIT atau COST), dan bobot saat perhitungan

Kunci objek angka memakai kode kriteria (`C1`..`C6`). Tabel proses disarankan ditampilkan sebagai langkah bernomor.

## Catatan untuk front end
- **CORS:** `CORS_ORIGIN` di `.env` harus sama persis dengan alamat front end; kalau tidak, browser memblokir permintaan.
- **PDF:** tautan biasa tidak membawa token. Gunakan `fetch` dengan header Authorization lalu ubah hasilnya menjadi berkas:
  ```js
  const res = await fetch(`${BASE}/laporan/eksekusi/${id}/pdf?metode=TOPSIS`, { headers: { Authorization: `Bearer ${token}` } });
  const url = URL.createObjectURL(await res.blob());
  window.open(url);
  ```
- **Token kedaluwarsa** (8 jam) menghasilkan 401; arahkan pengguna login ulang.
- Bentuk hasil perhitungan berubah sejak dukungan TOPSIS: `data.hasil` kini `data.saw.hasil`, `data.minMax` kini `data.saw.minMax`, `peringkatSatu` kini berisi `topsis` dan `saw` (rincian di docs/05, Keputusan 12).


## Struktur folder
```
prisma/            skema dan migrasi database
src/config/        pembacaan .env
src/routes/        alamat dan hak akses endpoint
src/controller/    penerima permintaan
src/service/       logika bisnis dan akses database (termasuk saw.core, topsis.core)
src/schema/        aturan validasi isian
src/middlewares/   autentikasi, validasi, penanganan error
src/seed/          data awal
src/utils/ lib/ types/
tests/unit/        uji otomatis
docs/              dokumen kontrak API
```