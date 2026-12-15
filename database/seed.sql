-- Urutan eksekusi: schema.sql -> seed.sql -> triggers.sql

USE titikdana;

SET NAMES utf8mb4;

INSERT INTO users (id, google_sub, email, name) VALUES
  (1, 'demo-google-sub-0001', 'demo@titikdana.test',  'Pengguna Demo'),
  (2, 'demo-google-sub-0002', 'tamu@titikdana.test',  'Pengguna Kedua');

-- Setiap pengguna punya satu Kantong Utama
INSERT INTO wallets (id, user_id, name, type, is_main) VALUES
  (1, 1, 'Kantong Utama', 'other',    1),
  (2, 1, 'Tunai',         'cash',     0),
  (3, 1, 'Bank',          'bank',     0),
  (4, 1, 'E-wallet',      'e_wallet', 0),
  (5, 2, 'Kantong Utama', 'other',    1);

INSERT INTO categories (id, user_id, name, type) VALUES
  -- pemasukan
  (1,  1, 'Uang Jajan',          'income'),
  (2,  1, 'Gaji',                'income'),
  (3,  1, 'Bonus',               'income'),
  (4,  1, 'Tugas Kecil',         'income'),
  (5,  1, 'Lain-lain',           'income'),
  -- pengeluaran
  (6,  1, 'Makanan & Minuman',   'expense'),
  (7,  1, 'Transportasi',        'expense'),
  (8,  1, 'Kebutuhan Harian',    'expense'),
  (9,  1, 'Pakaian',             'expense'),
  (10, 1, 'Kesehatan',           'expense'),
  (11, 1, 'Pendidikan',          'expense'),
  (12, 1, 'Lain-lain',           'expense');

INSERT INTO categories (id, user_id, name, type) VALUES
  (13, 2, 'Uang Jajan',          'income'),
  (14, 2, 'Makanan & Minuman',   'expense');

INSERT INTO transactions
  (user_id, type, wallet_id, to_wallet_id, category_id, amount, transaction_date, note)
VALUES
  -- November
  (1, 'income',   1, NULL, 1, 3000000.00, '2026-11-01', 'Uang jajan bulanan'),
  (1, 'transfer', 1, 2,    NULL, 300000.00, '2026-11-01', 'Saldo awal Tunai'),
  (1, 'transfer', 1, 3,    NULL, 2000000.00, '2026-11-01', 'Saldo awal Bank'),
  (1, 'transfer', 1, 4,    NULL, 150000.00, '2026-11-01', 'Saldo awal E-wallet'),
  (1, 'expense',  2, NULL, 6,   25000.00, '2026-11-02', 'Makan siang'),
  (1, 'expense',  4, NULL, 7,   18000.00, '2026-11-03', 'Ojek ke kampus'),
  (1, 'transfer', 3, 4,    NULL, 200000.00, '2026-11-05', 'Isi saldo e-wallet'),
  (1, 'transfer', 3, 2,    NULL, 300000.00, '2026-11-05', 'Tarik tunai'),
  (1, 'expense',  2, NULL, 8,   45000.00, '2026-11-07', 'Sabun dan sampo'),
  (1, 'expense',  3, NULL, 11, 350000.00, '2026-11-10', 'Buku kuliah'),
  (1, 'expense',  4, NULL, 6,   32000.00, '2026-11-12', 'Kopi dan roti'),
  (1, 'income',   1, NULL, 4,  150000.00, '2026-11-15', 'Bantu tugas teman'),
  (1, 'expense',  2, NULL, 6,   28000.00, '2026-11-18', 'Makan malam'),
  (1, 'expense',  3, NULL, 9,  275000.00, '2026-11-20', 'Kemeja'),
  (1, 'expense',  4, NULL, 7,   24000.00, '2026-11-25', 'Ojek online'),
  (1, 'expense',  3, NULL, 10,  85000.00, '2026-11-28', 'Obat flu'),
  (1, 'income',   1, NULL, 1, 3000000.00, '2026-12-01', 'Uang jajan bulanan'),
  (1, 'expense',  2, NULL, 6,   22000.00, '2026-12-02', 'Sarapan'),
  (1, 'expense',  4, NULL, 6,   41000.00, '2026-12-03', 'Makan bersama teman'),
  (1, 'transfer', 3, 4,    NULL, 150000.00, '2026-12-04', 'Isi saldo e-wallet'),
  (1, 'income',   1, NULL, 3,  100000.00, '2026-12-05', 'Bonus cashback'),
  (1, 'expense',  2, NULL, 7,   15000.00, '2026-12-06', 'Angkot'),
  (1, 'expense',  3, NULL, 12,  60000.00, '2026-12-07', 'Keperluan lain');

INSERT INTO transactions
  (user_id, type, wallet_id, to_wallet_id, category_id, amount, transaction_date, note)
VALUES
  (2, 'income',  5, NULL, 13, 200000.00, '2026-12-01', 'Uang jajan'),
  (2, 'expense', 5, NULL, 14,  35000.00, '2026-12-03', 'Makan siang');