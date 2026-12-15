<?php

declare(strict_types=1);

namespace App\Services;

use App\Helpers\ApiException;
use DateTimeImmutable;
use PDO;
use Throwable;

final class TransactionService
{
    private const TYPES = ['income', 'expense', 'transfer'];
    private const MERGEABLE = ['wallet_id', 'to_wallet_id', 'category_id', 'amount', 'transaction_date', 'note'];

    private const SELECT = 'SELECT t.id, t.type, t.wallet_id, w.name AS wallet_name,
                                   t.to_wallet_id, tw.name AS to_wallet_name,
                                   t.category_id, c.name AS category_name,
                                   t.amount, t.transaction_date, t.note, t.receipt_path, t.created_at
                            FROM transactions t
                            JOIN wallets w ON w.id = t.wallet_id
                            LEFT JOIN wallets tw ON tw.id = t.to_wallet_id
                            LEFT JOIN categories c ON c.id = t.category_id';

    public function __construct(
        private readonly PDO $pdo,
        private readonly ReceiptUploadService $receipts,
    ) {
    }

    //baca

    /** @return array{items: array, page: int, limit: int, total: int} */
    public function list(int $userId, array $query): array
    {
        $errors = [];
        $where = ['t.user_id = :uid'];
        $bind = ['uid' => $userId];

        $walletRaw = $query['wallet_id'] ?? '';
        if ($walletRaw !== '') {
            $walletId = $this->parseId($walletRaw);
            if ($walletId === null) {
                $errors['wallet_id'] = 'wallet_id tidak valid';
            } else {
                $where[] = '(t.wallet_id = :wid1 OR t.to_wallet_id = :wid2)';
                $bind['wid1'] = $walletId;
                $bind['wid2'] = $walletId;
            }
        }

        $type = $query['type'] ?? '';
        if ($type !== '') {
            if (!is_string($type) || !in_array($type, self::TYPES, true)) {
                $errors['type'] = 'type harus income, expense, atau transfer';
            } else {
                $where[] = 't.type = :type';
                $bind['type'] = $type;
            }
        }

        $from = $this->parseOptionalDate($query['date_from'] ?? '', 'date_from', $errors);
        $to = $this->parseOptionalDate($query['date_to'] ?? '', 'date_to', $errors);
        if ($from !== null && $to !== null && $from > $to) {
            $errors['date_from'] = 'date_from tidak boleh setelah date_to';
        }
        if ($from !== null) {
            $where[] = 't.transaction_date >= :from';
            $bind['from'] = $from;
        }
        if ($to !== null) {
            $where[] = 't.transaction_date <= :to';
            $bind['to'] = $to;
        }

        $limit = $this->parsePositiveInt($query['limit'] ?? '', 50, 200, 'limit', $errors);
        $page = $this->parsePositiveInt($query['page'] ?? '', 1, 1000000, 'page', $errors);

        if ($errors !== []) {
            throw ApiException::validation($errors, 'Filter tidak valid');
        }

        $whereSql = ' WHERE ' . implode(' AND ', $where);

        $count = $this->pdo->prepare('SELECT COUNT(*) FROM transactions t' . $whereSql);
        $this->bindAll($count, $bind);
        $count->execute();
        $total = (int) $count->fetchColumn();

        $stmt = $this->pdo->prepare(
            self::SELECT . $whereSql . ' ORDER BY t.transaction_date DESC, t.id DESC LIMIT :limit OFFSET :offset'
        );
        $this->bindAll($stmt, $bind + ['limit' => $limit, 'offset' => ($page - 1) * $limit]);
        $stmt->execute();

        return [
            'items' => array_map([self::class, 'present'], $stmt->fetchAll()),
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
        ];
    }

    /** @return array{0: string, 1: string} [path file, mime] */
    public function receiptFile(int $userId, int $id): array
    {
        $stmt = $this->pdo->prepare('SELECT receipt_path FROM transactions WHERE id = :id AND user_id = :uid');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        $name = $stmt->fetchColumn();

        if ($name === false || $name === null) {
            throw ApiException::notFound('Foto struk tidak ditemukan');
        }

        return $this->receipts->locate((string) $name)
            ?? throw ApiException::notFound('Foto struk tidak ditemukan');
    }

    //tulis

