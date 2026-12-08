# Warung — Aplikasi Manajemen Warung Kelontong

Aplikasi web untuk mencatat produk, stok, penjualan, dan laba warung.
Mobile-first (dipakai di HP), juga nyaman di laptop.

Tahap saat ini: **TAHAP 1 — setup proyek dan database** (selesai).
Sudah ada: scaffold React, 5 tabel, RLS, 4 fungsi RPC, 10 produk contoh.
Belum ada halaman login/produk/kasir — itu TAHAP 2 dan seterusnya.

## Yang dibutuhkan

- Node.js 20 atau lebih baru (`node -v` untuk cek)
- Akun Supabase (paket gratis cukup)
- Akun Cloudflare (nanti untuk deploy, setelah TAHAP 6)

## Langkah menjalankan (untuk pemula)

### 1. Pasang dependensi

Buka terminal di folder proyek, lalu:

```bash
npm install
```

### 2. Siapkan database Supabase

1. Buka [supabase.com](https://supabase.com), buat proyek baru (catat password database-nya).
2. Di menu kiri, pilih **SQL Editor** → **New query**.
3. Jalankan **tiga file ini, urut, satu per satu**. Caranya: buka file di editor teks,
   salin **seluruh isinya**, tempel ke SQL Editor, klik **Run**, tunggu tulisan
   "Success".

| Urutan | File | Isi |
| ------ | ---- | --- |
| 1 | `supabase/migrations/001_schema.sql` | 5 tabel, index, RLS, hak akses |
| 2 | `supabase/migrations/002_functions.sql` | trigger stok + 4 fungsi RPC |
| 3 | `supabase/migrations/003_seed.sql` | 3 kategori + 10 produk contoh |

> Jangan dibalik urutannya. `002` butuh tabel dari `001`, `003` butuh trigger dari `002`.
> Semua file aman dijalankan ulang; `003` otomatis dilewati kalau produk sudah ada.

### 3. Periksa hasil migrasi

Di **SQL Editor**, jalankan query ini satu per satu dan bandingkan hasilnya.

**a. Tabel dan RLS sudah ada (harus 5 baris, semuanya `true`):**

```sql
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public'
 order by tablename;
```

**b. Data contoh masuk (harus 10 baris, 2 di antaranya satuan `kg`):**

```sql
select nama, satuan, harga_modal, harga_jual, stok
  from public.products
 order by nama;
```

**c. Stok cocok dengan riwayat pergerakan (hasilnya harus 0 baris):**

```sql
select p.nama, p.stok, coalesce(sum(m.jumlah), 0) as total_pergerakan
  from public.products p
  left join public.stock_movements m on m.product_id = p.id
 group by p.id, p.nama, p.stok
having p.stok <> coalesce(sum(m.jumlah), 0);
```

**d. Fungsi RPC ada (harus 4 baris):**

```sql
select proname
  from pg_proc
 where proname in ('create_sale', 'cancel_sale', 'add_stock', 'adjust_stock')
 order by proname;
```

### 4. Isi kunci API

1. Di Supabase: **Project Settings** → **API**.
2. Salin file `.env.example` menjadi `.env.local` (nama file harus persis).
3. Isi dua baris:

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> **Penting:** pakai kunci **anon public** saja. Kunci `service_role` tidak boleh
> ditaruh di frontend — kunci itu bisa membaca dan menghapus semua data.

### 5. Jalankan aplikasi

```bash
npm run dev
```

Buka `http://localhost:5173`. Halaman pemeriksaan harus menampilkan dua tanda ✅:
kunci terbaca, dan tabel `categories` terbaca (3 baris).

### 6. Buat akun pemilik dan matikan pendaftaran publik

Aplikasi ini **tidak punya halaman daftar**. Akun dibuat manual:

1. Supabase Dashboard → **Authentication** → **Users** → **Add user** →
   **Create new user**.
2. Isi email dan password. **Centang "Auto Confirm User"** — kalau tidak dicentang,
   akun tidak bisa login sampai email dikonfirmasi.
3. Klik **Create user**. Akun ini dipakai bersama oleh pemilik dan adik.

Lalu tutup pintu pendaftaran:

1. **Authentication** → **Sign In / Providers** (di sebagian versi dashboard:
   **Providers** → **Email**).
2. Matikan **Allow new users to sign up** / **Enable sign ups**.
3. Simpan. Setelah ini tidak ada orang lain yang bisa membuat akun sendiri,
   walaupun tahu alamat aplikasinya.

Kalau mau lebih ketat: **Authentication** → **Users** → pastikan hanya ada satu akun.
Sesi login tetap tersimpan di HP/laptop, jadi tidak perlu login tiap hari.

## Perintah lain

```bash
npm run typecheck   # cek tipe TypeScript
npm run build       # build produksi ke folder dist/
npm run preview     # coba hasil build secara lokal
```

## Struktur folder

```
src/
  main.tsx              titik masuk: React Query + Router
  App.tsx               halaman pemeriksaan tahap 1 (sementara)
  index.css             Tailwind + token warna
  lib/supabase.ts       client Supabase (kunci anon saja)
supabase/migrations/
  001_schema.sql        tabel, index, RLS, hak akses
  002_functions.sql     trigger stok + RPC create_sale/cancel_sale/add_stock/adjust_stock
  003_seed.sql          3 kategori + 10 produk contoh (2 timbangan)
```

## Data contoh (003_seed.sql)

| Produk | Jenis | Satuan | Modal | Jual | Stok | Min |
| ------ | ----- | ------ | ----- | ---- | ---- | --- |
| Beras Premium | Sembako | kg | 12.000 | 13.500 | 25 | 5 |
| Telur Ayam | Sembako | kg | 26.000 | 29.000 | 12 | 3 |
| Gula Pasir 1kg | Sembako | bungkus | 15.000 | 17.000 | 20 | 5 |
| Minyak Goreng 1L | Sembako | bungkus | 16.000 | 18.500 | 18 | 4 |
| Masako Sapi 250g | Sembako | pcs | 2.500 | 3.000 | 30 | 6 |
| Indomie Goreng | Sembako | pcs | 2.800 | 3.500 | 40 | 10 |
| Aqua 600ml | Minuman | botol | 2.500 | 4.000 | 24 | 6 |
| Kopi Kapal Api Sachet | Minuman | pcs | 1.200 | 2.000 | 50 | 10 |
| Sabun Lifebuoy | Rumah Tangga | pcs | 3.500 | 5.000 | 15 | 4 |
| Rinso 800g | Rumah Tangga | bungkus | 17.000 | 20.000 | 8 | 3 |

## Aturan data yang penting

- Uang disimpan `numeric(14,2)`, stok `numeric(12,3)` — tidak memakai float.
- `products.stok` adalah cache; nilainya hanya berubah lewat trigger dari
  `stock_movements`. Jadi stok selalu sama dengan total riwayat pergerakan.
- Transaksi disimpan lewat fungsi `create_sale` (atomik: semua tersimpan atau semua batal).
- Harga jual dan harga modal dibekukan di `sale_items`, jadi mengubah harga produk
  tidak mengubah laba transaksi lama.
- Hapus fisik tabel tidak diizinkan. Produk dinonaktifkan lewat kolom `aktif`.
- Riwayat pergerakan stok tidak bisa diubah atau dihapus.

## Kalau ada masalah

| Gejala | Penyebab & solusi |
| ------ | ----------------- |
| Halaman bilang kunci ❌ | `.env.local` belum diisi, atau dev server perlu di-restart setelah mengubah env |
| "relation public.products does not exist" | `001_schema.sql` belum dijalankan |
| "function create_sale does not exist" | `002_functions.sql` belum dijalankan |
| Error "permission denied" saat uji dari SQL Editor | normal: RLS hanya mengizinkan pengguna login; uji lewat aplikasi, bukan SQL Editor |
| `add_stock` bilang "Harus login" | juga normal saat dipanggil dari SQL Editor; RPC itu khusus dipanggil aplikasi |
| Kunci ✅ tapi database ❌ "Could not find the table ... in the schema cache" | Migrasi belum dijalankan di proyek itu. Jalankan `001` → `002` → `003` di SQL Editor, lalu muat ulang halaman |
| Halaman bilang "permission denied for table products" | normal — itu bukti tabel ada dan anon memang dicabut izinnya oleh `001`. Halaman cek sudah menganggapnya ✅ |

## Rencana tahap

| Tahap | Isi | Status |
| ----- | --- | ------ |
| 1 | Setup proyek, database, RLS, RPC, seed | ✅ selesai |
| 2 | Login dan kerangka aplikasi (nav bawah/samping) | ✅ selesai |
| 3 | Produk, jenis, pencarian cepat, impor CSV | ✅ selesai |
| 4 | Stok: barang masuk, koreksi, riwayat | ✅ selesai |
| 5 | Kasir dan riwayat penjualan | ✅ selesai |
| 6 | Dashboard, laporan, ekspor CSV | ✅ selesai |
| 7 | Catatan pengeluaran & laba bersih | ✅ selesai |
| 8 | Catatan barang rusak/hilang | ✅ selesai |
| 9 | Daftar belanja & restock otomatis | ✅ selesai |
| 10 | Kasbon pelanggan | ✅ selesai |
| 11 | Foto produk (Storage + kompresi WebP) | ✅ selesai |
| 12 | Penyegaran UI (tema, navigasi, Beranda) — fase 1 | ✅ selesai |
| 13 | Layanan digital (pulsa, token listrik, DANA) + saldo | ✅ selesai |

## TAHAP 13 — Layanan digital

Saldo akun layanan **tidak disimpan sebagai kolom**. Saldo selalu dihitung dari
`sum(service_entries.jumlah)` lewat view `service_balances`, jadi bisa diaudit:
saldo harus sama dengan jumlah semua entri.

| Tabel | Isi |
| ----- | --- |
| `service_accounts` | akun saldo (Pulsa, Token Listrik, DANA) + `saldo_minimum` |
| `service_entries` | buku besar bertanda: `isi_saldo` (+), `penjualan` (−modal), `koreksi` (±) |
| `service_sale_items` | rincian satu transaksi layanan (nominal, harga jual, modal) |

Entri saldo dikunci trigger: tidak boleh diubah/dihapus. Transaksi layanan
tersimpan di `sales` dengan `jenis = 'layanan'` — **omzet barang tidak termasuk
layanan**; laba layanan masuk laba kotor dan laba bersih.

Langkah pasang:

1. Supabase → SQL Editor → New query → tempel isi `supabase/migrations/009_service.sql` → Run.
2. `npm run dev`, login, buka menu **Layanan** di Kasir.

Uji berantai: isi saldo Pulsa 100.000 → jual pulsa modal 20.000 → saldo 80.000 →
batalkan transaksi itu → saldo kembali 100.000.

Cek saldo langsung di SQL Editor:

```sql
select a.nama, a.saldo_minimum, coalesce(sum(e.jumlah), 0) as saldo_dari_entri
  from public.service_accounts a
  left join public.service_entries e on e.account_id = a.id
 group by a.id, a.nama, a.saldo_minimum
 order by a.nama;
```

PWA, deploy Cloudflare Pages, dan domain dikerjakan setelah TAHAP 6.

