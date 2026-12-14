USE titikdana;

DROP TRIGGER IF EXISTS trg_users_default_categories;
DROP TRIGGER IF EXISTS trg_users_main_wallet;
DROP TRIGGER IF EXISTS trg_tx_validate_category_bi;
DROP TRIGGER IF EXISTS trg_tx_validate_category_bu;
DROP TRIGGER IF EXISTS trg_wallets_lock_initial_balance;
DROP TRIGGER IF EXISTS trg_wallets_protect_main_bu;
DROP TRIGGER IF EXISTS trg_wallets_protect_main_bd;

DELIMITER $$

CREATE TRIGGER trg_users_default_categories
AFTER INSERT ON users
FOR EACH ROW
BEGIN
  INSERT INTO categories (user_id, name, type) VALUES
    (NEW.id, 'Uang Jajan',        'income'),
    (NEW.id, 'Gaji',              'income'),
    (NEW.id, 'Bonus',             'income'),
    (NEW.id, 'Tugas Kecil',       'income'),
    (NEW.id, 'Lain-lain',         'income'),
    (NEW.id, 'Makanan & Minuman', 'expense'),
    (NEW.id, 'Transportasi',      'expense'),
    (NEW.id, 'Kebutuhan Harian',  'expense'),
    (NEW.id, 'Pakaian',           'expense'),
    (NEW.id, 'Kesehatan',         'expense'),
    (NEW.id, 'Pendidikan',        'expense'),
    (NEW.id, 'Lain-lain',         'expense');
END$$

CREATE TRIGGER trg_users_main_wallet
AFTER INSERT ON users
FOR EACH ROW
BEGIN
  INSERT INTO wallets (user_id, name, type, is_main)
  VALUES (NEW.id, 'Kantong Utama', 'other', 1);
END$$

CREATE TRIGGER trg_tx_validate_category_bi
BEFORE INSERT ON transactions
FOR EACH ROW
BEGIN
  DECLARE v_type VARCHAR(10);
  DECLARE v_main TINYINT(1);

  IF NEW.type IN ('income','expense') THEN
    SELECT type INTO v_type FROM categories WHERE id = NEW.category_id;

    IF v_type <> NEW.type THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Jenis kategori tidak sesuai dengan jenis transaksi';
    END IF;
  END IF;

  IF NEW.type = 'income' THEN
    SELECT is_main INTO v_main FROM wallets WHERE id = NEW.wallet_id;

    IF v_main IS NULL OR v_main <> 1 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Pemasukan hanya dapat dicatat ke Kantong Utama';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_tx_validate_category_bu
BEFORE UPDATE ON transactions
FOR EACH ROW
BEGIN
  DECLARE v_type VARCHAR(10);
  DECLARE v_main TINYINT(1);

  IF NEW.type IN ('income','expense') THEN
    SELECT type INTO v_type FROM categories WHERE id = NEW.category_id;

    IF v_type <> NEW.type THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Jenis kategori tidak sesuai dengan jenis transaksi';
    END IF;
  END IF;

  IF NEW.type = 'income' THEN
    SELECT is_main INTO v_main FROM wallets WHERE id = NEW.wallet_id;

    IF v_main IS NULL OR v_main <> 1 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Pemasukan hanya dapat dicatat ke Kantong Utama';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_wallets_protect_main_bu
BEFORE UPDATE ON wallets
FOR EACH ROW
BEGIN
  IF OLD.is_main = 1 AND NEW.archived_at IS NOT NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Kantong Utama tidak dapat dihapus';
  END IF;
  IF NEW.is_main <> OLD.is_main THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Penanda Kantong Utama tidak dapat diubah';
  END IF;
END$$

CREATE TRIGGER trg_wallets_protect_main_bd
BEFORE DELETE ON wallets
FOR EACH ROW
BEGIN
  IF OLD.is_main = 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Kantong Utama tidak dapat dihapus';
  END IF;
END$$

DELIMITER ;