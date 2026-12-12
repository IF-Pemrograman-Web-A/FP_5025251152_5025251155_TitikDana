<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use PDO;

final class WalletController
{
    private const TYPES = ['cash', 'bank', 'e_wallet', 'other'];

    private const SELECT = 'SELECT wallet_id, name, type, initial_balance, current_balance, has_transactions
                            FROM v_wallet_balances';

    /** GET /api/wallets */
    public function index(Request $request, array $params): void
    {
        $stmt = Database::getConnection()->prepare(self::SELECT . ' WHERE user_id = :uid ORDER BY wallet_id');
        $stmt->execute(['uid' => $request->userId]);

        ApiResponse::success(array_map([self::class, 'present'], $stmt->fetchAll()));
    }

    /** POST /api/wallets  Body: name, type (opsional, default cash), initial_balance (opsional, default 0) */
    public function store(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $errors = [];

        $name = $this->validName($request->input('name'), $errors);
        $type = $request->input('type', 'cash');
        if (!is_string($type) || !in_array($type, self::TYPES, true)) {
            $errors['type'] = 'Jenis kantong harus salah satu dari: ' . implode(', ', self::TYPES);
        }
        $initial = $this->validMoney($request->input('initial_balance', 0), $errors);

        if ($errors !== []) {
            ApiResponse::validation($errors);
        }
        $this->assertNameAvailable($pdo, (int) $request->userId, $name, null);

        $insert = $pdo->prepare(
            'INSERT INTO wallets (user_id, name, type, initial_balance) VALUES (:uid, :name, :type, :initial)'
        );
        $insert->execute([
            'uid' => $request->userId,
            'name' => $name,
            'type' => $type,
            'initial' => $initial,
        ]);

        $wallet = $this->find($pdo, (int) $request->userId, (int) $pdo->lastInsertId());
        ApiResponse::created(self::present($wallet), 'Kantong berhasil dibuat');
    }

    /** PUT /api/wallets/{id}  Body: salah satu atau lebih dari name, type, initial_balance */
    public function update(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $wallet = $this->find($pdo, $userId, $params['id']);

        $body = $request->all();
        $fields = array_intersect(['name', 'type', 'initial_balance'], array_keys($body));
        if ($fields === []) {
            ApiResponse::validation(['_' => 'Tidak ada data yang diubah']);
        }

        $errors = [];
        $set = [];
        $bind = ['id' => $wallet['wallet_id'], 'uid' => $userId];

        if (array_key_exists('name', $body)) {
            $name = $this->validName($body['name'], $errors);
            if ($name !== null) {
                $set[] = 'name = :name';
                $bind['name'] = $name;
            }
        }
        if (array_key_exists('type', $body)) {
            if (!is_string($body['type']) || !in_array($body['type'], self::TYPES, true)) {
                $errors['type'] = 'Jenis kantong harus salah satu dari: ' . implode(', ', self::TYPES);
            } else {
                $set[] = 'type = :type';
                $bind['type'] = $body['type'];
            }
        }
        if (array_key_exists('initial_balance', $body)) {
            $initial = $this->validMoney($body['initial_balance'], $errors);
            if ($initial !== null && $initial !== $wallet['initial_balance']) {
                if ((int) $wallet['has_transactions'] === 1) {
                    $errors['initial_balance'] = 'Saldo awal tidak dapat diubah setelah kantong memiliki transaksi';
                } else {
                    $set[] = 'initial_balance = :initial';
                    $bind['initial'] = $initial;
                }
            }
        }

        if ($errors !== []) {
            ApiResponse::validation($errors);
        }
        if (isset($bind['name'])) {
            $this->assertNameAvailable($pdo, $userId, $bind['name'], (int) $wallet['wallet_id']);
        }

        if ($set !== []) {
            $pdo->prepare('UPDATE wallets SET ' . implode(', ', $set) . ' WHERE id = :id AND user_id = :uid')
                ->execute($bind);
        }

        ApiResponse::success(
            self::present($this->find($pdo, $userId, (int) $wallet['wallet_id'])),
            'Kantong berhasil diperbarui'
        );
    }

    /** DELETE /api/wallets/{id}  Ditolak (409) jika kantong sudah memiliki transaksi */
    public function destroy(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $wallet = $this->find($pdo, $userId, $params['id']);

        if ((int) $wallet['has_transactions'] === 1) {
            ApiResponse::error(
                'Kantong tidak dapat dihapus karena masih memiliki transaksi. Hapus transaksinya terlebih dahulu.',
                409
            );
        }

        $pdo->prepare('DELETE FROM wallets WHERE id = :id AND user_id = :uid')
            ->execute(['id' => $wallet['wallet_id'], 'uid' => $userId]);

        ApiResponse::success(null, 'Kantong berhasil dihapus');
    }

    /** Kantong milik pengguna ini, atau 404. */
    private function find(PDO $pdo, int $userId, int $id): array
    {
        $stmt = $pdo->prepare(self::SELECT . ' WHERE wallet_id = :id AND user_id = :uid');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        $row = $stmt->fetch();

        if ($row === false) {
            ApiResponse::notFound('Kantong tidak ditemukan');
        }

        return $row;
    }

    private function assertNameAvailable(PDO $pdo, int $userId, string $name, ?int $exceptId): void
    {
        $stmt = $pdo->prepare('SELECT 1 FROM wallets WHERE user_id = :uid AND name = :name AND id <> :except');
        $stmt->execute(['uid' => $userId, 'name' => $name, 'except' => $exceptId ?? 0]);

        if ($stmt->fetchColumn() !== false) {
            ApiResponse::error('Nama kantong sudah dipakai', 409, ['name' => 'Nama kantong sudah dipakai']);
        }
    }

    private function validName(mixed $value, array &$errors): ?string
    {
        if (!is_string($value) || trim($value) === '') {
            $errors['name'] = 'Nama kantong wajib diisi';

            return null;
        }
        $name = trim($value);
        $length = function_exists('mb_strlen') ? mb_strlen($name) : strlen($name);
        if ($length > 100) {
            $errors['name'] = 'Nama kantong maksimal 100 karakter';

            return null;
        }

        return $name;
    }

    /** Menormalkan nominal menjadi string dengan 2 desimal ("150000" -> "150000.00"), atau mencatat error. */
    private function validMoney(mixed $value, array &$errors): ?string
    {
        $text = match (true) {
            is_int($value) => (string) $value,
            is_float($value) => number_format($value, 2, '.', ''),
            is_string($value) => trim($value),
            default => '',
        };

        if (!preg_match('/^\d{1,13}(\.\d{1,2})?$/', $text)) {
            $errors['initial_balance'] = 'Saldo awal harus berupa angka 0 atau lebih (maksimal 2 desimal)';

            return null;
        }

        [$int, $dec] = array_pad(explode('.', $text, 2), 2, '');

        return (ltrim($int, '0') === '' ? '0' : ltrim($int, '0')) . '.' . str_pad($dec, 2, '0');
    }

    private static function present(array $row): array
    {
        return [
            'id' => (int) $row['wallet_id'],
            'name' => $row['name'],
            'type' => $row['type'],
            'initial_balance' => $row['initial_balance'],
            'current_balance' => $row['current_balance'],
            'has_transactions' => (bool) $row['has_transactions'],
        ];
    }
}