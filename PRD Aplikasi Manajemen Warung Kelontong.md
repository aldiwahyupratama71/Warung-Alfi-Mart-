# PRD: Aplikasi Manajemen Warung Kelontong

Versi 1.0 · 7 Desember 2026 · Pemilik produk: pemilik warung

## 1. Ringkasan

Warung kelontong saat ini dicatat manual: stok, harga, penjualan, dan keuntungan tidak terpantau dan tidak tercatat dengan baik. Produk ini adalah aplikasi web responsif (HP dan laptop) untuk mencatat stok, melayani penjualan di kasir, mencari harga produk dengan cepat, dan melihat laporan untung-rugi.

**Tujuan:**

1. Semua penjualan dan perubahan stok tercatat otomatis dan akurat
2. Harga dan stok produk bisa dicari dalam hitungan detik oleh siapa pun yang melayani pelanggan
3. Pemilik dapat melihat omzet, modal, dan laba kapan saja
4. Biaya operasional serendah mungkin (target: hanya biaya domain)

**Bukan tujuan (versi 1.0):** integrasi pembayaran digital (verifikasi QRIS otomatis), struk, barcode, multi-cabang, mode offline.

## 2. Pengguna dan Konteks

| Pengguna | Peran | Kebutuhan utama |
| --- | --- | --- |
| Pemilik | Mengelola produk, stok, melihat laporan | Data akurat, laporan laba, kontrol harga |
| Adik pemilik | Melayani pelanggan di kasir | Cari harga cepat, catat penjualan tanpa bingung |

- Satu akun login dipakai bersama
- Perangkat: HP (utama saat melayani) dan laptop (laporan dan pengelolaan)
- Internet di warung stabil, jadi aplikasi online-only
- Jumlah produk: kurang dari 100
- Satuan: mayoritas satu harga per produk (pcs), sebagian timbangan (kg), misalnya telur dan beras
- Bahasa antarmuka: Indonesia. Mata uang: Rupiah. Zona waktu: Asia/Jakarta (WIB)

## 3. Ruang Lingkup

**Masuk (versi 1.0):** login, manajemen produk dan jenis, pencarian cepat, stok (barang masuk, koreksi, riwayat), kasir, riwayat penjualan dan pembatalan, dashboard dan laporan, impor produk CSV, ekspor data CSV, catatan pengeluaran, catatan barang rusak/hilang, daftar belanja, kasbon pelanggan, foto produk, penjualan layanan (pulsa, token listrik, DANA), arsip barang tidak laku, QR bayar, cetak daftar harga, PWA.

**Opsional setelah rilis:** Mode Kasir dengan PIN, daftar supplier.

**Tidak masuk:** struk, barcode, integrasi pembayaran digital, multi-pengguna dengan peran terpisah, mode offline.

## 4. Kebutuhan Fungsional

Prioritas: **P0** wajib, **P1** penting, **P2** opsional.

### FR-1 Login (P0)

- Login dengan email dan password
- Tidak ada pendaftaran publik; akun dibuat manual oleh pemilik di dashboard Supabase
- Semua halaman selain login hanya bisa dibuka setelah login; sesi tetap aktif di perangkat yang sama

**Kriteria diterima:** pengguna yang belum login selalu diarahkan ke halaman login; password salah menampilkan pesan jelas.

### FR-2 Pencarian Cepat (P0)

- Kolom pencarian tersedia di halaman Kasir, Produk, dan Stok
- Hasil muncul langsung saat mengetik, tidak peka huruf besar/kecil, cocok dengan sebagian kata ("mas" menemukan "Masako Sapi 250g")
- Setiap hasil menampilkan nama, jenis, **harga jual**, satuan, dan sisa stok dengan huruf besar
- Harga modal tidak ditampilkan di hasil pencarian

**Kriteria diterima:** mengetik "masako" menampilkan semua produk Masako dalam kurang dari 1 detik; produk nonaktif tidak muncul.

### FR-3 Manajemen Produk (P0)

- Tambah, ubah, dan nonaktifkan produk. Produk yang pernah terjual tidak boleh dihapus permanen
- Kolom: nama, jenis, satuan (pcs, kg, gram, liter, bungkus, dll), harga modal, harga jual, stok, stok minimum, status aktif
- Jenis/kategori bisa ditambah dari form produk
- Filter daftar berdasarkan jenis
- Impor produk dari CSV (kolom: nama, jenis, satuan, harga\_modal, harga\_jual, stok) dengan file contoh yang bisa diunduh

**Kriteria diterima:** harga jual dan modal tidak boleh negatif; nama produk tidak boleh kosong; impor CSV menampilkan ringkasan sukses dan baris yang gagal.

### FR-4 Manajemen Stok (P0)

- **Barang masuk:** pilih produk, jumlah, harga modal baru (opsional, jika diisi memperbarui harga modal produk), catatan
- **Koreksi stok:** isi stok sebenarnya hasil hitung fisik; sistem mencatat selisih
- **Riwayat pergerakan stok** per produk: masuk, keluar karena penjualan, koreksi, lengkap dengan tanggal dan catatan
- Produk dengan stok di bawah minimum ditandai merah dan muncul di dashboard

**Kriteria diterima:** setiap perubahan stok punya catatan riwayat; stok produk selalu sama dengan total pergerakan stoknya.

### FR-5 Kasir (P0)

- Cari produk lalu ketuk untuk memasukkan ke keranjang
- Ubah jumlah (mendukung desimal untuk produk timbangan, misal 1,5 kg), hapus item, subtotal per item, total
- Input uang diterima dengan tombol cepat (uang pas, 10rb, 20rb, 50rb, 100rb); kembalian dihitung otomatis
- Simpan transaksi sebagai satu kesatuan: penjualan, item penjualan, pengurangan stok, dan pergerakan stok tersimpan sekaligus atau batal sekaligus
- Harga jual dan harga modal saat transaksi disimpan di item penjualan
- Jika stok tidak cukup, tampilkan peringatan jelas namun beri opsi melanjutkan (stok sistem mungkin belum diperbarui)
- Setelah sukses, tampilkan konfirmasi dan keranjang kosong

**Kriteria diterima:** uang diterima kurang dari total tidak bisa disimpan; transaksi yang gagal tidak mengubah stok sedikit pun.

### FR-6 Riwayat Penjualan (P0)

- Daftar transaksi per hari beserta detail item
- Pembatalan transaksi: status menjadi batal, stok dikembalikan, tidak dihitung di laporan; wajib konfirmasi

### FR-7 Dashboard dan Laporan (P0)

- Dashboard: omzet, laba, dan jumlah transaksi hari ini; daftar stok menipis
- Laporan dengan filter periode (hari ini, 7 hari, bulan ini, rentang tanggal): omzet, modal, laba, jumlah transaksi, grafik omzet per hari
- Produk terlaris (jumlah terjual dan laba per produk)
- Hanya transaksi berstatus selesai yang dihitung
- Periode harian mengikuti zona waktu Asia/Jakarta

**Kriteria diterima:** angka laporan sama dengan penjumlahan item penjualan; membatalkan transaksi langsung mengubah laporan.

**Tambahan dari FR-11 sampai FR-14:** laporan juga menampilkan total pengeluaran, kerugian barang rusak/hilang, **laba bersih**, dan total kasbon yang belum dibayar.

**Warna grafik omzet dan laba:** setiap batang diberi warna menurut perbandingannya dengan rata-rata periode yang ditampilkan: **merah** (Rendah) jika di bawah 80% rata-rata, **kuning** (Sedang) 80% sampai 110%, **hijau** (Tinggi) di atas 110%. Aturan sama untuk grafik omzet dan laba, di Beranda maupun Laporan. Setiap batang menampilkan angkanya, legenda teks Rendah/Sedang/Tinggi ditampilkan, dan hari ini ditandai label tebal dengan garis hitam.

**Kriteria diterima:** periode dengan hari yang hampir sama ditampilkan kuning semua; batas 80% dan 110% disimpan sebagai konstanta yang mudah diubah; informasi tetap terbaca tanpa membedakan warna karena ada angka dan legenda.

