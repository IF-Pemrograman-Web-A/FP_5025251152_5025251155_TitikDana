# TitikDana

TitikDana adalah aplikasi pencatat keuangan pribadi untuk membantu pengguna mengelola beberapa kantong, mencatat pemasukan dan pengeluaran, memindahkan dana antar-kantong, serta memahami kondisi keuangannya melalui laporan.

Aplikasi memiliki empat halaman utama: **Beranda**, **Kantong**, **Laporan**, dan **Profil**.

## Tujuan Aplikasi

TitikDana membantu pengguna mengetahui:

- Berapa total saldo yang dimiliki saat ini?
- Berapa pemasukan dan pengeluaran dalam periode tertentu?
- Berapa saldo di setiap kantong?
- Kategori apa yang paling banyak digunakan untuk pengeluaran?
- Transaksi apa saja yang baru dilakukan?

## Struktur Navigasi

- **Beranda** — menampilkan ringkasan saldo, kantong, dan transaksi terbaru.
- **Kantong** — menampilkan dan mengelola kantong milik pengguna.
- **Laporan** — menampilkan grafik, ringkasan, transaksi, dan fitur ekspor.
- **Profil** — menampilkan informasi akun dan menyediakan fitur logout.

## Fitur Utama

### 1. Beranda

Beranda menampilkan ringkasan kondisi keuangan pengguna:

- **Total saldo saat ini** dari seluruh kantong.
- **Total pemasukan** dalam periode yang dipilih.
- **Total pengeluaran** dalam periode yang dipilih.
- Ringkasan kantong-kantong pengguna.
- Maksimal lima transaksi terbaru.
- Tombol cepat untuk menambahkan pemasukan, pengeluaran, atau transfer.

Periode ringkasan transaksi dapat dipilih, misalnya bulan ini. Total saldo menunjukkan saldo terkini; total pemasukan dan pengeluaran mengikuti periode yang dipilih.

### 2. Kantong

Pengguna dapat membuat beberapa kantong, misalnya Tunai, Bank, dan E-wallet.

Informasi setiap kantong mencakup:

- Nama dan jenis kantong.
- Saldo awal.
- Saldo saat ini.

Pengguna dapat membuat, melihat, mengubah, dan menghapus kantong. Dari halaman ini, pengguna juga dapat melihat transaksi yang terkait dengan kantong tertentu.

Saldo awal kantong dapat diubah selama kantong tersebut belum memiliki transaksi. Setelah transaksi pertama tercatat, saldo awal akan terkunci dan tidak dapat diubah lagi.

#### Pemasukan

Pengguna memilih kantong tujuan, kategori pemasukan, nominal, dan tanggal. Catatan dapat ditambahkan secara opsional. Setelah disimpan, nominal pemasukan menambah saldo kantong yang dipilih.

#### Pengeluaran

Pengguna memilih kantong sumber, kategori pengeluaran, nominal, dan tanggal. Catatan dapat ditambahkan secara opsional. Setelah disimpan, nominal pengeluaran mengurangi saldo kantong yang dipilih.

Pengeluaran ditolak apabila saldo kantong sumber tidak mencukupi untuk melakukan transaksi.

#### Transfer Antar-Kantong

Pengguna memilih kantong asal, kantong tujuan, nominal, dan tanggal. Setelah transfer disimpan:

- Saldo kantong asal berkurang.
- Saldo kantong tujuan bertambah.
- Total saldo seluruh kantong tidak berubah.
- Transfer tidak dihitung sebagai pemasukan atau pengeluaran.

Transfer ditolak apabila saldo kantong asal tidak mencukupi. Kantong asal dan tujuan juga harus berbeda dan dimiliki oleh pengguna yang sedang login.

### 3. Laporan

Halaman Laporan membantu pengguna memahami pola keuangannya melalui:

- Grafik pemasukan dan pengeluaran dari waktu ke waktu.
- Grafik pengeluaran berdasarkan kategori.
- Ringkasan total pemasukan dan pengeluaran.
- Daftar transaksi yang sesuai dengan filter.
- Filter rentang tanggal dan kantong.
- Ekspor laporan berdasarkan periode harian, mingguan, bulanan, atau tahunan.

Format ekspor laporan menggunakan **CSV**.

Transfer antar-kantong tidak dimasukkan ke perhitungan pemasukan dan pengeluaran pada laporan.

### 4. Profil

Halaman Profil menampilkan informasi akun pengguna. Pengguna masuk menggunakan akun Google dan dapat:

- Melihat atau mengubah informasi profil yang tersedia.
- Logout dari aplikasi.

TitikDana tidak menyediakan pendaftaran atau login menggunakan kata sandi aplikasi. Akun pengguna dibuat atau dikenali melalui proses login Google.

## Alur Pengguna

1. Pengguna login menggunakan Google.
2. Pengguna membuat kantong dan mengisi saldo awalnya.
3. Pengguna membuat atau memilih kategori pemasukan dan pengeluaran.
4. Pengguna menambahkan pemasukan, pengeluaran, atau transfer.
5. Sistem memvalidasi transaksi dan memastikan saldo mencukupi jika transaksi mengurangi saldo kantong.
6. Saldo kantong terkait diperbarui.
7. Pengguna melihat total saldo, ringkasan periode, dan maksimal lima transaksi terbaru di Beranda.
8. Pengguna melihat kantong dan saldo masing-masing di halaman Kantong.
9. Pengguna memfilter, melihat grafik, dan mengekspor laporan dalam format CSV di halaman Laporan.
10. Pengguna mengelola informasi akun atau logout dari halaman Profil.

