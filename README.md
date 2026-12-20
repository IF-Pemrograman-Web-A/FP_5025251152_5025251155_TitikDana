# TitikDana

TitikDana adalah aplikasi pencatat keuangan pribadi untuk membantu pengguna mengelola beberapa kantong, mencatat pemasukan dan pengeluaran, memindahkan dana antar-kantong, serta memahami kondisi keuangannya melalui laporan.<br>
Base URL: https://titikdana-production.up.railway.app
<br>Aplikasi memiliki lima halaman utama: **Beranda**, **Kantong**, **Kategori**, **Laporan**, dan **Profil**.

**Tema:** T3 Financial Tracker  
**Kelompok:** 04

| No | Nama | NRP |
| :---: | :--- | :---: |
| 1 | Dewa Ngakan Putu Sunyananda | 5025251152 |
| 2 | Wanhardo Jawak | 5025251155 |

## Tujuan Aplikasi

TitikDana membantu pengguna mengetahui:

- Berapa total saldo yang dimiliki saat ini?
- Berapa pemasukan dan pengeluaran dalam periode tertentu?
- Berapa saldo di setiap kantong?
- Kategori apa yang paling banyak digunakan untuk pengeluaran?
- Transaksi apa saja yang baru dilakukan?

## Struktur Navigasi

- **Beranda** - menampilkan ringkasan saldo, kantong, dan transaksi terbaru.
- **Kantong** - menampilkan dan mengelola kantong milik pengguna.
- **Kategori** - mengelola kategori pemasukan dan pengeluaran.
- **Laporan** - menampilkan grafik, ringkasan, dan transaksi sesuai filter.
- **Profil** - menampilkan informasi akun dan menyediakan fitur logout.

## Fitur Utama

### 1. Beranda

Beranda menampilkan ringkasan kondisi keuangan pengguna:

- **Total saldo saat ini** dari seluruh kantong.
- **Total pemasukan** bulan berjalan.
- **Total pengeluaran** bulan berjalan.
- Ringkasan kantong-kantong pengguna.
- Maksimal lima transaksi terbaru.
- Tombol cepat untuk menambahkan pemasukan, pengeluaran, atau transfer.

Total saldo menunjukkan saldo terkini, sedangkan total pemasukan dan pengeluaran dihitung untuk bulan berjalan.

### 2. Kantong

Setiap pengguna otomatis memiliki satu **Kantong Utama** saat akun pertama kali dibuat. Kantong Utama dimulai dengan saldo 0, tidak dapat dihapus, dan menampung seluruh pemasukan. Pengguna dapat membuat kantong lain, misalnya Tunai, Bank, dan E-wallet, lalu membagi dana ke kantong tersebut.

Informasi setiap kantong mencakup:

- Nama dan jenis kantong.
- Penanda Kantong Utama.
- Saldo saat ini.

Pengguna dapat membuat, melihat, mengubah (nama dan jenis), dan menghapus kantong. Transaksi pada kantong tertentu dapat dilihat melalui filter kantong di halaman Laporan.

#### Membuat Kantong

Saat membuat kantong, pengguna dapat mengisi saldo awal. Saldo awal tersebut **diambil dari Kantong Utama** melalui transfer otomatis, sehingga total saldo tidak berubah dan tidak dihitung sebagai pemasukan atau pengeluaran. Pembuatan ditolak apabila saldo Kantong Utama tidak mencukupi.

#### Menghapus Kantong

Saat kantong dihapus, seluruh sisa saldonya dipindahkan ke Kantong Utama melalui transfer penutupan, lalu kantong ditandai sebagai arsip. Riwayat transaksi kantong tersebut tetap tersimpan. Kantong Utama tidak dapat dihapus.

#### Pemasukan

Pengguna memilih kategori pemasukan, nominal, dan tanggal. Catatan dan foto struk dapat ditambahkan secara opsional. Pemasukan selalu dicatat ke Kantong Utama dan menambah saldonya.

#### Pengeluaran

Pengguna memilih kantong sumber, kategori pengeluaran, nominal, dan tanggal. Catatan dan foto struk dapat ditambahkan secara opsional. Setelah disimpan, nominal pengeluaran mengurangi saldo kantong yang dipilih.

Pengeluaran ditolak apabila saldo kantong sumber tidak mencukupi untuk melakukan transaksi.

#### Foto Struk

Foto struk diunggah bersama transaksi pemasukan atau pengeluaran dan dapat diganti saat transaksi diubah. Backend memvalidasi tipe file berdasarkan isinya (JPEG, PNG, atau WebP) dan ukurannya (maksimal 2 MB), lalu menyimpannya di luar direktori publik dengan nama acak. Foto ditampilkan pada detail transaksi melalui endpoint khusus yang hanya dapat diakses oleh pemilik transaksi. Transaksi transfer tidak memiliki foto struk.

#### Transfer Antar-Kantong

