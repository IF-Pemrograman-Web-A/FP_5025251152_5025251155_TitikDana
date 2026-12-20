# Hasil Pengujian TitikDana

Dokumen ini berisi hasil pengujian fungsional, API, keamanan, performa, aksesibilitas, PWA, dan responsivitas.
Semua bukti (screenshot) disimpan di folder [`docs/assets/pengujian/`](assets/pengujian/).

## 1. Ringkasan

| No | Jenis pengujian | Alat | Bagian |
|---|---|---|---|
| 1 | Otomatis backend | Python (3 skrip) | [3](#3-pengujian-otomatis-backend) |
| 2 | API per endpoint | Postman | [4](#4-pengujian-api-postman) |
| 3 | Fungsional (UI) | Manual di browser | [5](#5-pengujian-fungsional-manual) |
| 4 | Keamanan dan isolasi data | Postman + browser | [6](#6-pengujian-keamanan-dan-isolasi-data) |
| 5 | Performa | DevTools Network, Lighthouse | [7](#7-pengujian-performa) |
| 6 | Aksesibilitas | Lighthouse, keyboard | [8](#8-pengujian-aksesibilitas) |
| 7 | PWA dan offline | DevTools Application | [9](#9-pengujian-pwa-dan-offline) |
| 8 | Responsivitas | DevTools device toolbar | [10](#10-pengujian-responsivitas) |

## 2. Lingkungan pengujian

| Item | Nilai |
|---|---|
| URL production | https://titikdana-production.up.railway.app |
| Browser | Chrome Windows 11 |
| Backend | PHP 8.3, MySQL (Railway, region Southeast Asia) |
| Frontend | React + Vite, di-build dan disajikan satu origin dengan API |
| Pengujian otomatis | Lokal (MySQL/MariaDB lokal, Google tiruan) |
| Pengujian lain | Production (HTTPS) |

## 3. Pengujian otomatis backend

Tiga skrip Python mengirim request HTTP sungguhan ke API dan memeriksa respons serta efeknya pada saldo dan file.
Total **201 pemeriksaan**. Penjelasan lengkap ada di [`tests/backend/README.md`](../tests/backend/README.md).

### Cara menjalankan (Windows)

1. Reset database dari root repo (XAMPP Shell): `mysql -u root -e "source database/reset.sql"`
2. Di `backend/.env`, pakai Google tiruan: `GOOGLE_CLIENT_ID=test-client-id` dan
   `GOOGLE_TOKENINFO_URL=http://127.0.0.1:8098/tokeninfo`
3. Terminal 1: `python tests/backend/fake_google.py`
4. Terminal 2 (PowerShell): `cd backend` lalu
   `$env:PHP_CLI_SERVER_WORKERS=6; php -S 127.0.0.1:8099 -t public public/index.php`
5. Terminal 3, **sesuai urutan**:
   ```
   python tests/backend/test_summary.py
   python tests/backend/test_wallets.py
   python tests/backend/test_transactions.py
   ```

Jangan jalankan skrip ini terhadap database production.

### Hasil

| Skrip | Cakupan | Jumlah pemeriksaan | Lulus | Gagal | Bukti |
|---|---|---|---|---|---|
| `test_summary.py` | `/api/summary` | 54 | 54 | 0 | ![summary](assets/pengujian/test.png) |
| `test_wallets.py` | `/api/wallets`, Kantong Utama | 54 | 54 | 0 | ![wallets](assets/pengujian/otomatis-wallets.png) |
| `test_transactions.py` | `/api/transactions`, struk | 93 | 93 | 0 | ![transactions](assets/pengujian/otomatis-transactions.png) |
| **Total** | | **201** | 201 | 0 | |
## 4. Pengujian API (Postman)

Base URL: `https://titikdana-production.up.railway.app`. Login memakai token Google, jadi request memakai cookie sesi `titikdana_session` yang disalin dari browser setelah login.

| ID | Endpoint | Skenario | Diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|---|
| A-01 | `GET /api/health` | Cek server dan database | 200, `status: ok` | 200, `status: ok` | Lulus | ![A-01](assets/pengujian/postman-health.png) |
| A-02 | `GET /api/me` | Dengan cookie sesi | 200, data akun | 200, data akun sesuai sesi | Lulus | ![A-02](assets/pengujian/postman-me.png) |
| A-03 | `GET /api/wallets` | Daftar kantong | 200, ada Kantong Utama | 200, daftar kantong tampil termasuk Kantong Utama | Lulus | ![A-03](assets/pengujian/postman-wallets-get.png) |
| A-04 | `POST /api/wallets` | Buat kantong bank, saldo awal 50000 | 201, saldo awal terambil dari Kantong Utama | 201, kantong dibuat dan saldo awal terambil dari Kantong Utama | Lulus | ![A-04](assets/pengujian/postman-wallets-post.png) |
| A-05 | `PUT /api/wallets/{id}` | Ubah nama kantong | 200, nama berubah | 200, nama kantong berhasil diperbarui | Lulus | ![A-05](assets/pengujian/postman-wallets-put.png) |
| A-06 | `DELETE /api/wallets/{id}` | Hapus kantong | 200, sisa saldo pindah ke Kantong Utama | 200, kantong terhapus dan sisa saldo pindah ke Kantong Utama | Lulus | ![A-06](assets/pengujian/postman-wallets-delete.png) |
| A-07 | `GET /api/categories` | Daftar kategori per jenis | 200, kategori default tersedia | 200, kategori default tersedia sesuai jenis | Lulus | ![A-07](assets/pengujian/postman-categories-get.png) |
| A-08 | `POST /api/categories` | Tambah kategori | 201 | 201, kategori baru tersimpan | Lulus | ![A-08](assets/pengujian/postman-categories-post.png) |
| A-09 | `PUT /api/categories/{id}` | Ubah nama kategori | 200 | 200, nama kategori berhasil diubah | Lulus | ![A-09](assets/pengujian/postman-categories-put.png) |
| A-10 | `DELETE /api/categories/{id}` | Hapus kategori yang belum dipakai | 200 | 200, kategori berhasil dihapus | Lulus | ![A-10](assets/pengujian/postman-categories-delete.png) |
| A-11 | `POST /api/transactions` | Pemasukan | 201, saldo Kantong Utama bertambah | 201, pemasukan tercatat dan saldo Kantong Utama bertambah | Lulus | ![A-11](assets/pengujian/postman-tx-income.png) |
| A-12 | `POST /api/transactions` | Pengeluaran | 201, saldo kantong berkurang | 201, pengeluaran tercatat dan saldo kantong berkurang | Lulus | ![A-12](assets/pengujian/postman-tx-expense.png) |
| A-13 | `POST /api/transactions` | Transfer antar kantong | 201, total saldo tetap | 201, transfer berhasil dan total saldo tetap | Lulus | ![A-13](assets/pengujian/postman-tx-transfer.png) |
| A-14 | `POST /api/transactions` | Pengeluaran dengan foto struk (form-data) | 201, `has_receipt: true` | 201, transaksi tersimpan dengan `has_receipt: true` | Lulus | ![A-14](assets/pengujian/postman-tx-receipt.png) |
| A-15 | `GET /api/transactions/{id}/receipt` | Ambil foto struk | 200, gambar | 200, file gambar struk terkirim | Lulus | ![A-15](assets/pengujian/postman-receipt-get.png) |
| A-16 | `GET /api/transactions` | Filter `wallet_id`, `date_from`, `date_to`, `limit` | 200, hanya data yang cocok | 200, transaksi terfilter sesuai parameter | Lulus | ![A-16](assets/pengujian/postman-tx-list.png) |
| A-17 | `PUT /api/transactions/{id}` | Ubah nominal dan catatan | 200, saldo menyesuaikan | 200, nominal/catatan berubah dan saldo menyesuaikan | Lulus | ![A-17](assets/pengujian/postman-tx-put.png) |
| A-18 | `DELETE /api/transactions/{id}` | Hapus transaksi | 200, saldo kembali | 200, transaksi terhapus dan saldo kembali | Lulus | ![A-18](assets/pengujian/postman-tx-delete.png) |
| A-19 | `GET /api/summary` | Ringkasan dengan `include=charts&group_by=month` | 200, total dan grafik | 200, data ringkasan dan grafik tampil | Lulus | ![A-19](assets/pengujian/postman-summary.png) |

### Skenario gagal (negatif)

| ID | Skenario | Diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|
| N-01 | `GET /api/wallets` tanpa cookie | 401 | 401, akses ditolak karena belum login | Lulus | ![N-01](assets/pengujian/postman-neg-401.png) |
| N-02 | Pengeluaran melebihi saldo | Ditolak (validasi), saldo tidak berubah | Ditolak, saldo kantong tidak berubah | Lulus | ![N-02](assets/pengujian/postman-neg-saldo.png) |
| N-03 | Nominal 0 atau negatif | 422 | 422, gagal validasi nominal | Lulus | ![N-03](assets/pengujian/postman-neg-nominal.png) |
| N-04 | Transfer ke kantong yang sama | Ditolak | Ditolak, transfer ke kantong yang sama tidak diizinkan | Lulus | ![N-04](assets/pengujian/postman-neg-transfer-sama.png) |
| N-05 | Hapus kategori yang sudah dipakai transaksi | Ditolak | Ditolak, kategori terpakai tidak dapat dihapus | Lulus | ![N-05](assets/pengujian/postman-neg-kategori-terpakai.png) |
| N-06 | Upload file palsu (`.php` diganti nama `.jpg`) | Ditolak | Ditolak, validasi MIME/konten file gagal | Lulus | ![N-06](assets/pengujian/postman-neg-file-palsu.png) |
| N-07 | Ubah jenis transaksi (`income` jadi `expense`) | Ditolak: jenis tidak dapat diubah | Ditolak, jenis transaksi tidak dapat diubah | Lulus | ![N-07](assets/pengujian/postman-neg-ubah-jenis.png) |


## 5. Pengujian fungsional manual

Dijalankan di URL production dengan akun Google yang terdaftar sebagai penguji.

| ID | Fitur | Langkah | Diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|---|
| F-01 | Login Google | Klik tombol Google, pilih akun | Masuk Beranda | Login berhasil dan masuk ke Beranda | Lulus | ![F-01](assets/pengujian/f-login.png) |
| F-02 | Sesi tetap saat refresh | Tekan F5 setelah login | Tetap login | Setelah refresh, akun tetap login dan Beranda tampil | Lulus | ![F-02](assets/pengujian/f-refresh-sesi.png) |
| F-03 | Kartu ringkasan | Buka Beranda | Total saldo, pemasukan, pengeluaran sesuai data | Summary card sesuai dengan kondisi aktual pengeluaran dan pemasukan | Lulus | ![F-03](assets/pengujian/f-beranda.png) |
| F-04 | CRUD kantong | Tambah, ubah, hapus kantong | Daftar dan saldo benar | Kantong berhasil ditambah, namanya berhasil diubah, lalu kantong uji berhasil dihapus, daftar dan saldo total juga tampil benar | Lulus | ![F-04](assets/pengujian/f-kantong.png) |
| F-05 | CRUD kategori | Tambah, ubah, hapus kategori | Daftar benar; kategori terpakai tidak bisa dihapus | Kategori uji berhasil ditambahkan, diubah, dan dihapus, daftar kategori tampil sesuai perubahan. | Lulus | ![F-05](assets/pengujian/f-kategori.png) |
| F-06 | Tambah pemasukan | Isi form pemasukan | Saldo Kantong Utama bertambah | Pemasukan berhasil ditambahkan dan saldo kantong bertambah sesuai nominal | Lulus | ![F-06](assets/pengujian/f-pemasukan.png) |
| F-07 | Tambah pengeluaran | Isi form pengeluaran | Saldo kantong berkurang | Pengeluaran berhasil ditambahkan dan saldo kantong berkurang sesuai nominal | Lulus | ![F-07](assets/pengujian/f-pengeluaran.png) |
| F-08 | Transfer | Pindahkan dana antar kantong | Total saldo tidak berubah | Transfer berhasil, saldo kantong asal dan tujuan berubah sesuai nominal, sedangkan total saldo tetap. | Lulus | ![F-08](assets/pengujian/f-transfer.png) |
| F-09 | Saldo tidak cukup | Pengeluaran melebihi saldo | Pesan error tampil, data tidak tersimpan | Pengeluaran melebihi saldo ditolak, pesan error tampil, transaksi tidak tersimpan, dan saldo tetap. | Lulus | ![F-09](assets/pengujian/f-saldo-kurang.png) |
| F-10 | Foto struk | Unggah dan buka foto struk | Foto tampil di detail transaksi | Transaksi berhasil disimpan dan foto struk tampil di detail. | Lulus | ![F-10](assets/pengujian/f-struk.png) |
| F-11 | Ubah dan hapus transaksi | Ubah nominal, lalu hapus transaksi | Saldo dan laporan menyesuaikan | Nominal transaksi berhasil diubah dan transaksi berhasil dihapus, saldo menyesuaikan setelah setiap perubahan. | Lulus | ![F-11](assets/pengujian/f-ubah-hapus.png) |
| F-12 | Filter laporan | Filter kantong dan rentang tanggal | Daftar, total, dan grafik ikut berubah | Filter kantong dan tanggal mengubah daftar serta total laporan sesuai transaksi. | Lulus | ![F-12](assets/pengujian/f-laporan-filter.png) |
| F-13 | Logout | Keluar dari Profil | Kembali ke halaman login | Logout berhasil dan halaman Beranda meminta login kembali. | Lulus | ![F-14](assets/pengujian/f-logout.png) |

## 6. Pengujian keamanan dan isolasi data

| ID | Skenario | Diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|
| S-01 | Login dengan akun Google kedua | Data akun pertama tidak terlihat | Akun kedua hanya menampilkan data miliknya sendiri, data akun pertama tidak terlihat. | Lulus | ![S-01](assets/pengujian/s-akun-kedua.png) |
| S-02 | Akun kedua membuka struk milik akun pertama (`/api/transactions/{id}/receipt`) | 404 | Akun kedua tidak dapat membuka foto struk milik akun pertama, server mengembalikan 404. | Lulus | ![S-02](assets/pengujian/s-struk-orang-lain.png) |
| S-03 | Akun kedua mengubah atau menghapus transaksi akun pertama | 404 | Akun kedua tidak dapat menghapus transaksi milik akun pertama; server mengembalikan 404. | Lulus | ![S-03](assets/pengujian/s-ubah-orang-lain.png) |
| S-04 | Akses endpoint tanpa login | 401 | Endpoint /api/me menolak akses tanpa login dengan status 401. | Lulus | ![S-04](assets/pengujian/s-postman-neg-401.png) |
| S-05 | Cookie sesi | `HttpOnly`, `Secure`, `SameSite=Lax` | Cokie menunjukkan HttpOnly, Secure, dan SameSite=Lax | Lulus | ![S-05](assets/pengujian/s-cookie.png) |

## 7. Pengujian performa

### 7.1 Waktu respons API: sebelum dan sesudah memindahkan database

Pada awal deployment, database berada di EU West (Amsterdam) sedangkan aplikasi di Southeast Asia (Singapore). Setiap query menempuh jarak antar-benua. Database lalu dipindahkan ke Southeast Asia (Singapore). Pengukuran: DevTools → Network, Disable cache, tab Timing → Waiting for server response.

| Request | Sebelum (database EU) | Sesudah (database Singapore) | Selisih / Penurunan |
|---|---:|---:|---:|
| `POST /api/auth/google` (login) | 1,92 s | 74,51 ms (0,075 s) | -1,85 s (~96,1%) |
| `GET /api/summary` | 1,66 s | 43,88 ms (0,044 s) | -1,62 s (~97,4%) |
| `GET /api/wallets` | 2,82 s | 54,18 ms (0,054 s) | -2,77 s (~98,1%) |
| `GET /api/transactions?limit=5&page=1` | 4,45 s | 74,34 ms (0,074 s) | -4,38 s (~98,3%) |
| `POST /api/transactions` (tambah) | 7,3 s | 79,25 ms (0,079 s) | -7,22 s (~98,9%) |


Analisis: Waktu respons pada pengukuran awal didominasi oleh fase Waiting for server response (TTFB) akibat latensi lintas region ketika aplikasi di Southeast Asia (Singapore) mengakses database di EU West (Amsterdam), sementara aset statis sudah berada di kisaran 39-69 ms. Setelah database dipindahkan ke Southeast Asia (Singapore), waktu respons turun signifikan: POST /api/auth/google dari 1,92 s menjadi 74,51 ms (sekitar 96,1%), GET /api/summary dari 1,66 s menjadi 43,88 ms (sekitar 97,4%), GET /api/wallets dari 2,82 s menjadi 54,18 ms (sekitar 98,1%), GET /api/transactions?limit=5&page=1 dari 4,45 s menjadi 74,34 ms (sekitar 98,3%), dan POST /api/transactions dari 7,3 s menjadi 79,25 ms (sekitar 98,9%). Untuk Total muat halaman (Finish), angka 11,80 s pada kondisi awal masih perlu diukur ulang tanpa Keep log agar perbandingan cold load setara.

### 7.2 Lighthouse (Performance)

| Mode | Skor Performance | First Contentful Paint | Largest Contentful Paint | Bukti |
|---|---|---|---|---|
| Desktop | 96 | 0.5s | 1.0s | ![desktop](assets/pengujian/perf-lighthouse-desktop.png) |
| Mobile | 78 | 1.6s | 5.4s | ![mobile](assets/pengujian/perf-lighthouse-mobile.png) |

## 8. Pengujian aksesibilitas

| Pengujian | Cara | Hasil | Bukti |
|---|---|---|---|
| Lighthouse Accessibility | DevTools → Lighthouse → Accessibility, mode Snapshot setelah login | Skor 95 (16/17 audit lulus) | ![a11y](assets/pengujian/a11y-lighthouse.png) |
| Navigasi keyboard | Tekan Tab di tiap halaman; semua fitur terjangkau dan fokus terlihat | Lulus | ![keyboard](assets/pengujian/a11y-keyboard.png) |
| Label dan teks alternatif | Semua input berlabel, semua gambar punya `alt` | Lulus | ![label](assets/pengujian/a11y-label.png) |


## 9. Pengujian PWA dan offline

| Pengujian | Hasil | Bukti |
|---|---|---|
| Manifest terbaca | Manifest TitikDana terbaca | ![manifest](assets/pengujian/pwa-manifest.png) |
| Service worker `activated and is running` | Service worker TitikDana aktif dan berjalan. | ![sw](assets/pengujian/pwa-sw.png) |
| Cache app shell terisi | Cache app shell berisi halaman utama, manifest, dan ikon aplikasi. | ![cache](assets/pengujian/pwa-cache.png) |
| Halaman tetap terbuka saat offline (tanpa dinosaurus) | App shell TitikDana tetap terbuka saat offline. | ![offline](assets/pengujian/pwa-offline.png) |
| Banner offline tampil | Banner pemberitahuan offline tampil saat koneksi terputus. | ![banner](assets/pengujian/pwa-banner-offline.png) |

Catatan: App shell dapat dibuka saat offline, tetapi pembuatan dan perubahan transaksi belum didukung karena API membutuhkan koneksi internet.

## 10. Pengujian responsivitas

| Lebar layar | Perangkat acuan | Hasil | Bukti |
|---|---|---|---|
| 375 px | Ponsel | Tampilan menyesuaikan lebar layar, elemen tidak terpotong, dan tidak ada scroll horizontal. | ![375](assets/pengujian/resp-375.png) |
| 768 px | Tablet | Tampilan menyesuaikan lebar layar, elemen tidak terpotong, dan tidak ada scroll horizontal. | ![768](assets/pengujian/resp-768.png) |
| 1280 px | Laptop | Tampilan menyesuaikan lebar layar, elemen tidak terpotong, dan tidak ada scroll horizontal. | ![1280](assets/pengujian/resp-1280.png) |


## 11. Kesimpulan

Secara keseluruhan, pengujian TitikDana menunjukkan hasil yang sangat baik dengan seluruh skenario terukur yang tercatat lulus, meliputi 201 dari 201 pemeriksaan otomatis backend (100%), 19 dari 19 endpoint Postman ditambah 7 skenario negatif, 13 dari 13 skenario fungsional manual, serta 5 dari 5 pengujian keamanan dan isolasi data. Fitur wajib seperti autentikasi Google, CRUD kantong, kategori, dan transaksi, ringkasan saldo, grafik laporan, filter, serta unggah struk telah terpenuhi, dan penyamaan region database ke Singapore menurunkan latensi API secara drastis sekitar 96,1% hingga 98,9%. Pengujian Lighthouse mencatat skor Performance 96 pada Desktop dan 78 pada Mobile serta Accessibility 95 (16/17 audit lulus), sementara navigasi keyboard dan aspek PWA (manifest, service worker, cache, banner offline) serta responsivitas di 375 px, 768 px, dan 1280 px berjalan sesuai harapan. Keterbatasan yang masih ada meliputi belum tersedianya antrean sinkronisasi transaksi offline (IndexedDB), belum terukurnya ulang cold load Finish secara setara, serta catatan kecil aksesibilitas seperti atribut bahasa dokumen yang masih en dan beberapa label tanpa htmlFor.