## Aturan Perhitungan Saldo

Saldo setiap kantong dihitung sebagai berikut:

```text
Saldo kantong =
saldo awal
+ total pemasukan
- total pengeluaran
+ transfer masuk
- transfer keluar
```

Total saldo pengguna adalah jumlah saldo terkini dari seluruh kantong miliknya:

```text
Total saldo pengguna = jumlah saldo seluruh kantong milik pengguna
```

Karena transfer mengurangi satu kantong dan menambah kantong lain dengan nominal yang sama, transfer tidak mengubah total saldo pengguna.

Total pemasukan dan pengeluaran pada Beranda serta Laporan dihitung berdasarkan periode yang dipilih. Transaksi transfer tidak dihitung sebagai pemasukan maupun pengeluaran.

Saldo awal dapat diubah selama kantong belum memiliki transaksi. Setelah transaksi pertama tercatat, saldo awal tidak dapat diubah.

Pengeluaran dan transfer yang mengurangi saldo kantong akan ditolak jika saldo sumber tidak mencukupi.

## Rancangan Data

Tabel inti yang direncanakan:

- `users` — identitas akun pengguna, termasuk identitas Google.
- `wallets` — kantong pengguna dan saldo awal.
- `categories` — kategori pemasukan atau pengeluaran.
- `transactions` — pemasukan, pengeluaran, dan transfer.

Transaksi pemasukan atau pengeluaran terhubung ke satu kantong dan satu kategori. Transaksi transfer mencatat kantong asal dan kantong tujuan; kategori tidak diperlukan untuk transfer.

## Keamanan dan Kepemilikan Data

Setiap pengguna hanya dapat melihat dan mengelola kantong, kategori, dan transaksi miliknya sendiri. Backend memeriksa kepemilikan data pada setiap permintaan. Identitas pengguna ditentukan dari sesi login, bukan dari ID pengguna yang dikirim oleh frontend.

Backend juga memvalidasi bahwa:

- Nominal transaksi lebih besar dari nol.
- Kategori pemasukan hanya dipakai untuk pemasukan.
- Kategori pengeluaran hanya dipakai untuk pengeluaran.
- Kantong asal dan tujuan transfer berbeda.
- Kedua kantong transfer dimiliki oleh pengguna yang sedang login.
- Saldo kantong sumber mencukupi untuk pengeluaran dan transfer.
- Saldo awal hanya dapat diubah jika kantong belum memiliki transaksi.

## Teknologi

- **Frontend:** React
- **CSS Framework:** [Tailwind CSS / Bootstrap]
- **Backend:** PHP
- **Database:** MySQL
- **Autentikasi:** Google Login

## Kriteria Proyek

Aplikasi dirancang untuk memenuhi kebutuhan Final Project Pemrograman Web:

- CRUD melalui REST API dan MySQL.
- Antarmuka responsif untuk ponsel, tablet, dan desktop.
- Unggah media dengan validasi, termasuk foto struk transaksi.
- Interaksi tanpa reload halaman, dengan indikator loading dan pesan hasil.
- Kode modular dan konfigurasi rahasia disimpan di `.env`.
- Deployment pada URL publik dengan HTTPS.
- Data contoh untuk demonstrasi.

## Endpoint API

Daftar berikut adalah rancangan awal dan perlu disesuaikan dengan implementasi:

| Metode | Endpoint | Kegunaan |
|---|---|---|
| `GET` | `/api/auth/google` | Memulai proses login Google |
| `POST` | `/api/auth/google/callback` | Memvalidasi hasil login Google |
| `POST` | `/api/logout` | Logout |
| `GET` | `/api/profile` | Melihat profil pengguna |
| `PUT` | `/api/profile` | Mengubah informasi profil |
| `GET` | `/api/wallets` | Melihat daftar kantong |
| `POST` | `/api/wallets` | Membuat kantong |
| `PUT` | `/api/wallets/{id}` | Mengubah kantong |
| `DELETE` | `/api/wallets/{id}` | Menghapus kantong |
| `GET` | `/api/categories` | Melihat daftar kategori |
| `POST` | `/api/categories` | Membuat kategori |
| `PUT` | `/api/categories/{id}` | Mengubah kategori |
| `DELETE` | `/api/categories/{id}` | Menghapus kategori |
| `GET` | `/api/transactions` | Melihat transaksi, termasuk filter |
| `POST` | `/api/transactions` | Membuat pemasukan, pengeluaran, atau transfer |
| `PUT` | `/api/transactions/{id}` | Mengubah transaksi |
| `DELETE` | `/api/transactions/{id}` | Menghapus transaksi |
| `GET` | `/api/dashboard/summary` | Mengambil ringkasan Beranda |
| `GET` | `/api/reports` | Mengambil data laporan berdasarkan filter |
| `GET` | `/api/reports/export` | Mengekspor laporan dalam format CSV |
