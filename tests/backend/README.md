# Pengujian Backend

Pengujian integrasi: skrip mengirim request HTTP sungguhan ke API yang berjalan di MySQL/MariaDB
lokal, lalu memeriksa respons dan efeknya pada saldo dan file.

## Isi folder

| File | Fungsi |
|---|---|
| `fake_google.py` | Server Google tiruan (meniru endpoint `tokeninfo`) agar login bisa diuji tanpa akun Google |
| `test_summary.py` | 54 pemeriksaan untuk `/api/summary` |
| `test_wallets.py` | 54 pemeriksaan untuk `/api/wallets` dan model Kantong Utama |
| `test_transactions.py` | 93 pemeriksaan untuk `/api/transactions` |

Total **201 pemeriksaan otomatis**. Hanya butuh Python 3 (tanpa library tambahan).

## Cara menjalankan

1. Siapkan database dari root repo: `mysql -u root -p < database/reset.sql`
2. Buat `backend/.env` dari `.env.example`, lalu tambahkan dua baris ini agar login memakai Google tiruan:
   ```
   GOOGLE_CLIENT_ID=test-client-id
   GOOGLE_TOKENINFO_URL=http://127.0.0.1:8098/tokeninfo
   ```
3. Jalankan Google tiruan: `python3 tests/backend/fake_google.py`
4. Jalankan backend dengan beberapa worker (diperlukan untuk uji paralel):
   `cd backend && PHP_CLI_SERVER_WORKERS=6 php -S 127.0.0.1:8099 -t public public/index.php`
5. Jalankan pengujian **sesuai urutan ini**:
   ```
   python3 tests/backend/test_summary.py
   python3 tests/backend/test_wallets.py
   python3 tests/backend/test_transactions.py
   ```

Urutan penting karena `test_summary.py` menghitung angka dari data seed murni, sedangkan dua tes
lainnya menambah data. Jalankan `reset.sql` ulang sebelum mengulang seluruh rangkaian.
Variabel opsional: `API_BASE` (default `http://127.0.0.1:8099`) dan `RECEIPT_DIR`
(default `backend/storage/receipts`). Jangan jalankan terhadap database production.

## Yang diuji

- **Kantong Utama:** pengguna baru otomatis memilikinya (saldo 0), tidak dapat dihapus, boleh diganti nama.
- **Membuat kantong:** saldo awal diambil dari Kantong Utama lewat transfer otomatis, total saldo dan pemasukan/pengeluaran tidak berubah, ditolak (dengan rollback penuh) jika saldo utama kurang, nama kembar, dan validasi input.
- **Menghapus kantong:** sisa saldo pindah ke Kantong Utama, transfer penutupan tercatat, kantong hilang dari daftar tetapi riwayatnya tetap, nama dapat dipakai lagi, ringkasan hanya menghitung kantong aktif.
- **Kantong terhapus:** tidak dapat dipakai transaksi baru; transaksi yang melibatkannya tidak dapat diubah atau dihapus.
- **Pemasukan:** selalu masuk ke Kantong Utama walau `wallet_id` lain dikirim, dan tidak dapat dipindahkan.
- **Pengeluaran dan transfer:** saldo berubah sesuai, ditolak jika saldo kurang, transfer ke kantong yang sama atau dengan struk ditolak.
- **Foto struk:** tersaji ke pemilik, 404 untuk orang lain, 401 tanpa login, file dibersihkan saat transaksi gagal atau dihapus, file palsu, skrip PHP yang menyamar, dan file terlalu besar ditolak.
- **Validasi:** kategori salah jenis atau milik orang lain, kantong milik orang lain, nominal tidak valid, tanggal tidak ada, catatan terlalu panjang.
- **Daftar:** urutan terbaru dulu, `limit`/`page`, filter jenis, kantong (termasuk transfer masuk), rentang tanggal, filter tidak valid, isolasi antar-pengguna.
- **Ubah dan hapus:** ditolak jika saldo kantong mana pun menjadi negatif, jenis transaksi tidak dapat diubah, ganti dan hapus struk.
- **Ringkasan:** total saldo, pemasukan, dan pengeluaran sama dengan hitungan manual dari seed; transfer tidak dihitung; periode default bulan berjalan; filter kantong; grafik per hari, minggu, dan bulan (`group_by`) dengan titik kosong terisi nol dan periode dipotong sesuai rentang; grafik per kategori.
- **Konkurensi:** 4 pembuatan kantong paralel yang masing-masing menghabiskan lebih dari separuh saldo Kantong Utama, dan 4 pengeluaran paralel dari satu kantong; tepat satu yang berhasil dan saldo tidak pernah negatif.