**Tambahan dari FR-16 dan FR-18:** laporan memisahkan baris **Layanan** (uang diterima, modal terpakai, laba) dari omzet barang, dan menampilkan total penjualan per metode bayar.

### FR-8 Ekspor Data / Cadangan (P0)

- Tombol ekspor CSV untuk produk, penjualan beserta item, dan pergerakan stok
- Alasan P0: paket gratis Supabase tidak menyediakan backup otomatis, jadi pemilik harus rutin mengunduh cadangan

Data pengeluaran, kerugian barang, daftar belanja, pelanggan, dan kasbon (FR-11 sampai FR-14) juga ikut diekspor.

### FR-9 PWA (P1)

- Aplikasi dapat dipasang ke layar utama HP dengan nama dan ikon sendiri

### FR-10 Mode Kasir dengan PIN (P2)

- Tombol yang menyembunyikan harga modal, laba, dan menu Laporan; keluar dari mode ini memerlukan PIN
- Catatan: ini menyembunyikan tampilan, bukan pengaman data sejati, karena akun dipakai bersama

### FR-11 Catatan Pengeluaran (P1)

- Catat pengeluaran operasional: tanggal, kategori (listrik, air, sewa, gaji, kemasan/plastik, transport, lainnya), jumlah, catatan
- Daftar pengeluaran per bulan dengan total per kategori; bisa diubah atau dibatalkan (status aktif, tanpa hapus permanen)
- Laporan menampilkan **laba bersih** = laba kotor − pengeluaran − kerugian barang (FR-12)

**Kriteria diterima:** jumlah wajib lebih dari 0; pengeluaran yang dibatalkan tidak dihitung; laba bersih langsung berubah setelah pengeluaran dicatat.

### FR-12 Barang Rusak atau Hilang (P1)

- Catat produk, jumlah, jenis (rusak, hilang, kedaluwarsa), dan catatan
- Stok berkurang dan tercatat di riwayat pergerakan stok; nilai kerugian = jumlah × harga modal saat pencatatan
- Daftar kejadian per periode dengan total kerugian, yang ikut dihitung di laporan

**Kriteria diterima:** kerugian tidak masuk omzet; jumlah melebihi stok sistem menampilkan peringatan yang harus dikonfirmasi.

### FR-13 Daftar Belanja (P1)

- Saran otomatis: produk aktif dengan stok di bawah atau sama dengan stok minimum, dengan jumlah saran bawaan = 2 × stok minimum − stok saat ini (bisa diubah)
- Daftar belanja tersimpan: tambah item dari katalog atau nama bebas, ubah jumlah, centang sudah dibeli, hapus item
- Tombol salin daftar sebagai teks rapi untuk WhatsApp
- Item yang sudah dibeli dapat langsung dilanjutkan ke form Barang Masuk

**Kriteria diterima:** produk dengan stok di atas minimum tidak muncul di saran; daftar tetap tersimpan sampai item dihapus.

### FR-14 Kasbon Pelanggan (P1)

- Data pelanggan: nama, telepon (opsional), catatan
- Di Kasir tersedia pilihan pembayaran **Tunai** atau **Kasbon**. Kasbon wajib memilih pelanggan; uang diterima boleh 0 atau sebagian, sisanya masuk saldo hutang
- Saldo per pelanggan = total hutang − total pembayaran; daftar pelanggan berhutang diurutkan dari saldo terbesar
- Catat pembayaran kasbon (penuh atau cicilan) dengan tanggal dan catatan; riwayat tersedia per pelanggan
- Tombol salin ringkasan kasbon sebagai teks pengingat untuk WhatsApp
- Membatalkan transaksi kasbon ikut membalik catatan hutangnya
- Laporan menampilkan total kasbon yang belum dibayar

**Kriteria diterima:** pembayaran yang melebihi saldo ditolak; total kasbon di laporan sama dengan jumlah saldo semua pelanggan; omzet dan laba tetap dihitung saat barang terjual.

### FR-15 Foto Produk (P1)

- Setiap produk boleh punya satu foto, diambil dari kamera HP atau dipilih dari galeri
- Foto diperkecil otomatis di browser (sisi terpanjang 600 px, format WebP, target di bawah 100 KB) sebelum diunggah ke Supabase Storage
- Foto tampil sebagai gambar kecil di hasil pencarian, daftar produk, dan Kasir; produk tanpa foto menampilkan kotak berisi huruf pertama nama produk
- Mengganti atau menghapus foto juga menghapus berkas lamanya dari Storage

**Kriteria diterima:** foto yang melebihi batas ukuran ditolak dengan pesan jelas; pencarian tetap menampilkan hasil dalam kurang dari 1 detik walaupun ada foto; produk tanpa foto tetap tampil rapi.

### FR-16 Layanan Digital: Pulsa, Token Listrik, DANA (P1)

- Hanya **pencatatan**: aplikasi tidak terhubung ke penyedia, pengisian tetap dilakukan di aplikasi agen
- Tombol **Layanan** di Kasir membuka form singkat: akun/jenis (Pulsa, Token Listrik, DANA, lainnya), nominal, harga jual (yang dibayar pelanggan), modal (yang memotong saldo), dan catatan (nomor tujuan, opsional). Layanan disimpan sebagai transaksi terpisah, tidak dicampur ke keranjang barang
- Setiap akun layanan punya **saldo deposit**: isi saldo menambah, setiap penjualan mengurangi sebesar modal, dan koreksi saldo bisa dilakukan jika angkanya berbeda dengan aplikasi agen
- Halaman Saldo Layanan: saldo tiap akun, riwayat entri, batas saldo minimum, dan peringatan saldo menipis di Beranda
- Metode bayar sama dengan transaksi barang (tunai, QRIS, transfer, kasbon)
- Laporan memisahkan baris **Layanan**: omzet barang tidak termasuk layanan, dan laba layanan (harga jual − modal) masuk ke laba kotor

**Kriteria diterima:** saldo akun sama dengan jumlah semua catatannya; membatalkan penjualan layanan mengembalikan saldo; saldo tidak cukup menampilkan peringatan yang harus dikonfirmasi; nominal penuh layanan tidak membesarkan omzet barang.

### FR-17 Arsip Produk dan Barang Tidak Laku (P1)

- Daftar **Barang tidak laku**: produk aktif tanpa penjualan selama periode pilihan (30, 60, atau 90 hari; bawaan 30) dan sudah dibuat lebih lama dari periode itu, lengkap dengan stok, tanggal terakhir terjual, dan nilai modal yang tertahan (stok × harga modal)
- Aksi **Arsipkan**: produk hilang dari Kasir, pencarian, saran Daftar Belanja, dan Cetak Daftar Harga, tetapi riwayat dan laporan lama tetap utuh
- Jika produk masih punya stok saat diarsipkan, pengguna memilih: catat sisa stok sebagai kerugian (rusak, kedaluwarsa, hilang) atau biarkan
- Tab **Arsip** untuk melihat dan memulihkan produk
- Catatan di halaman: barang musiman bisa tampak tidak laku padahal tidak

**Kriteria diterima:** produk yang pernah terjual tidak bisa dihapus permanen; produk arsip yang dipulihkan tampil normal kembali; pengarsipan dengan pencatatan kerugian mengosongkan stok dan menambah catatan kerugian dalam satu transaksi.

### FR-18 QR Bayar dan Metode Bayar Non-Tunai (P1)

- Menu **QR Bayar** menyimpan beberapa gambar QR dengan label (misalnya QRIS toko, rekening bank, DANA): unggah dari galeri atau kamera, ganti, urutkan, hapus
- Gambar disimpan di bucket Storage **privat** `qr-bayar` (terpisah dari foto produk), hanya bisa dilihat pengguna yang login lewat tautan sementara
- Di Kasir, metode bayar menjadi **Tunai, QRIS, Transfer, Kasbon**. Untuk QRIS dan Transfer, aplikasi menampilkan QR yang dipilih dengan besar, dan total belanja besar-besar di bawahnya karena QR statis tidak membawa nominal
- Aplikasi **tidak memverifikasi** pembayaran; tampil pengingat untuk mengecek notifikasi atau mutasi bank sebelum menyimpan
- Uang laci hanya dihitung dari pembayaran tunai; laporan menampilkan total per metode bayar

