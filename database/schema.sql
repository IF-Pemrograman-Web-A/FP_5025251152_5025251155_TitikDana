CREATE DATABASE IF NOT EXISTS titikdana
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE titikdana;

CREATE TABLE users (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  google_sub VARCHAR(64)     NOT NULL COMMENT 'ID unik akun Google (klaim "sub")',
  email      VARCHAR(255)    NOT NULL,
  name       VARCHAR(100)    NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uq_users_google_sub (google_sub),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wallets (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(100)    NOT NULL,
  type        ENUM('cash','bank','e_wallet','other') NOT NULL DEFAULT 'cash',
  is_main     TINYINT(1)      NOT NULL DEFAULT 0
              COMMENT '1 = Kantong Utama (penampung semua pemasukan), satu per pengguna',
  archived_at DATETIME        NULL DEFAULT NULL
              COMMENT 'Terisi jika kantong dihapus; riwayat transaksinya tetap disimpan',

  active_name VARCHAR(100) GENERATED ALWAYS AS (IF(archived_at IS NULL, name, NULL)) STORED,
  main_marker TINYINT      GENERATED ALWAYS AS (IF(is_main = 1, 1, NULL)) STORED,

  PRIMARY KEY (id),
  UNIQUE KEY uq_wallets_user_active_name (user_id, active_name),
  UNIQUE KEY uq_wallets_user_main        (user_id, main_marker),
  UNIQUE KEY uq_wallets_id_user          (id, user_id),

  CONSTRAINT fk_wallets_user
    FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE categories (
  id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  name    VARCHAR(100)    NOT NULL,
  type    ENUM('income','expense') NOT NULL,

  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_user_type_name (user_id, type, name),
  UNIQUE KEY uq_categories_id_user        (id, user_id),

  CONSTRAINT fk_categories_user
    FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transactions (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          BIGINT UNSIGNED NOT NULL,
  type             ENUM('income','expense','transfer') NOT NULL,
  wallet_id        BIGINT UNSIGNED NOT NULL,
  to_wallet_id     BIGINT UNSIGNED NULL,
  category_id      BIGINT UNSIGNED NULL,
  amount           DECIMAL(15,2)   NOT NULL,
  transaction_date DATE            NOT NULL,
  note             VARCHAR(255)    NULL,
  receipt_path     VARCHAR(255)    NULL COMMENT 'Path foto struk hasil unggah (opsional)',
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                   COMMENT 'Pembeda urutan transaksi pada tanggal yang sama',

  PRIMARY KEY (id),

  KEY idx_tx_user_date        (user_id, transaction_date),
  KEY idx_tx_user_type_date   (user_id, type, transaction_date),
  KEY idx_tx_wallet_date      (wallet_id, transaction_date),
  KEY idx_tx_wallet_user      (wallet_id, user_id),
  KEY idx_tx_to_wallet_user   (to_wallet_id, user_id),
  KEY idx_tx_category_user    (category_id, user_id),

  CONSTRAINT fk_tx_user
    FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_tx_wallet
    FOREIGN KEY (wallet_id, user_id)    REFERENCES wallets (id, user_id),
  CONSTRAINT fk_tx_to_wallet
    FOREIGN KEY (to_wallet_id, user_id) REFERENCES wallets (id, user_id),
  CONSTRAINT fk_tx_category
    FOREIGN KEY (category_id, user_id)  REFERENCES categories (id, user_id),

  CONSTRAINT ck_tx_amount_positive
    CHECK (amount > 0),
  CONSTRAINT ck_tx_shape
    CHECK (
      (type IN ('income','expense')
         AND to_wallet_id IS NULL
         AND category_id  IS NOT NULL)
      OR
      (type = 'transfer'
         AND to_wallet_id IS NOT NULL
         AND category_id  IS NULL
         AND to_wallet_id <> wallet_id)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE OR REPLACE VIEW v_wallet_balances AS
SELECT
  w.id          AS wallet_id,
  w.user_id     AS user_id,
  w.name        AS name,
  w.type        AS type,
  w.is_main     AS is_main,
  w.archived_at AS archived_at,
  COALESCE((
    SELECT SUM(
      CASE
        WHEN t.wallet_id    = w.id AND t.type = 'income'   THEN  t.amount
        WHEN t.wallet_id    = w.id AND t.type = 'expense'  THEN -t.amount
        WHEN t.wallet_id    = w.id AND t.type = 'transfer' THEN -t.amount
        WHEN t.to_wallet_id = w.id AND t.type = 'transfer' THEN  t.amount
        ELSE 0
      END)
    FROM transactions t
    WHERE t.wallet_id = w.id OR t.to_wallet_id = w.id
  ), 0)         AS current_balance
FROM wallets w;