    public function create(int $userId, array $input, ?array $file): array
    {
        $errors = [];
        $data = $this->normalize($input, $file !== null, $errors);
        $this->validateFile($file, $errors);
        if ($errors !== []) {
            throw ApiException::validation($errors);
        }

        $stored = $file !== null ? $this->receipts->store($file) : null;

        try {
            $this->pdo->beginTransaction();

            if ($data['type'] === 'income') {
                $data['wallet_id'] = $this->lockMainWallet($userId);
            }
            $this->lockAndCheckOwnership($userId, $data, $errors);
            $this->checkCategory($userId, $data, $errors);
            if ($errors !== []) {
                throw ApiException::validation($errors);
            }

            $this->pdo->prepare(
                'INSERT INTO transactions
                    (user_id, type, wallet_id, to_wallet_id, category_id, amount, transaction_date, note, receipt_path)
                 VALUES (:uid, :type, :wallet, :to_wallet, :category, :amount, :date, :note, :receipt)'
            )->execute([
                'uid' => $userId,
                'type' => $data['type'],
                'wallet' => $data['wallet_id'],
                'to_wallet' => $data['to_wallet_id'],
                'category' => $data['category_id'],
                'amount' => $data['amount'],
                'date' => $data['transaction_date'],
                'note' => $data['note'],
                'receipt' => $stored,
            ]);
            $id = (int) $this->pdo->lastInsertId();

            $this->assertNonNegative($this->walletIds($data), 'create');
            $this->pdo->commit();
        } catch (Throwable $e) {
            $this->rollBack();
            $this->receipts->delete($stored);
            throw $e;
        }

        return $this->find($userId, $id);
    }

    public function update(int $userId, int $id, array $input, ?array $file, bool $removeReceipt): array
    {
        $stored = null;
        $oldReceipt = null;
        $newReceipt = null;

        try {
            $this->pdo->beginTransaction();

            $existing = $this->lockTransaction($userId, $id);
            $oldReceipt = $existing['receipt_path'];

            if (isset($input['type']) && $input['type'] !== $existing['type']) {
                throw ApiException::validation(['type' => 'Jenis transaksi tidak dapat diubah']);
            }

            $merged = $existing;
            foreach (self::MERGEABLE as $key) {
                if (array_key_exists($key, $input)) {
                    $merged[$key] = $input[$key];
                }
            }

            $errors = [];
            $data = $this->normalize($merged, $file !== null, $errors);
            $this->validateFile($file, $errors);
            if ($errors !== []) {
                throw ApiException::validation($errors);
            }

            if ($data['type'] === 'income') {
                $data['wallet_id'] = (int) $existing['wallet_id'];
            }

            $affected = array_merge(
                $this->walletIds($data),
                $this->walletIds(['wallet_id' => $existing['wallet_id'], 'to_wallet_id' => $existing['to_wallet_id']])
            );
            $owned = $this->lockWallets($userId, $affected);
            $this->assertNoArchived($owned, $existing, 'diubah');
            $this->checkWallets($owned, $data, $errors);
            $this->checkCategory($userId, $data, $errors);
            if ($errors !== []) {
                throw ApiException::validation($errors);
            }

            if ($file !== null) {
                $stored = $this->receipts->store($file);
                $newReceipt = $stored;
            } else {
                $newReceipt = $removeReceipt ? null : $oldReceipt;
            }

            $this->pdo->prepare(
                'UPDATE transactions
                    SET wallet_id = :wallet, to_wallet_id = :to_wallet, category_id = :category,
                        amount = :amount, transaction_date = :date, note = :note, receipt_path = :receipt
                  WHERE id = :id AND user_id = :uid'
            )->execute([
                'wallet' => $data['wallet_id'],
                'to_wallet' => $data['to_wallet_id'],
                'category' => $data['category_id'],
                'amount' => $data['amount'],
                'date' => $data['transaction_date'],
                'note' => $data['note'],
                'receipt' => $newReceipt,
                'id' => $id,
                'uid' => $userId,
            ]);

            $this->assertNonNegative(array_unique($affected), 'update');
            $this->pdo->commit();
        } catch (Throwable $e) {
            $this->rollBack();
            $this->receipts->delete($stored);
            throw $e;
        }

        if ($oldReceipt !== null && $oldReceipt !== $newReceipt) {
            $this->receipts->delete($oldReceipt);
        }

        return $this->find($userId, $id);
    }