**Kriteria diterima:** QR tidak bisa dibuka tanpa login; uang diterima untuk QRIS dan Transfer otomatis sama dengan total; laporan memisahkan tunai dan non-tunai. QR dari ATM atau aplikasi bank pribadi perlu diuji dengan beberapa aplikasi pembayaran pelanggan.

### FR-19 Cetak Daftar Harga (P2)

- Halaman pilih jenis (semua atau sebagian), pratinjau tabel per jenis (nama, satuan, harga jual), dan tanggal cetak
- Hanya produk aktif; **harga modal tidak pernah ikut**; produk timbangan tertulis per kg
- Gaya cetak A4 hitam putih tanpa menu dan tombol; tombol Cetak memakai fungsi cetak browser yang juga bisa menyimpan sebagai PDF

**Kriteria diterima:** hasil cetak muat rapi di A4 walau produk puluhan; produk arsip tidak ikut tercetak.

FR-20 Kerangka Navigasi: Sidebar, Navbar, dan Navigasi Bawah HP (P1)
Sidebar laptop (sudah dibuat): Beranda di paling atas tanpa judul grup, lalu tiga grup:

• Harian: Kasir, Produk, Stok (selalu terbuka)
• Keuangan: Laporan, Pengeluaran, Kasbon Pelanggan, Saldo Layanan, QR & Rekening Bayar
• Kelola Barang: Daftar Belanja, Barang Rusak/Hilang, Barang Tidak Laku, Cetak Daftar Harga
• Grup Keuangan dan Kelola Barang bisa dilipat dan pilihannya diingat; grup yang berisi halaman aktif otomatis terbuka; badge total tampil di judul grup yang terlipat; sidebar bisa diciutkan menjadi kolom ikon
Navbar atas laptop:
• Tanggal hari ini dan judul halaman
• Pencarian cepat produk (tombol / atau Ctrl+K): foto kecil, nama, jenis, harga jual, satuan, stok; harga modal tidak pernah tampil; disembunyikan di halaman Kasir
• Aksi cepat: Transaksi baru, Layanan (pulsa/token/DANA), Barang masuk, Catat pengeluaran
• Lonceng peringatan: stok menipis, saldo layanan di bawah batas minimum, dan total kasbon yang belum dibayar, dari data yang sudah ada
• Indikator koneksi: titik hijau saat terhubung; pita peringatan saat koneksi putus karena aplikasi hanya bisa dipakai online
• Menu akun: email, Pengaturan, Keluar, dan Mode Kasir saat fitur itu ada (FR-10)
HP:
• Bar atas tipis berisi judul halaman, ikon pencarian layar penuh, lonceng, dan avatar akun; tidak ada Aksi cepat
• Navigasi bawah berbentuk kapsul hitam dengan lima item (Beranda, Kasir, Produk, Stok, Lainnya), label selalu tampil, dan lampu biru langit pada tab aktif
• Halaman Lainnya memuat grup Keuangan dan Kelola Barang dengan item yang sama seperti sidebar
Kriteria diterima: tiap menu hanya muncul di satu tempat dan daftar menu berasal dari satu konfigurasi; tab aktif mengikuti alamat halaman (termasuk saat refresh atau membuka tautan langsung); navbar dan navigasi bawah tidak tampil di halaman Login; navigasi bawah tidak menutupi tombol Simpan Transaksi di Kasir; pencarian di navbar tidak pernah menampilkan harga modal; seluruh navigasi bisa dipakai dengan keyboard.

## 5. Aturan Bisnis

1. **Laba transaksi** = jumlah dari (harga jual − harga modal) × jumlah per item, memakai harga saat transaksi
2. **Subtotal item** = harga jual × jumlah, dibulatkan ke rupiah terdekat
3. **Harga modal produk** = harga modal pembelian terakhir (bukan rata-rata)
4. **Stok** dihitung dari pergerakan stok; penjualan mengurangi, barang masuk menambah, koreksi menyesuaikan
5. **Produk timbangan** memakai jumlah desimal tiga digit; harga jual per satuan (per kg)
6. **Transaksi batal** mengembalikan stok dan dikeluarkan dari semua laporan
7. **Stok boleh minus** hanya lewat peringatan yang dikonfirmasi pengguna

**Aturan tambahan (FR-11 sampai FR-14):**

- **Laba bersih** = laba kotor − pengeluaran aktif − nilai kerugian barang, pada periode yang sama
- **Nilai kerugian** = jumlah × harga modal saat pencatatan; kerugian tidak masuk omzet dan mengurangi stok lewat pergerakan stok
- **Penjualan kasbon** dicatat seperti penjualan tunai (total, laba, pengurangan stok); selisih yang belum dibayar masuk saldo hutang pelanggan
- **Saldo kasbon** = total hutang − total pembayaran; pembayaran melebihi saldo ditolak
- **Saran daftar belanja:** stok ≤ stok minimum, jumlah saran = 2 × stok minimum − stok saat ini
- Pengeluaran, pelanggan, dan transaksi kasbon tidak dihapus permanen; dibatalkan lewat status

**Aturan tambahan (FR-16 sampai FR-19):**

- **Penjualan layanan** dicatat sebagai transaksi terpisah (`sales.jenis` = layanan); omzet barang tidak termasuk layanan, sedangkan laba layanan = harga jual − modal masuk ke laba kotor dan laba bersih
- **Saldo akun layanan** = jumlah semua catatannya (isi saldo positif, penjualan negatif sebesar modal, koreksi bertanda); pembatalan penjualan layanan mengembalikan saldo
- **Metode bayar:** tunai, QRIS, transfer, kasbon; uang laci hanya dari tunai; QRIS dan transfer hanya dicatat, tidak diverifikasi aplikasi
- **Barang tidak laku:** produk aktif tanpa penjualan selama periode pilihan; nilai tertahan = stok × harga modal
- **Arsip:** produk yang pernah terjual tidak dihapus permanen, hanya diarsipkan dan bisa dipulihkan

## 6. Alur Pengguna Utama

**A. Cek harga (adik saat melayani):** buka aplikasi → ketik nama produk → harga dan stok langsung terlihat.

**B. Penjualan:** menu Kasir → cari dan pilih produk → isi jumlah → pilih uang diterima → lihat kembalian → Simpan Transaksi.

**C. Barang masuk:** menu Stok → Barang Masuk → pilih produk, jumlah, harga modal baru → simpan.

**D. Lihat untung:** menu Laporan → pilih periode → lihat omzet, modal, dan laba.

**E. Cadangan mingguan:** menu Laporan atau Pengaturan → Ekspor Data → simpan file CSV di Google Drive atau laptop.

**F. Catat pengeluaran:** menu Lainnya → Pengeluaran → pilih kategori, isi jumlah dan catatan → simpan; laba bersih di laporan ikut berubah.

**G. Barang rusak/hilang:** menu Lainnya → Barang Rusak/Hilang → cari produk, isi jumlah dan jenisnya → simpan; stok berkurang dan kerugian tercatat.

**H. Belanja kulakan:** menu Lainnya → Daftar Belanja → lihat saran stok menipis → salin ke WhatsApp → setelah barang datang, centang dan lanjut ke Barang Masuk.

**I. Kasbon:** di Kasir pilih pembayaran Kasbon dan pelanggan → simpan; saat pelanggan membayar, buka Lainnya → Kasbon → pilih pelanggan → Catat Pembayaran.

**J. Jual token atau pulsa:** di Kasir tekan Layanan → pilih akun, isi nominal, harga jual, dan modal → pilih metode bayar → simpan; saldo akun berkurang otomatis.

**K. Isi saldo layanan:** menu Lainnya → Saldo Layanan → pilih akun → Isi Saldo.

**L. Bayar dengan QRIS:** di Kasir pilih metode QRIS → pilih QR → tunjukkan layar ke pelanggan → cek notifikasi bank → simpan.