Pengguna memilih kantong asal, kantong tujuan, nominal, dan tanggal. Setelah transfer disimpan:

- Saldo kantong asal berkurang.
- Saldo kantong tujuan bertambah.
- Total saldo seluruh kantong tidak berubah.
- Transfer tidak dihitung sebagai pemasukan atau pengeluaran.

Transfer ditolak apabila saldo kantong asal tidak mencukupi. Kantong asal dan tujuan juga harus berbeda dan dimiliki oleh pengguna yang sedang login.

### 3. Kategori

Pengguna dapat membuat, melihat, mengubah, dan menghapus kategori pemasukan dan pengeluaran. Setiap akun baru mendapat sejumlah kategori bawaan. Kategori yang sudah dipakai transaksi tidak dapat dihapus.

### 4. Laporan

Halaman Laporan membantu pengguna memahami pola keuangannya melalui:

- Grafik pemasukan dan pengeluaran berdasarkan kategori.
- Ringkasan total pemasukan dan pengeluaran.
- Daftar transaksi yang sesuai dengan filter. Dari daftar ini, pengguna dapat melihat detail, mengubah, dan menghapus transaksi.
- Filter kantong, bulan, tahun, jenis transaksi, kategori, dan rentang tanggal.

Transfer antar-kantong tidak dimasukkan ke perhitungan pemasukan dan pengeluaran pada laporan.

### 5. Profil

Halaman Profil menampilkan informasi akun pengguna (nama dan email) yang diambil dari akun Google, dengan inisial nama sebagai pengganti foto profil. Pengguna masuk menggunakan akun Google dan dapat:

- Melihat informasi akun.
- Logout dari aplikasi.

TitikDana tidak menyediakan pendaftaran atau login menggunakan kata sandi aplikasi. Akun pengguna dibuat atau dikenali melalui proses login Google.

## Alur Pengguna

1. Pengguna login menggunakan Google. Untuk akun baru, sistem otomatis membuat Kantong Utama dan kategori bawaan.
2. Pengguna mencatat pemasukan, yang masuk ke Kantong Utama.
3. Pengguna membuat kantong baru dan, bila perlu, mengisi saldo awalnya yang diambil dari Kantong Utama.
4. Pengguna membuat atau memilih kategori pemasukan dan pengeluaran.
5. Pengguna menambahkan pengeluaran (dengan foto struk jika ada) atau transfer.
6. Sistem memvalidasi transaksi dan memastikan saldo mencukupi jika transaksi mengurangi saldo kantong.
7. Saldo kantong terkait diperbarui.
8. Pengguna melihat total saldo, ringkasan bulan ini, dan maksimal lima transaksi terbaru di Beranda.
9. Pengguna melihat kantong dan saldo masing-masing di halaman Kantong, serta dapat menghapus kantong yang tidak dipakai lagi (saldonya kembali ke Kantong Utama).
10. Pengguna memfilter dan melihat grafik serta ringkasan di halaman Laporan, serta dapat mengubah atau menghapus transaksi.
11. Pengguna melihat informasi akun atau logout dari halaman Profil.

## Aturan Perhitungan Saldo

Saldo setiap kantong dihitung sebagai berikut:

```text
Saldo kantong =
total pemasukan (hanya Kantong Utama)
- total pengeluaran
+ transfer masuk
- transfer keluar
```

Tidak ada saldo awal yang disimpan sebagai kolom. Setiap rupiah yang masuk ke aplikasi tercatat sebagai pemasukan, dan pembagian ke kantong lain tercatat sebagai transfer.

Total saldo pengguna adalah jumlah saldo terkini dari seluruh kantong aktif miliknya:

```text
Total saldo pengguna = jumlah saldo seluruh kantong aktif
                     = seluruh pemasukan - seluruh pengeluaran
```

Karena transfer (termasuk transfer otomatis saat membuat atau menghapus kantong) mengurangi satu kantong dan menambah kantong lain dengan nominal yang sama, transfer tidak mengubah total saldo pengguna.

Total pemasukan dan pengeluaran pada Beranda dan Laporan dihitung berdasarkan periode yang ditampilkan. Transaksi transfer tidak dihitung sebagai pemasukan maupun pengeluaran.

Pengeluaran dan transfer yang mengurangi saldo kantong akan ditolak jika saldo sumber tidak mencukupi.

## Rancangan Data

Tabel inti:

- `users` - identitas akun pengguna, termasuk identitas Google.
- `wallets` - kantong pengguna, penanda Kantong Utama, dan penanda arsip.
- `categories` - kategori pemasukan atau pengeluaran.
- `transactions` - pemasukan, pengeluaran, dan transfer.

Transaksi pemasukan atau pengeluaran terhubung ke satu kantong dan satu kategori, serta dapat memiliki foto struk yang nama filenya disimpan di kolom `receipt_path`. Transaksi transfer mencatat kantong asal dan kantong tujuan; kategori dan foto struk tidak diperlukan untuk transfer.

