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
- **Laporan** — menampilkan grafik, ringkasan, dan transaksi sesuai filter.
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

Pengguna memilih kantong tujuan, kategori pemasukan, nominal, dan tanggal. Catatan dan foto stru dapat ditambahkan secara opsional. Setelah disimpan, nominal pemasukan menambah saldo kantong yang dipilih.

#### Pengeluaran

Pengguna memilih kantong sumber, kategori pengeluaran, nominal, dan tanggal. Catatan dan foto struk dapat ditambahkan secara opsional. Setelah disimpan, nominal pengeluaran mengurangi saldo kantong yang dipilih.

Pengeluaran ditolak apabila saldo kantong sumber tidak mencukupi untuk melakukan transaksi.

#### Foto Struk

Foto struk diunggah bersama transaksi pemasukan atau pengeluaran (tanpa endpoint khusus) dan dapat diganti saat transaksi diubah. Backend memvalidasi tipe dan ukuran file sebelum menyimpannya. Transaksi transfer tidak memiliki foto struk.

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

Transfer antar-kantong tidak dimasukkan ke perhitungan pemasukan dan pengeluaran pada laporan.

### 4. Profil

Halaman Profil menampilkan informasi akun pengguna (nama dan email) yang diambil dari akun Google, dengan inisial nama sebagai pengganti foto profil. Pengguna masuk menggunakan akun Google dan dapat:

- Melihat informasi akun.
- Logout dari aplikasi.

TitikDana tidak menyediakan pendaftaran atau login menggunakan kata sandi aplikasi. Akun pengguna dibuat atau dikenali melalui proses login Google.

## Alur Pengguna

1. Pengguna login menggunakan Google.
2. Pengguna membuat kantong dan mengisi saldo awalnya.
3. Pengguna membuat atau memilih kategori pemasukan dan pengeluaran.
4. Pengguna menambahkan pemasukan, pengeluaran (dengan foto struk jika ada), atau transfer.
5. Sistem memvalidasi transaksi dan memastikan saldo mencukupi jika transaksi mengurangi saldo kantong.
6. Saldo kantong terkait diperbarui.
7. Pengguna melihat total saldo, ringkasan periode, dan maksimal lima transaksi terbaru di Beranda.
8. Pengguna melihat kantong dan saldo masing-masing di halaman Kantong.
9. Pengguna memfilter dan melihat grafik serta ringkasan di halaman Laporan.
10. Pengguna melihat informasi akun atau logout dari halaman Profil.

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

Transaksi pemasukan atau pengeluaran terhubung ke satu kantong dan satu kategori, serta dapat memiliki foto struk yang path-nya disimpan di kolom `receipt_path`. Transaksi transfer mencatat kantong asal dan kantong tujuan serta kategori dan foto struk tidak diperlukan untuk transfer.

### ERD

![ERD](docs/assets/erd.png)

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
- Foto struk memiliki tipe dan ukuran file yang diizinkan.
- Kategori yang sudah dipakai transaksi tidak dapat dihapus.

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
- Unggah media dengan validasi, yaitu foto struk transaksi.
- Interaksi tanpa reload halaman, dengan indikator loading dan pesan hasil.
- Kode modular dan konfigurasi rahasia disimpan di `.env`.
- Deployment pada URL publik dengan HTTPS.
- Data contoh untuk demonstrasi.

## Endpoint API

Daftar endpoint berikut sudah diringkas hanya untuk kebutuhan fitur wajib:

| Metode | Endpoint | Kegunaan |
|---|---|---|
| `POST` | `/api/auth/google` | Menerima dan memverifikasi Google ID token, lalu membuat sesi |
| `GET` | `/api/me` | Melihat info pengguna yang sedang login (cek sesi dan data Profil) |
| `POST` | `/api/logout` | Logout |
| `GET` | `/api/wallets` | Melihat daftar kantong beserta saldo saat ini |
| `POST` | `/api/wallets` | Membuat kantong |
| `PUT` | `/api/wallets/{id}` | Mengubah kantong |
| `DELETE` | `/api/wallets/{id}` | Menghapus kantong |
| `GET` | `/api/categories` | Melihat daftar kategori |
| `POST` | `/api/categories` | Membuat kategori |
| `PUT` | `/api/categories/{id}` | Mengubah kategori |
| `DELETE` | `/api/categories/{id}` | Menghapus kategori (ditolak dengan error 409 jika sudah dipakai transaksi) |
| `GET` | `/api/transactions` | Melihat transaksi dengan filter `wallet_id`, `date_from`, `date_to`, dan `type` |
| `POST` | `/api/transactions` | Membuat pemasukan, pengeluaran, atau transfer (`multipart/form-data` jika ada foto struk) |
| `PUT` | `/api/transactions/{id}` | Mengubah transaksi, termasuk mengganti foto struk |
| `DELETE` | `/api/transactions/{id}` | Menghapus transaksi |
| `GET` | `/api/summary` | Mengambil total saldo, pemasukan, pengeluaran, serta data grafik per kategori dan per bulan, dengan filter yang sama seperti transaksi (dipakai Beranda dan Laporan) |