**M. Rapikan barang tidak laku:** Produk → Barang tidak laku → pilih Arsipkan, lalu catat sisa stok sebagai kerugian jika perlu.

**N. Cetak daftar harga:** menu Lainnya → Cetak Daftar Harga → pilih jenis → Cetak atau simpan PDF.

## 7. Desain Antarmuka

Gambaran desain (Kasir, Stok, Laporan) sudah dibuat: [Desain Halaman Aplikasi Warung Kelontong](https://claude.ai/artifact/RoJuhjNXJBfhFKRYLTp2cx). Prinsip: mobile-first, tombol dan huruf besar, palet hitam, putih, dan biru langit (#38BDF8, dengan teks hitam di atas biru); merah, kuning, dan hijau hanya untuk grafik omzet/laba dan peringatan stok; ikon Lucide selalu disertai label teks, navigasi bawah di HP (Beranda, Kasir, Produk, Stok, Lainnya; Laporan dibuka dari Beranda) dan menu samping di laptop. Layar Produk (form tambah/ubah) dan Riwayat Penjualan mengikuti gaya yang sama.

**Menu tambahan:** navigasi bawah memuat item **Lainnya**, berisi Pengeluaran, Barang Rusak/Hilang, Daftar Belanja, Kasbon, Saldo Layanan, QR Bayar, dan Cetak Daftar Harga. Layar-layar ini belum ada di gambar desain.

## 8. Kebutuhan Non-Fungsional

- **Kinerja:** hasil pencarian tampil kurang dari 1 detik; simpan transaksi kurang dari 2 detik pada koneksi normal
- **Keamanan:** Row Level Security aktif di semua tabel; hanya pengguna yang login yang bisa membaca dan menulis; kunci `service_role` tidak boleh ada di kode frontend; hanya kunci publik (anon) yang dipakai di React
- **Akurasi:** nilai uang dan stok memakai tipe numerik database, bukan angka desimal biasa (float)
- **Kegunaan:** dapat dipakai satu tangan di HP, tombol minimal 44 px, kontras teks memadai
- **Ketersediaan:** target pemakaian harian tanpa gangguan; hindari proyek terjeda dengan membuka aplikasi minimal sekali seminggu
- **Portabilitas:** data di PostgreSQL biasa sehingga bisa dipindah ke penyedia lain

## 9. Arsitektur dan Tech Stack

| Lapisan | Pilihan | Catatan |
| --- | --- | --- |
| Frontend | React + Vite + TypeScript + Tailwind CSS | Aplikasi satu halaman (SPA) |
| Routing | React Router |  |
| Data fetching | TanStack Query | Cache dan penyegaran data |
| Backend, database, login | Supabase (PostgreSQL + Auth + API otomatis) | Paket Free |
| Logika transaksi | Fungsi SQL (RPC) di Supabase | Menjamin simpan atomik |
| Hosting frontend | Cloudflare Pages (gratis) | Lihat catatan di bawah |
| Domain | `.my.id` | Bandingkan harga registrar sebelum membeli |
| Kode | GitHub (repo private) | Deploy otomatis dari GitHub |

**Alur:** browser (React) → Supabase API (diperiksa login dan RLS) → PostgreSQL.

**Catatan hosting:** sepengetahuanku paket gratis Vercel (Hobby) ditujukan untuk penggunaan non-komersial, sedangkan warung adalah usaha. Karena itu dipilih Cloudflare Pages. Cek ketentuan terbaru sebelum memutuskan.

**Batas paket gratis Supabase (hasil pengecekan):** database 500 MB, 2 proyek aktif, proyek dijeda jika tidak aktif seminggu, dan tidak ada backup otomatis. Semuanya masih memadai untuk warung dengan kurang dari 100 produk, dengan syarat disiplin ekspor cadangan.

## 10. Model Data

Semua tabel memiliki `id` (uuid) dan `dibuat_pada` (timestamptz).

| Tabel | Kolom utama |
| --- | --- |
| `categories` | nama (unik) |
| `products` | nama, category\_id, satuan, harga\_modal numeric(14,2), harga\_jual numeric(14,2), stok numeric(12,3), stok\_minimum numeric(12,3), aktif boolean |
| `stock_movements` | product\_id, tipe (masuk / keluar / koreksi), jumlah numeric(12,3) (bertanda), harga\_modal numeric, catatan, sale\_id (opsional) |
| `sales` | waktu, total numeric, total\_laba numeric, uang\_diterima numeric, kembalian numeric, status (selesai / batal) |
| `sale_items` | sale\_id, product\_id, jumlah numeric(12,3), harga\_jual\_saat\_itu numeric, harga\_modal\_saat\_itu numeric |

**Tabel tambahan (FR-11 sampai FR-14):**

| Tabel | Kolom utama |
| --- | --- |
| `expenses` | tanggal, kategori, jumlah numeric(14,2), catatan, aktif boolean |
| `shopping_items` | product\_id (opsional), nama, jumlah numeric(12,3), satuan, sudah\_dibeli boolean, catatan |
| `customers` | nama, telepon, catatan, aktif boolean |
| `debt_entries` | customer\_id, tipe (hutang / bayar), jumlah numeric(14,2), sale\_id (opsional), catatan, waktu |

**Perubahan pada tabel yang ada:** `sales` mendapat kolom `metode_bayar` (tunai / kasbon) dan `customer_id` (opsional); `stock_movements.tipe` ditambah nilai `rusak`, `hilang`, dan `kedaluwarsa`.

**Foto produk (FR-15):** tabel `products` mendapat kolom `foto_path` (opsional). Berkas disimpan di bucket Storage `product-photos` (baca publik, tulis hanya oleh pengguna yang login). Kuota paket Free: 1 GB file storage, terpisah dari 500 MB database.

**Tabel tambahan (FR-16 sampai FR-18):**

| Tabel | Kolom utama |
| --- | --- |
| `service_accounts` | nama, saldo\_minimum numeric(14,2), aktif boolean |
| `service_entries` | account\_id, tipe (isi\_saldo / penjualan / koreksi), jumlah numeric(14,2) bertanda, sale\_id (opsional), catatan, waktu |
| `service_sale_items` | sale\_id, account\_id, jenis, nominal numeric(14,2), harga\_jual numeric(14,2), modal numeric(14,2), catatan |
| `qr_codes` | label, file\_path, aktif boolean, urutan integer |

**Perubahan pada tabel yang ada:** `sales` mendapat kolom `jenis` (barang / layanan, bawaan barang), dan nilai `metode_bayar` bertambah menjadi tunai, qris, transfer, kasbon. Gambar QR disimpan di bucket Storage privat `qr-bayar`.

**Fungsi database (RPC):**

- `create_sale(items jsonb, uang_diterima numeric)`: membuat penjualan, item, mengurangi stok, mencatat pergerakan stok, menghitung total dan laba, dalam satu transaksi
- `cancel_sale(sale_id uuid)`: mengubah status menjadi batal dan mengembalikan stok
- `add_stock(product_id uuid, jumlah numeric, harga_modal numeric, catatan text)`: barang masuk
- `adjust_stock(product_id uuid, stok_sebenarnya numeric, catatan text)`: koreksi stok

**Fungsi tambahan:** `record_loss(product_id, jumlah, tipe, catatan)` dan `pay_debt(customer_id, jumlah, catatan)`; `create_sale` diperluas dengan `metode_bayar` dan `customer_id`; `cancel_sale` ikut membalik catatan hutang.

**Fungsi tambahan (FR-16 dan FR-17):** `create_service_sale(...)`, `top_up_service(account_id, jumlah, catatan)`, `adjust_service_balance(account_id, saldo_sebenarnya, catatan)`, dan `archive_product(product_id, catat_kerugian, tipe)`; `cancel_sale` ikut mengembalikan saldo layanan.

**Keamanan data:** RLS aktif; kebijakan: hanya peran `authenticated` yang boleh `select`, acc`insert`, `update`; penghapusan fisik dibatasi (gunakan kolom `aktif`). Pendaftaran publik dimatikan di pengaturan Auth Supabase.

## 11. Hosting, Domain, dan Biaya

| Item | Perkiraan biaya |
| --- | --- |
| Supabase Free | Rp 0 |
| Cloudflare Pages | Rp 0 |
| Domain `.my.id` | Sekitar belasan sampai puluhan ribu rupiah per tahun (harga tiap registrar berbeda) |
| **Total** | Praktis hanya domain |

Opsi berbayar jika perlu: Supabase Pro dari sekitar $25 per bulan (tidak dijeda, ada backup harian). Tidak diperlukan untuk skala warung ini.

## 12. Rencana Rilis

| Tahap | Isi | Hasil |
| --- | --- | --- |
| M0 | Siapkan akun GitHub, Supabase, Cloudflare | Akun siap |
| M1 | Setup proyek, database, RLS, fungsi RPC | Fondasi berjalan |
| M2 | Login dan layout | Kerangka aplikasi |
| M3 | Produk, jenis, pencarian, impor CSV | Katalog harga bisa dipakai |
| M4 | Stok | Stok terpantau |
| M5 | Kasir dan riwayat penjualan | Penjualan tercatat |
| M6 | Dashboard, laporan, ekspor data | Laba terlihat |
| M7 | PWA, penyempurnaan, deploy, domain | Aplikasi online |
| M8 | Input data awal dan uji paralel dengan catatan manual selama 1 minggu | Siap dipakai penuh |

**Fitur tambahan (FR-11 sampai FR-14)** dikerjakan setelah M6 dan sebelum M7: M6a Pengeluaran dan laba bersih (Prompt 7), M6b Barang rusak/hilang (Prompt 8), M6c Daftar belanja (Prompt 9), M6d Kasbon (Prompt 10). M6e Foto produk (Prompt 11), M6f Penyegaran UI (Prompt 12), M6g Layanan digital (Prompt 13), M6h Arsip barang tidak laku (Prompt 14), M6i QR bayar dan metode bayar (Prompt 15), M6j Cetak daftar harga (Prompt 16). Penyempurnaan dan deploy (M7) menjadi Prompt 17.

## 13. Indikator Keberhasilan

- Seluruh penjualan harian tercatat di aplikasi setelah minggu uji coba
- Selisih omzet aplikasi dengan catatan manual kurang dari 1% selama uji paralel
- Cek harga produk selesai dalam kurang dari 5 detik
- Pencatatan satu transaksi kurang dari 30 detik
- Stok fisik dan stok aplikasi cocok pada penghitungan ulang bulanan
- Pemilik mengunduh cadangan CSV minimal seminggu sekali

## 14. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Proyek Supabase Free dijeda | Aplikasi tidak bisa dipakai sementara | Buka aplikasi rutin; perhatikan email peringatan; pulihkan dari dashboard |
| Tidak ada backup otomatis | Data hilang jika terjadi masalah | Ekspor CSV mingguan; pertimbangkan upgrade ke Pro |
| RLS salah konfigurasi | Data terbuka | Audit keamanan di tahap M7; jangan taruh kunci rahasia di frontend |
| Stok tidak sinkron dengan fisik | Laporan tidak akurat | Fitur koreksi stok; hitung fisik berkala |
| Input harga modal salah | Laba keliru | Pengecekan saat input data awal; riwayat harga modal tersimpan |
| Akun dipakai bersama | Adik bisa melihat modal dan laba | Opsional Mode Kasir (FR-10) |
| Kode dari AI agent berantakan | Sulit dirawat | Kerjakan per tahap, tes tiap tahap, commit rutin |

**Risiko fitur tambahan:**

- Pengeluaran tidak dicatat rutin, sehingga laba bersih terlihat lebih besar dari kenyataan. Mitigasi: biasakan mencatat setiap hari
- Kasbon salah catat atau tidak ditagih, sehingga piutang membesar. Mitigasi: pengingat WhatsApp dan cek saldo mingguan; belum ada batas hutang per pelanggan di versi ini
- Perubahan fungsi `create_sale` untuk kasbon merusak Kasir. Mitigasi: uji ulang transaksi tunai dan pembatalan setelah Prompt 10

**Risiko foto produk:** foto hanya ada di Supabase Storage dan tidak ikut ekspor CSV, sehingga foto yang hilang harus diambil ulang. Mitigasi: unduh foto berkala dari dashboard Supabase; foto diperkecil agar jauh di bawah kuota 1 GB.

**Risiko layanan, QR, dan arsip:**

- Modal atau harga jual layanan salah ketik, sehingga saldo dan laba layanan meleset. Mitigasi: cocokkan saldo aplikasi dengan aplikasi agen secara berkala dan gunakan koreksi saldo
- Pelanggan menunjukkan bukti bayar palsu untuk QRIS atau transfer. Mitigasi: selalu cek notifikasi atau mutasi bank sebelum menyimpan; aplikasi tidak memverifikasi
- Gambar QR memuat nama dan data rekening. Mitigasi: bucket privat dengan tautan sementara; jangan masukkan ke ekspor atau repo
- Barang musiman terlihat tidak laku lalu diarsipkan terlalu cepat. Mitigasi: arsip bisa dipulihkan dan riwayat tidak hilang
- Perubahan Kasir untuk layanan dan QR merusak alur lama. Mitigasi: uji ulang transaksi tunai, kasbon, dan pembatalan setelah Prompt 13 dan 15

## 15. Asumsi dan Pertanyaan Terbuka

**Asumsi:** pembayaran lewat tunai, QRIS, transfer, atau kasbon (QRIS dan transfer hanya dicatat, tanpa integrasi pembayaran); satu akun dipakai bersama; tidak ada struk dan barcode di versi 1.0; data awal dimasukkan lewat form atau impor CSV.

**Perlu diputuskan pemilik:**

1. Pembulatan harga: ke rupiah terdekat (default) atau ke kelipatan Rp 100?
2. Apakah Mode Kasir dengan PIN dibutuhkan sejak awal?
3. Apakah harga modal memakai pembelian terakhir (default) atau rata-rata?

## 16. Prompt untuk AI Agent (Antigravity)

Jalankan berurutan, satu tahap per sesi. Setelah tiap tahap: tes di browser, perbaiki, commit ke GitHub. Jangan menempelkan password atau kunci rahasia di chat.

### Prompt 0: Aturan Proyek

```
Kamu senior full-stack developer. Kita membangun aplikasi web manajemen warung kelontong untuk satu pemilik toko kecil di Indonesia. Acuanmu adalah PRD yang akan kutempelkan.

KONTEKS: kurang dari 100 produk, 1 akun bersama (pemilik dan adik), dipakai di HP dan laptop (mobile-first), UI Bahasa Indonesia, mata uang Rupiah (Rp 12.500), zona waktu Asia/Jakarta. Online-only. Tanpa struk dan barcode; QRIS dan transfer hanya dicatat, tanpa integrasi pembayaran digital.

STACK (wajib): React + Vite + TypeScript + Tailwind CSS, React Router, TanStack Query, Supabase (PostgreSQL + Auth, RLS aktif), deploy ke Cloudflare Pages.

ATURAN:
1. Kerjakan HANYA tahap yang kuminta, tanpa fitur tambahan.
2. Tulis rencana singkat (file yang dibuat/diubah) dan tunggu persetujuanku sebelum menulis kode.
3. Kode sederhana dan rapi, komentar singkat berbahasa Indonesia di bagian penting.
4. Rahasia di .env.local, sediakan .env.example. Frontend hanya memakai kunci anon; JANGAN pernah memakai service_role di frontend.
5. Nilai uang dan stok memakai tipe numeric di database, hindari float.
6. Setelah selesai, jelaskan cara menjalankan dan mengetes dengan bahasa untuk pemula.

Balas dengan ringkasan pemahamanmu dan pertanyaan klarifikasi. Jangan menulis kode dulu.
```

### Prompt 1: Setup Proyek dan Database

```
TAHAP 1: Setup proyek dan database.

1. Inisialisasi React + Vite + TypeScript + Tailwind, struktur folder rapi, React Router, TanStack Query.
2. Hubungkan ke Supabase lewat environment variable (.env.local + .env.example).
3. Buat file SQL migrasi: tabel categories, products, stock_movements, sales, sale_items sesuai bagian Model Data di PRD (uuid, numeric, timestamptz).
4. Aktifkan RLS di semua tabel: hanya peran authenticated yang boleh select/insert/update; tidak ada hapus fisik untuk products, sales, sale_items.
5. Buat fungsi SQL (RPC): create_sale, cancel_sale, add_stock, adjust_stock. Masing-masing berjalan dalam satu transaksi, memvalidasi input (jumlah > 0, produk aktif), dan mencatat stock_movements. create_sale menyimpan harga jual dan modal saat itu di sale_items serta menghitung total dan total_laba.
6. Seed 10 produk contoh, termasuk 2 produk timbangan (telur per kg, beras per kg).
7. Jelaskan cara menjalankan migrasi di Supabase dan cara mematikan pendaftaran publik di pengaturan Auth.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 2: Login dan Layout

```
TAHAP 2: Login dan kerangka aplikasi.

1. Halaman login email + password (Supabase Auth). Tanpa pendaftaran publik.
2. Semua rute lain diproteksi; belum login diarahkan ke /login. Sesi tetap aktif.
3. Layout responsif: di HP navigasi bawah (Beranda, Kasir, Produk, Stok; Laporan dibuka dari Beranda), di laptop menu samping. Tombol Keluar.
4. Halaman placeholder tiap menu.
5. Gaya: mobile-first, huruf dan tombol besar (min 44 px), palet hitam, putih, dan biru langit #38BDF8 (teks hitam di atas biru), merah/kuning/hijau hanya untuk grafik dan peringatan, font Inter.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 3: Produk, Pencarian, Impor CSV

```
TAHAP 3: Manajemen produk dan pencarian cepat.

1. Halaman Produk: daftar (nama, jenis, harga jual, stok, satuan), tambah, ubah, nonaktifkan. Jangan hapus permanen.
2. Form produk: nama, jenis (pilih atau buat baru), satuan, harga modal, harga jual, stok awal, stok minimum. Validasi: nama wajib, harga tidak negatif.
3. Komponen pencarian cepat yang dipakai di Kasir, Produk, dan Stok: hasil muncul saat mengetik, tidak peka huruf besar/kecil, cocok sebagian kata, produk nonaktif tidak muncul.
4. Hasil pencarian menampilkan besar: nama, jenis, HARGA JUAL, satuan, sisa stok. Harga modal TIDAK ditampilkan.
5. Filter berdasarkan jenis.
6. Impor CSV (kolom: nama, jenis, satuan, harga_modal, harga_jual, stok) dengan file template yang bisa diunduh dan ringkasan sukses/gagal per baris.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 4: Stok

```
TAHAP 4: Manajemen stok.

1. Halaman Stok: daftar produk dengan stok; stok di bawah minimum ditandai merah.
2. Form Barang Masuk (panggil RPC add_stock): produk, jumlah, harga modal baru (opsional, jika diisi memperbarui harga modal produk), catatan.
3. Form Koreksi Stok (RPC adjust_stock): isi stok sebenarnya, sistem mencatat selisih.
4. Riwayat pergerakan stok per produk (masuk, keluar, koreksi) dengan tanggal dan catatan.
5. Pesan error ramah jika RPC gagal.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 5: Kasir dan Riwayat Penjualan

```
TAHAP 5: Kasir.

1. Layout fokus HP: pencarian di atas, ketuk hasil untuk masuk keranjang.
2. Keranjang: ubah jumlah (desimal untuk produk timbangan), hapus item, subtotal per item (dibulatkan ke rupiah terdekat), total.
3. Uang diterima dengan tombol cepat (uang pas, 10rb, 20rb, 50rb, 100rb) dan kembalian otomatis. Blokir simpan jika uang kurang dari total.
4. Simpan lewat RPC create_sale (satu transaksi). Jika stok tidak cukup, tampilkan peringatan dengan opsi lanjut.
5. Setelah sukses: konfirmasi, keranjang kosong.
6. Riwayat Penjualan: daftar per hari, detail item, tombol Batalkan (RPC cancel_sale) dengan konfirmasi.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 6: Dashboard, Laporan, Ekspor Data

```
TAHAP 6: Dashboard, laporan, ekspor.

1. Dashboard: omzet, laba, jumlah transaksi hari ini; daftar stok menipis.
2. Laporan dengan filter periode (hari ini, 7 hari, bulan ini, rentang tanggal): omzet, modal, laba, jumlah transaksi, grafik omzet per hari (batang), produk terlaris (jumlah terjual dan laba).
3. Hanya transaksi berstatus selesai. Pengelompokan harian memakai zona waktu Asia/Jakarta.
4. Tombol Ekspor Data (CSV) untuk produk, penjualan beserta item, dan pergerakan stok, sebagai cadangan manual.
5. Jelaskan cara memverifikasi angka laporan terhadap sale_items.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 7: Catatan Pengeluaran

```
TAHAP 7: Catatan Pengeluaran.

Acuan: PRD bagian FR-11, Aturan Bisnis (aturan tambahan), dan Model Data.

1. Migrasi SQL baru: tabel expenses (id, tanggal date, kategori text, jumlah numeric(14,2) lebih dari 0, catatan, aktif boolean default true, dibuat_pada). RLS aktif: hanya authenticated yang boleh select/insert/update; tanpa hapus fisik.
2. Navigasi: tambahkan item kelima 'Lainnya' (HP: navigasi bawah, laptop: menu samping) yang membuka daftar sub-menu. Untuk sekarang isinya Pengeluaran.
3. Halaman Pengeluaran: form tambah (tanggal bawaan hari ini; kategori: Listrik, Air, Sewa, Gaji, Kemasan/Plastik, Transport, Lainnya; jumlah; catatan), daftar per bulan dengan filter bulan, total per kategori, ubah dan batalkan (aktif=false) dengan konfirmasi.
4. Laporan: tambahkan total pengeluaran dan LABA BERSIH = laba kotor − pengeluaran aktif pada periode yang sama. Beri label yang jelas antara 'Laba kotor' dan 'Laba bersih'.
5. Tambahkan tabel expenses ke fitur Ekspor Data CSV.
6. Jelaskan cara memverifikasi angka laba bersih.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 8: Barang Rusak atau Hilang

```
TAHAP 8: Catatan Barang Rusak atau Hilang.

Acuan: PRD bagian FR-12.

1. Migrasi SQL: perluas tipe stock_movements dengan rusak, hilang, kedaluwarsa. Buat RPC record_loss(product_id, jumlah, tipe, catatan): satu transaksi, validasi jumlah lebih dari 0, kurangi stok, catat pergerakan stok dengan harga_modal saat itu. Jika jumlah melebihi stok sistem, kembalikan peringatan yang harus dikonfirmasi pengguna.
2. Halaman Barang Rusak/Hilang di menu Lainnya: form (cari produk, jumlah, jenis, catatan) dan daftar kejadian per periode dengan nilai kerugian = jumlah × harga modal.
3. Laporan: tampilkan total kerugian barang dan perbarui rumus LABA BERSIH = laba kotor − pengeluaran − kerugian barang. Kerugian TIDAK masuk omzet.
4. Riwayat pergerakan stok per produk menampilkan tipe baru dengan label jelas.
5. Tambahkan data kerugian ke Ekspor Data CSV.
6. RLS tetap aktif; fungsi baru hanya bisa dijalankan pengguna yang sudah login.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 9: Daftar Belanja

```
TAHAP 9: Daftar Belanja.

Acuan: PRD bagian FR-13.

1. Migrasi SQL: tabel shopping_items (id, product_id nullable, nama, jumlah numeric(12,3), satuan, sudah_dibeli boolean default false, catatan, dibuat_pada). RLS aktif.
2. Halaman Daftar Belanja di menu Lainnya. Bagian 'Saran otomatis' menampilkan produk aktif dengan stok kurang dari atau sama dengan stok minimum, beserta jumlah saran = 2 × stok minimum − stok saat ini (bisa diubah). Tombol 'Masukkan ke daftar' per item dan untuk semua sekaligus.
3. Daftar belanja tersimpan: tambah item manual (dari katalog atau nama bebas), ubah jumlah, centang sudah dibeli, hapus item.
4. Tombol 'Salin untuk WhatsApp' menghasilkan teks rapi (nama, jumlah, satuan per baris) ke clipboard.
5. Item yang dicentang sudah dibeli punya tombol 'Catat barang masuk' yang membuka form Barang Masuk dengan produk dan jumlah terisi.
6. Tampilkan badge jumlah produk stok menipis di menu Lainnya.
7. Tambahkan shopping_items ke Ekspor Data CSV.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 10: Kasbon Pelanggan

```
TAHAP 10: Kasbon Pelanggan. Tahap ini mengubah Kasir, jadi kerjakan hati-hati dan jelaskan perubahan pada fungsi RPC.

Acuan: PRD bagian FR-14 dan Aturan Bisnis (aturan tambahan).

1. Migrasi SQL: tabel customers (id, nama, telepon, catatan, aktif) dan debt_entries (id, customer_id, tipe: hutang/bayar, jumlah numeric(14,2) lebih dari 0, sale_id nullable, catatan, waktu). Tambah kolom pada sales: metode_bayar (tunai/kasbon) dan customer_id nullable. RLS aktif, tanpa hapus fisik.
2. Perluas RPC create_sale dengan parameter metode_bayar dan customer_id. Jika kasbon, customer_id wajib; uang_diterima boleh 0 atau sebagian; sisa (total − uang_diterima) dicatat sebagai debt_entries tipe hutang. Stok, total, dan laba dicatat seperti penjualan biasa.
3. RPC pay_debt(customer_id, jumlah, catatan): catat pembayaran; tolak jika jumlah melebihi saldo.
4. Perluas cancel_sale: jika transaksi kasbon, balik catatan hutangnya.
5. Kasir: pilihan pembayaran Tunai atau Kasbon; kasbon memunculkan pemilih pelanggan (cari nama atau tambah pelanggan baru dengan cepat).
6. Halaman Kasbon di menu Lainnya: daftar pelanggan berhutang (urut saldo terbesar), detail riwayat per pelanggan, tombol Catat Pembayaran, dan tombol 'Salin pengingat untuk WhatsApp'.
7. Laporan: tambahkan 'Total kasbon belum dibayar' = jumlah saldo semua pelanggan.
8. Tambahkan customers dan debt_entries ke Ekspor Data CSV.
9. Pastikan transaksi tunai dan pembatalannya masih berjalan seperti sebelumnya, lalu jelaskan cara memverifikasi saldo pelanggan = total hutang − total bayar.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 11: Foto Produk

```
TAHAP 11: Foto Produk.

Acuan: PRD bagian FR-15.

1. Migrasi SQL: tambah kolom foto_path (text, boleh kosong) pada tabel products. Buat bucket Supabase Storage bernama product-photos: dapat dibaca publik, hanya pengguna authenticated yang boleh mengunggah, mengganti, dan menghapus (kebijakan Storage). Batasi jenis berkas ke gambar.
2. Kumpulkan semua kode unggah dan ambil foto di satu modul (src/lib/api), jangan tersebar di halaman, supaya mudah dipindah jika backend berganti.
3. Pengecilan otomatis di browser sebelum unggah: sisi terpanjang maksimal 600 px, format WebP, target di bawah 100 KB. Tolak berkas yang bukan gambar atau masih terlalu besar dengan pesan yang jelas.
4. Form produk: tombol 'Ambil foto' (membuka kamera HP) dan 'Pilih dari galeri', pratinjau, ganti foto, hapus foto. Saat foto diganti atau dihapus, berkas lama ikut dihapus dari Storage.
5. Tampilkan foto kecil di hasil pencarian, daftar produk, dan Kasir, dimuat hanya saat terlihat di layar (lazy loading). Produk tanpa foto menampilkan kotak abu-abu berisi huruf pertama nama produk.
6. Pastikan pencarian dan Kasir tetap cepat; laporkan jika ada perlambatan.
7. Jelaskan cara memeriksa pemakaian Storage di dashboard Supabase dan cara mengunduh foto sebagai cadangan.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 12: Penyegaran UI

```
TAHAP 12: Penyegaran UI. Hanya mengubah tampilan; JANGAN mengubah fungsi, data, atau database.

Acuan: PRD bagian Desain Antarmuka dan FR-7, serta desain di link yang kutempelkan.

1. Palet: hitam #0B0B0C, putih #FFFFFF, latar abu terang #F4F6F8, biru langit #38BDF8 untuk tombol utama dan menu aktif (teks di atas biru WAJIB hitam), biru tua #0369A1 untuk teks aksen. Merah #C62828, kuning #E0A100, hijau #2E7D32 hanya untuk grafik omzet/laba dan peringatan stok. Simpan semuanya sebagai tema Tailwind di satu tempat.
2. Ikon memakai lucide-react dan selalu disertai label teks. Beranda: LayoutDashboard; Kasir: ShoppingCart; Produk: Package; Stok: Layers; Laporan: BarChart3; Lainnya: LayoutGrid; Pengeluaran: Wallet; Barang Rusak/Hilang: PackageX; Daftar Belanja: ClipboardList; Kasbon: HandCoins; Pengaturan: Settings; Keluar: LogOut.
3. Navigasi: laptop = menu samping hitam dengan ikon dan label, menu aktif biru langit. HP = navigasi bawah 5 item (Beranda, Kasir, Produk, Stok, Lainnya) dengan ikon di atas label; Laporan dibuka dari Beranda.
4. Beranda: kartu Omzet hari ini, Laba bersih, Transaksi, Kasbon belum dibayar; grafik omzet 7 hari; produk terlaris dengan foto kecil; transaksi terakhir; kartu Stok menipis dengan tombol ke Daftar Belanja. Laptop: kartu 4 kolom. HP: kartu 2 kolom tanpa tabel lebar.
5. Grafik omzet dan laba (tombol pilih Omzet/Laba) memberi warna per batang terhadap rata-rata periode yang ditampilkan: di bawah 80% rata-rata = merah (Rendah), 80% sampai 110% = kuning (Sedang), di atas 110% = hijau (Tinggi). Tampilkan angka di atas setiap batang, legenda teks Rendah/Sedang/Tinggi, dan tandai hari ini dengan label tebal dan garis hitam. Simpan batas 80% dan 110% sebagai konstanta yang mudah diubah. Berlaku juga untuk grafik di halaman Laporan.
6. Jangan hanya mengandalkan warna: angka dan legenda wajib ada. Kontras teks memadai dan tombol minimal 44 px.
7. Animasi yang halus, cepat, dan tidak menghalangi kerja. Pakai transisi CSS Tailwind untuk semua tombol dan kartu: tombol menyusut sekitar 0,97 saat ditekan (100 sampai 150 ms); perpindahan halaman memudar dan naik sekitar 6 px (150 sampai 200 ms); dialog dan menu muncul dengan memudar; item keranjang dan daftar belanja masuk dan keluar dengan halus memakai AutoAnimate; batang grafik tumbuh sekali saat halaman dibuka (sekitar 500 ms); notifikasi 'Transaksi tersimpan' dengan tanda centang tampil sekitar 2 detik lalu hilang. Batasan: tidak ada animasi di atas 300 ms di Kasir; tidak ada animasi pada hasil pencarian (harus tampil langsung); hindari efek memantul, berputar, atau bergetar; jangan menganimasikan banyak elemen sekaligus. Hormati pengaturan 'kurangi gerakan' perangkat (prefers-reduced-motion) dengan mematikan animasi, dan pastikan tetap lancar di HP kelas menengah. Jangan menambah pustaka animasi besar kecuali benar-benar perlu.
8. Kerjakan satu halaman dulu (Beranda), tunjukkan hasilnya, tunggu persetujuanku, baru halaman lain.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 13: Layanan Digital (Pulsa, Token, DANA)

```
TAHAP 13: Layanan Digital (pulsa, token listrik, DANA).

Acuan: PRD bagian FR-16, Aturan Bisnis (aturan tambahan), dan Model Data. Ikuti palet, ikon, dan gaya dari Prompt 12. Tahap ini mengubah Kasir dan laporan, jadi kerjakan hati-hati dan jelaskan perubahan RPC.

1. Migrasi SQL: tabel service_accounts (id, nama, saldo_minimum numeric(14,2), aktif), service_entries (id, account_id, tipe: isi_saldo/penjualan/koreksi, jumlah numeric(14,2) bertanda, sale_id nullable, catatan, waktu), service_sale_items (id, sale_id, account_id, jenis, nominal, harga_jual, modal, catatan). Tambah kolom sales.jenis (barang/layanan, bawaan barang). RLS aktif, tanpa hapus fisik. Seed tiga akun: Saldo Pulsa, Saldo Token Listrik, Saldo DANA.
2. RPC top_up_service(account_id, jumlah, catatan) dan adjust_service_balance(account_id, saldo_sebenarnya, catatan).
3. RPC create_service_sale(account_id, jenis, nominal, harga_jual, modal, catatan, metode_bayar, customer_id, uang_diterima): satu transaksi; membuat sales (jenis=layanan, total=harga_jual, total_laba=harga_jual-modal), service_sale_items, dan service_entries bernilai negatif sebesar modal. Jika saldo tidak cukup, kembalikan peringatan yang bisa dikonfirmasi. Dukung metode bayar yang sudah ada.
4. Perluas cancel_sale: untuk penjualan layanan, kembalikan saldo (catat entri pembalik).
5. Kasir: tombol 'Layanan' membuka form singkat (akun/jenis, nominal, harga jual, modal, catatan nomor tujuan opsional) dan menyimpannya sebagai transaksi layanan terpisah, bukan dicampur ke keranjang barang.
6. Halaman Saldo Layanan di menu Lainnya: saldo tiap akun, tombol Isi Saldo dan Koreksi Saldo, riwayat entri, batas saldo minimum, dan peringatan saldo menipis di Beranda.
7. Laporan: omzet barang TIDAK termasuk layanan. Tambahkan baris 'Layanan' (uang diterima, modal terpakai, laba layanan); laba layanan masuk laba kotor dan laba bersih.
8. Tambahkan service_accounts, service_entries, dan service_sale_items ke Ekspor Data CSV.
9. Pastikan transaksi barang, kasbon, dan pembatalannya tetap berjalan; jelaskan cara memverifikasi bahwa saldo = jumlah semua entri.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 14: Arsip Produk dan Barang Tidak Laku

```
TAHAP 14: Arsip Produk dan Barang Tidak Laku.

Acuan: PRD bagian FR-17. Ikuti gaya dari Prompt 12.

1. Buat RPC archive_product(product_id, catat_kerugian boolean, tipe): menetapkan aktif=false; jika catat_kerugian benar dan stok lebih dari 0, catat sisa stok sebagai kerugian memakai logika record_loss, semuanya dalam satu transaksi.
2. Halaman 'Barang tidak laku' (di menu Produk atau Lainnya): produk aktif yang tidak terjual selama periode pilihan (30, 60, 90 hari; bawaan 30) dan dibuat lebih lama dari periode itu. Tampilkan stok, tanggal terakhir terjual, dan nilai modal tertahan (stok x harga modal), urut dari yang terbesar.
3. Tombol Arsipkan per produk; jika stok lebih dari 0, tampilkan pilihan: catat sisa stok sebagai kerugian (rusak/kedaluwarsa/hilang) atau biarkan. Wajib konfirmasi.
4. Tab 'Arsip' di halaman Produk untuk melihat dan memulihkan produk.
5. Produk arsip tidak muncul di Kasir, pencarian, saran Daftar Belanja, dan Cetak Daftar Harga, tetapi tetap tampil di riwayat dan laporan lama.
6. Beri catatan di halaman bahwa barang musiman bisa terlihat tidak laku.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 15: QR Bayar dan Metode Bayar Non-Tunai

```
TAHAP 15: QR Bayar dan Metode Bayar Non-Tunai.

Acuan: PRD bagian FR-18. Ikuti gaya dari Prompt 12. Tahap ini mengubah Kasir.

1. Migrasi SQL: tabel qr_codes (id, label, file_path, aktif, urutan). Perluas nilai sales.metode_bayar menjadi tunai, qris, transfer, kasbon. Buat bucket Storage PRIVAT bernama qr-bayar (terpisah dari product-photos): hanya authenticated yang boleh membaca dan menulis; tampilkan gambar lewat signed URL berumur pendek. Batasi berkas ke gambar.
2. Kumpulkan kode unggah dan ambil QR di modul src/lib/api. Jangan memperkecil QR secara berlebihan agar tetap bisa dipindai (sisi terpanjang minimal 1000 px, format PNG atau WebP kualitas tinggi).
3. Halaman QR Bayar di menu Lainnya: tambah (label + unggah dari galeri atau kamera), lihat, ganti, ubah urutan, hapus.
4. Kasir: pilihan metode bayar Tunai, QRIS, Transfer, Kasbon. Untuk QRIS dan Transfer, tampilkan pemilih QR, lalu gambar QR besar dengan total belanja besar-besar di bawahnya, uang diterima otomatis sama dengan total, dan pengingat 'Cek notifikasi atau mutasi bank sebelum menyimpan'. Aplikasi TIDAK memverifikasi pembayaran.
5. Laporan: tampilkan total penjualan per metode bayar; uang laci hanya dari tunai.
6. Tambahkan qr_codes (tanpa gambar) ke Ekspor Data CSV, dan jelaskan cara mengunduh gambar QR sebagai cadangan.
7. Pastikan transaksi tunai, kasbon, layanan, dan pembatalan tetap berjalan.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 16: Cetak Daftar Harga

```
TAHAP 16: Cetak Daftar Harga.

Acuan: PRD bagian FR-19. Ikuti gaya dari Prompt 12.

1. Halaman Cetak Daftar Harga di menu Lainnya: pilih semua jenis atau sebagian, pratinjau tabel per jenis (nama, satuan, harga jual), tanggal cetak, hanya produk aktif. Harga modal TIDAK PERNAH ikut. Produk timbangan tertulis per kg.
2. Gaya cetak (CSS print) untuk A4: hitam putih, huruf jelas, tabel muat rapi, judul 'Daftar Harga' dan nama warung, tanpa menu dan tombol saat dicetak.
3. Tombol Cetak memakai fungsi cetak browser, yang juga bisa menyimpan sebagai PDF.
4. Uji dengan puluhan produk agar pemisahan halaman rapi.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 17: Penyempurnaan dan Deploy

```
TAHAP 17: Penyempurnaan dan deploy.

1. Jadikan PWA (nama, ikon, warna tema) agar bisa dipasang ke layar HP.
2. Cek semua halaman di layar HP kecil dan laptop; rapikan.
3. Tambahkan loading, pesan error ramah, dan konfirmasi untuk aksi berbahaya.
4. Audit keamanan: RLS aktif di semua tabel, tidak ada service_role atau rahasia di kode dan repo, rute terproteksi, pendaftaran publik mati.
5. README: setup, menjalankan, deploy ke Cloudflare Pages dari GitHub (termasuk aturan rewrite SPA), langkah pemula.
6. Panduan menyambungkan domain .my.id ke Cloudflare Pages.
7. Panduan rutin cadangan mingguan dan cara memulihkan proyek Supabase yang terjeda.

Tulis rencana dulu, tunggu persetujuanku.
```

### Prompt 18 (Opsional): Mode Kasir dengan PIN

```
TAHAP OPSIONAL: Mode Kasir.

Tambahkan tombol Mode Kasir yang menyembunyikan harga modal, laba, dan menu Laporan. Keluar dari mode ini memerlukan PIN 4-6 digit yang diatur di halaman Pengaturan (simpan dalam bentuk hash). Jelaskan bahwa ini hanya menyembunyikan tampilan, bukan pengaman data sejati.

Tulis rencana dulu, tunggu persetujuanku.
```