    public function delete(int $userId, int $id): void
    {
        try {
            $this->pdo->beginTransaction();

            $existing = $this->lockTransaction($userId, $id);
            $ids = $this->walletIds($existing);
            $this->assertNoArchived($this->lockWallets($userId, $ids), $existing, 'dihapus');

            $this->pdo->prepare('DELETE FROM transactions WHERE id = :id AND user_id = :uid')
                ->execute(['id' => $id, 'uid' => $userId]);

            $this->assertNonNegative($ids, 'delete');
            $this->pdo->commit();
        } catch (Throwable $e) {
            $this->rollBack();
            throw $e;
        }

        $this->receipts->delete($existing['receipt_path']);
    }

    //validasi

    /**
     * Memvalidasi bentuk data sesuai jenis transaksi. Field yang tidak relevan
     * (mis. category_id pada transfer) diabaikan.
     *
     * @param array<string, string> $errors
     */
    private function normalize(array $in, bool $hasFile, array &$errors): array
    {
        $type = $in['type'] ?? null;
        if (!is_string($type) || !in_array($type, self::TYPES, true)) {
            $errors['type'] = 'Jenis transaksi harus income, expense, atau transfer';
            $type = null;
        }

        // Pemasukan selalu ke Kantong Utama, jadi wallet_id dari input tidak dipakai
        $walletId = null;
        if ($type !== 'income') {
            $walletId = $this->parseId($in['wallet_id'] ?? null);
            if ($walletId === null) {
                $errors['wallet_id'] = $type === 'transfer' ? 'Kantong asal wajib dipilih' : 'Kantong wajib dipilih';
            }
        }

        $toWalletId = null;
        $categoryId = null;

        if ($type === 'transfer') {
            $toWalletId = $this->parseId($in['to_wallet_id'] ?? null);
            if ($toWalletId === null) {
                $errors['to_wallet_id'] = 'Kantong tujuan wajib dipilih';
            } elseif ($toWalletId === $walletId) {
                $errors['to_wallet_id'] = 'Kantong tujuan harus berbeda dari kantong asal';
            }
            if ($hasFile) {
                $errors['receipt'] = 'Transaksi transfer tidak memiliki foto struk';
            }
        } elseif ($type !== null) {
            $categoryId = $this->parseId($in['category_id'] ?? null);
            if ($categoryId === null) {
                $errors['category_id'] = 'Kategori wajib dipilih';
            }
        }

        $amount = $this->parseAmount($in['amount'] ?? null);
        if ($amount === null) {
            $errors['amount'] = 'Nominal harus berupa angka lebih dari 0 (maksimal 2 desimal)';
        }

        $date = $this->parseDate($in['transaction_date'] ?? null);
        if ($date === null) {
            $errors['transaction_date'] = 'Tanggal wajib diisi dengan format YYYY-MM-DD yang valid';
        }

        $note = $in['note'] ?? null;
        if ($note !== null && !is_string($note)) {
            $errors['note'] = 'Catatan harus berupa teks';
            $note = null;
        } elseif (is_string($note)) {
            $note = trim($note);
            $length = function_exists('mb_strlen') ? mb_strlen($note) : strlen($note);
            if ($length > 255) {
                $errors['note'] = 'Catatan maksimal 255 karakter';
            }
            $note = $note === '' ? null : $note;
        }

        return [
            'type' => $type,
            'wallet_id' => $walletId,
            'to_wallet_id' => $toWalletId,
            'category_id' => $categoryId,
            'amount' => $amount,
            'transaction_date' => $date,
            'note' => $note,
        ];
    }

    /** @param array<string, string> $errors */
    private function validateFile(?array $file, array &$errors): void
    {
        if ($file === null || isset($errors['receipt'])) {
            return;
        }
        $message = $this->receipts->validate($file);
        if ($message !== null) {
            $errors['receipt'] = $message;
        }
    }

    /**
     * Mengunci kantong yang terlibat lalu memastikan kantongnya milik pengguna dan masih aktif.
     *
     * @param array<string, string> $errors
     */
    private function lockAndCheckOwnership(int $userId, array $data, array &$errors): void
    {
        $this->checkWallets($this->lockWallets($userId, $this->walletIds($data)), $data, $errors);
    }