Saldo kantong tidak disimpan sebagai kolom, tetapi dihitung dari transaksi melalui view `v_wallet_balances`. Trigger database membuat Kantong Utama dan kategori bawaan untuk pengguna baru, serta menjaga kesesuaian jenis kategori dengan jenis transaksi.

### ERD

![ERD](docs/assets/erd.png)

## Keamanan dan Kepemilikan Data

Setiap pengguna hanya dapat melihat dan mengelola kantong, kategori, dan transaksi miliknya sendiri. Backend memeriksa kepemilikan data pada setiap permintaan. Identitas pengguna ditentukan dari sesi login, bukan dari ID pengguna yang dikirim oleh frontend.

Backend juga memvalidasi bahwa:

- Nominal transaksi lebih besar dari nol.
- Kategori pemasukan hanya dipakai untuk pemasukan.
- Kategori pengeluaran hanya dipakai untuk pengeluaran.
- Pemasukan selalu dicatat ke Kantong Utama.
- Kantong asal dan tujuan transfer berbeda.
- Kedua kantong transfer aktif dan dimiliki oleh pengguna yang sedang login.
- Saldo kantong sumber mencukupi untuk pengeluaran dan transfer.
- Saldo awal kantong baru tidak melebihi saldo Kantong Utama.
- Mengubah atau menghapus transaksi tidak membuat saldo kantong menjadi negatif.
- Jenis transaksi tidak dapat diubah setelah dibuat.
- Foto struk memiliki tipe dan ukuran file yang diizinkan.
- Kantong Utama tidak dapat dihapus.
- Kategori yang sudah dipakai transaksi tidak dapat dihapus.

## Teknologi

- **Frontend:** React 19 (Vite) dan Chart.js
- **CSS Framework:** Tailwind CSS
- **Backend:** PHP 8.3 (tanpa framework)
- **Database:** MySQL
- **Autentikasi:** Google Sign-In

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
| `GET` | `/api/health` | Memeriksa server dan database (endpoint pendukung) |
| `POST` | `/api/auth/google` | Menerima dan memverifikasi Google ID token, lalu membuat sesi |
| `GET` | `/api/me` | Melihat info pengguna yang sedang login (cek sesi dan data Profil) |
| `POST` | `/api/logout` | Logout |
| `GET` | `/api/wallets` | Melihat daftar kantong aktif beserta saldo saat ini |
| `POST` | `/api/wallets` | Membuat kantong; saldo awal (opsional) diambil dari Kantong Utama |
| `PUT` | `/api/wallets/{id}` | Mengubah nama atau jenis kantong |
| `DELETE` | `/api/wallets/{id}` | Menghapus (mengarsipkan) kantong; sisa saldo dipindahkan ke Kantong Utama. Kantong Utama tidak dapat dihapus |
| `GET` | `/api/categories` | Melihat daftar kategori (filter opsional `type`) |
| `POST` | `/api/categories` | Membuat kategori |
| `PUT` | `/api/categories/{id}` | Mengubah kategori |
| `DELETE` | `/api/categories/{id}` | Menghapus kategori (ditolak dengan error 409 jika sudah dipakai transaksi) |
| `GET` | `/api/transactions` | Melihat transaksi (terbaru dulu) dengan filter `wallet_id`, `date_from`, `date_to`, dan `type`, serta paginasi `limit` dan `page` |
| `POST` | `/api/transactions` | Membuat pemasukan (selalu ke Kantong Utama), pengeluaran, atau transfer (`multipart/form-data` jika ada foto struk) |
| `PUT` | `/api/transactions/{id}` | Mengubah transaksi, termasuk mengganti foto struk. Jenis transaksi tidak dapat diubah |
| `DELETE` | `/api/transactions/{id}` | Menghapus transaksi |
| `GET` | `/api/transactions/{id}/receipt` | Menampilkan foto struk (hanya pemilik transaksi) |
| `GET` | `/api/summary` | Mengambil total saldo, pemasukan, dan pengeluaran (dipakai Beranda; default bulan berjalan, filter `wallet_id`, `date_from`, `date_to`). Data grafik tersedia opsional melalui `include=charts` dan `group_by` |

## Video Demo

[Video demo TitikDana](https://drive.google.com/drive/folders/1IXjoLkCxn83aGCTkjt3ilKEftzfagfOy?usp=sharing)

## Hasil Pengujian
[Hasil pengujian ada pada docs](docs/hasil-pengujian.md)

## Laporan
[Laporan PDF](docs/TitikDana_Laporan%20Final%20Project%20Pemrograman%20Web.pdf)

## Penggunaan AI

- Wanhardo
  https://share.gemini.google/7ryBDUSYww8u

- Sunyananda
  https://chatgpt.com/s/cx_6b27c94040a88191a181076f324b317d