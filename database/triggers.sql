USE titikdana;

DROP TRIGGER IF EXISTS trg_users_default_categories;
DROP TRIGGER IF EXISTS trg_tx_validate_category_bi;
DROP TRIGGER IF EXISTS trg_tx_validate_category_bu;
DROP TRIGGER IF EXISTS trg_wallets_lock_initial_balance;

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

CREATE TRIGGER trg_tx_validate_category_bi
BEFORE INSERT ON transactions
FOR EACH ROW
BEGIN
  DECLARE v_type   VARCHAR(10);
  DECLARE v_active TINYINT(1);

  IF NEW.type IN ('income','expense') THEN
    SELECT type, is_active INTO v_type, v_active
      FROM categories WHERE id = NEW.category_id;

    IF v_type <> NEW.type THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Jenis kategori tidak sesuai dengan jenis transaksi';
    END IF;
    IF v_active = 0 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Kategori tidak aktif dan tidak dapat dipakai';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_tx_validate_category_bu
BEFORE UPDATE ON transactions
FOR EACH ROW
BEGIN
  DECLARE v_type   VARCHAR(10);
  DECLARE v_active TINYINT(1);

  IF NEW.type IN ('income','expense') THEN
    SELECT type, is_active INTO v_type, v_active
      FROM categories WHERE id = NEW.category_id;

    IF v_type <> NEW.type THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Jenis kategori tidak sesuai dengan jenis transaksi';
    END IF;
    IF v_active = 0 AND NOT (NEW.category_id <=> OLD.category_id) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Kategori tidak aktif dan tidak dapat dipakai';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_wallets_lock_initial_balance
BEFORE UPDATE ON wallets
FOR EACH ROW
BEGIN
  IF NEW.initial_balance <> OLD.initial_balance
     AND EXISTS (SELECT 1 FROM transactions
                 WHERE wallet_id = OLD.id OR to_wallet_id = OLD.id) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Saldo awal tidak dapat diubah setelah kantong memiliki transaksi';
  END IF;
END$$

DELIMITER ;