    /**
     * @param array<int, array{name: string, archived: bool}> $owned
     * @param array<string, string>                          $errors
     */
    private function checkWallets(array $owned, array $data, array &$errors): void
    {
        $usable = static fn (?int $id): bool => $id !== null && isset($owned[$id]) && !$owned[$id]['archived'];

        if (!$usable($data['wallet_id'])) {
            $errors['wallet_id'] = 'Kantong tidak ditemukan';
        }
        if ($data['to_wallet_id'] !== null && !$usable($data['to_wallet_id'])) {
            $errors['to_wallet_id'] = 'Kantong tujuan tidak ditemukan';
        }
    }

    /**
     * Transaksi yang melibatkan kantong yang sudah dihapus bersifat hanya-baca.
     *
     * @param array<int, array{name: string, archived: bool}> $owned
     */
    private function assertNoArchived(array $owned, array $existing, string $action): void
    {
        foreach ($this->walletIds($existing) as $id) {
            if (!isset($owned[$id]) || $owned[$id]['archived']) {
                throw new ApiException(
                    "Transaksi ini melibatkan kantong yang sudah dihapus sehingga tidak dapat $action",
                    409
                );
            }
        }
    }

    /** @param array<string, string> $errors */
    private function checkCategory(int $userId, array $data, array &$errors): void
    {
        if ($data['category_id'] === null) {
            return;
        }

        $stmt = $this->pdo->prepare('SELECT type FROM categories WHERE id = :id AND user_id = :uid');
        $stmt->execute(['id' => $data['category_id'], 'uid' => $userId]);
        $categoryType = $stmt->fetchColumn();

        if ($categoryType === false) {
            $errors['category_id'] = 'Kategori tidak ditemukan';
        } elseif ($categoryType !== $data['type']) {
            $errors['category_id'] = $data['type'] === 'income'
                ? 'Kategori ini bukan kategori pemasukan'
                : 'Kategori ini bukan kategori pengeluaran';
        }
    }

    /** Menolak (dan memicu rollback) jika ada kantong terdampak yang saldonya negatif. */
    private function assertNonNegative(array $walletIds, string $context): void
    {
        $ids = array_values(array_unique(array_filter($walletIds)));
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $this->pdo->prepare(
            "SELECT name, current_balance FROM v_wallet_balances WHERE wallet_id IN ($placeholders)"
        );
        $stmt->execute($ids);

        foreach ($stmt->fetchAll() as $row) {
            if ((float) $row['current_balance'] >= 0) {
                continue;
            }
            $name = $row['name'];

            throw match ($context) {
                'delete' => new ApiException(
                    "Transaksi tidak dapat dihapus karena saldo kantong {$name} akan menjadi negatif",
                    409
                ),
                'update' => ApiException::validation(
                    ['amount' => "Perubahan ini membuat saldo kantong {$name} menjadi negatif"],
                    'Saldo kantong tidak mencukupi'
                ),
                default => ApiException::validation(
                    ['amount' => "Saldo kantong {$name} tidak mencukupi"],
                    'Saldo kantong tidak mencukupi'
                ),
            };
        }
    }

    //bantuan

    private function lockTransaction(int $userId, int $id): array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM transactions WHERE id = :id AND user_id = :uid FOR UPDATE');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        $row = $stmt->fetch();

        if ($row === false) {
            throw ApiException::notFound('Transaksi tidak ditemukan');
        }

