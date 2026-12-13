# Pengujian Backend

Pengujian integrasi: skrip mengirim request HTTP sungguhan ke API yang berjalan di MySQL/MariaDB
lokal, lalu memeriksa respons dan efeknya pada saldo dan file.

## Isi folder

| File | Fungsi |
|---|---|
| `fake_google.py` | Server Google tiruan (meniru endpoint `tokeninfo`) agar login bisa diuji tanpa akun Google |
| `test_summary.py` | 53 pemeriksaan untuk `/api/summary`. Jalankan **pertama** setelah `reset.sql`, karena angkanya dihitung dari data seed murni |
| `test_transactions.py` | 74 pemeriksaan otomatis untuk transaksi (lihat daftar di bawah) |

Hanya butuh Python 3 (tanpa library tambahan).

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
5. Jalankan pengujian (urutan ini penting): `python3 tests/backend/test_summary.py` lalu `python3 tests/backend/test_transactions.py`

Variabel opsional: `API_BASE` (default `http://127.0.0.1:8099`) dan `RECEIPT_DIR`
(default `backend/storage/receipts`). Skrip membuat data uji sendiri, jadi jalankan
`reset.sql` ulang sebelum setiap pengujian. Jangan jalankan terhadap database production.

## Yang diuji

- **Pembuatan:** pemasukan, pengeluaran dengan foto struk, saldo bertambah/berkurang, file tersimpan dengan nama acak.
- **Foto struk:** tersaji ke pemilik, 404 untuk orang lain, 401 tanpa login, file dibersihkan saat transaksi gagal.
- **Transfer:** saldo asal dan tujuan berubah, total saldo tetap, ditolak jika kantong sama, saldo kurang, atau membawa struk.
- **Validasi:** kategori salah jenis atau milik orang lain, kantong milik orang lain, nominal tidak valid, tanggal tidak ada, catatan terlalu panjang.
- **Keamanan unggahan:** file teks atau skrip PHP yang menyamar sebagai gambar, dan file di atas batas ukuran, ditolak.
- **Daftar:** urutan terbaru dulu, `limit`/`page`, filter jenis, kantong (termasuk transfer masuk), rentang tanggal, filter tidak valid, isolasi antar-pengguna.
- **Ubah:** nominal, pindah kantong, ganti dan hapus struk, jenis tidak dapat diubah, ditolak jika saldo jadi negatif.
- **Hapus:** ditolak (409) jika membuat saldo negatif, file struk ikut terhapus, tidak bisa menghapus data orang lain.
- **Konkurensi:** 4 request paralel yang masing-masing menghabiskan 60% saldo; tepat satu yang berhasil dan saldo tidak pernah negatif.
- **Ringkasan** (`test_summary.py`): total saldo, pemasukan, dan pengeluaran sama dengan hitungan manual dari seed; transfer tidak dihitung; periode default bulan berjalan; filter kantong; grafik per hari, minggu, dan bulan (`group_by`) dengan titik kosong terisi nol dan periode yang dipotong sesuai rentang; grafik per kategori; isolasi antar-pengguna; filter tidak valid.