        return $row;
    }

    private function lockMainWallet(int $userId): int
    {
        $stmt = $this->pdo->prepare('SELECT id FROM wallets WHERE user_id = :uid AND is_main = 1 FOR UPDATE');
        $stmt->execute(['uid' => $userId]);
        $id = $stmt->fetchColumn();

        if ($id === false) {
            throw new ApiException('Kantong Utama tidak ditemukan', 500);
        }

        return (int) $id;
    }

    /**
     * Mengunci kantong milik pengguna dengan urutan id tetap (mencegah deadlock).
     * Kantong yang sudah dihapus ikut dikembalikan (archived = true) agar pemanggil bisa menolaknya.
     *
     * @param  int[] $ids
     * @return array<int, array{name: string, archived: bool}>
     */
    private function lockWallets(int $userId, array $ids): array
    {
        $ids = array_values(array_unique(array_filter($ids)));
        sort($ids);
        if ($ids === []) {
            return [];
        }

        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $this->pdo->prepare(
            "SELECT id, name, archived_at FROM wallets WHERE user_id = ? AND id IN ($placeholders) ORDER BY id FOR UPDATE"
        );
        $stmt->execute([$userId, ...$ids]);

        $owned = [];
        foreach ($stmt->fetchAll() as $row) {
            $owned[(int) $row['id']] = ['name' => $row['name'], 'archived' => $row['archived_at'] !== null];
        }

        return $owned;
    }

    /** @return int[] */
    private function walletIds(array $data): array
    {
        return array_values(array_filter(
            [$data['wallet_id'] ?? null, $data['to_wallet_id'] ?? null],
            static fn ($id) => $id !== null
        ));
    }

    private function find(int $userId, int $id): array
    {
        $stmt = $this->pdo->prepare(self::SELECT . ' WHERE t.id = :id AND t.user_id = :uid');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        $row = $stmt->fetch();

        if ($row === false) {
            throw ApiException::notFound('Transaksi tidak ditemukan');
        }

        return self::present($row);
    }

    private function rollBack(): void
    {
        if ($this->pdo->inTransaction()) {
            $this->pdo->rollBack();
        }
    }

    private function bindAll(\PDOStatement $stmt, array $bind): void
    {
        foreach ($bind as $key => $value) {
            $stmt->bindValue(':' . $key, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
    }

    private function parseId(mixed $value): ?int
    {
        if (is_int($value) && $value > 0) {
            return $value;
        }
        if (is_string($value) && ctype_digit($value) && (int) $value > 0) {
            return (int) $value;
        }

        return null;
    }

    /** Nominal > 0, maksimal 13 digit bulat dan 2 desimal. Dinormalkan ke "123.00". */
    private function parseAmount(mixed $value): ?string
    {
        $text = match (true) {
            is_int($value) => (string) $value,
            is_float($value) => number_format($value, 2, '.', ''),
            is_string($value) => trim($value),
            default => '',
        };

        if (!preg_match('/^\d{1,13}(\.\d{1,2})?$/', $text)) {
            return null;
        }
        [$int, $dec] = array_pad(explode('.', $text, 2), 2, '');
        $int = ltrim($int, '0') === '' ? '0' : ltrim($int, '0');
        $normalized = $int . '.' . str_pad($dec, 2, '0');

        return $normalized === '0.00' ? null : $normalized;
    }

    private function parseDate(mixed $value): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

        return ($date !== false && $date->format('Y-m-d') === $value) ? $value : null;
    }

    /** @param array<string, string> $errors */
    private function parseOptionalDate(mixed $value, string $field, array &$errors): ?string
    {
        if ($value === '' || $value === null) {
            return null;
        }
        $date = $this->parseDate($value);
        if ($date === null) {
            $errors[$field] = "$field harus berformat YYYY-MM-DD yang valid";
        }

        return $date;
    }

    /** @param array<string, string> $errors */
    private function parsePositiveInt(mixed $value, int $default, int $max, string $field, array &$errors): int
    {
        if ($value === '' || $value === null) {
            return $default;
        }
        if (!is_string($value) || !ctype_digit($value) || (int) $value < 1 || (int) $value > $max) {
            $errors[$field] = "$field harus berupa angka 1 sampai $max";

            return $default;
        }

        return (int) $value;
    }

    private static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'type' => $row['type'],
            'wallet_id' => (int) $row['wallet_id'],
            'wallet_name' => $row['wallet_name'],
            'to_wallet_id' => $row['to_wallet_id'] !== null ? (int) $row['to_wallet_id'] : null,
            'to_wallet_name' => $row['to_wallet_name'],
            'category_id' => $row['category_id'] !== null ? (int) $row['category_id'] : null,
            'category_name' => $row['category_name'],
            'amount' => $row['amount'],
            'transaction_date' => $row['transaction_date'],
            'note' => $row['note'],
            'has_receipt' => $row['receipt_path'] !== null,
            'created_at' => $row['created_at'],
        ];
    }
}