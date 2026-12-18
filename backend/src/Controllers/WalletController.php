<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiException;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use PDO;
use Throwable;

final class WalletController
{
    private const TYPES = ['cash', 'bank', 'e_wallet', 'other'];

    private const SELECT = 'SELECT wallet_id, name, type, is_main, current_balance FROM v_wallet_balances';

    //GET /api/wallets
    public function index(Request $request, array $params): void
    {
        $stmt = Database::getConnection()->prepare(
            self::SELECT . ' WHERE user_id = :uid AND archived_at IS NULL ORDER BY is_main DESC, wallet_id'
        );
        $stmt->execute(['uid' => $request->userId]);

        ApiResponse::success(array_map([self::class, 'present'], $stmt->fetchAll()));
    }

    //POST /api/wallets
    public function store(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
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

        try {
            $pdo->beginTransaction();

            $mainId = $this->lockMainWallet($pdo, $userId);
            $this->assertNameAvailable($pdo, $userId, $name, null);

            $pdo->prepare('INSERT INTO wallets (user_id, name, type) VALUES (:uid, :name, :type)')
                ->execute(['uid' => $userId, 'name' => $name, 'type' => $type]);
            $walletId = (int) $pdo->lastInsertId();

            if ($initial !== '0.00') {
                $this->insertTransfer($pdo, $userId, $mainId, $walletId, $initial, 'Saldo awal ' . $name);

                if ($this->balanceCents($pdo, $mainId) < 0) {
                    throw ApiException::validation(
                        ['initial_balance' => 'Saldo Kantong Utama tidak mencukupi'],
                        'Saldo Kantong Utama tidak mencukupi'
                    );
                }
            }

            $pdo->commit();
        } catch (Throwable $e) {
            $this->rollBack($pdo);
            throw $e;
        }

        ApiResponse::created(self::present($this->find($pdo, $userId, $walletId)), 'Kantong berhasil dibuat');
    }

    // PUT /api/wallets/{id} 
    public function update(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $wallet = $this->find($pdo, $userId, $params['id']);

        $body = $request->all();
        if (!array_key_exists('name', $body) && !array_key_exists('type', $body)) {
            ApiResponse::validation(['_' => 'Tidak ada data yang diubah']);
        }

        $errors = [];
        $name = $wallet['name'];
        $type = $wallet['type'];

        if (array_key_exists('name', $body)) {
            $name = $this->validName($body['name'], $errors) ?? $name;
        }
        if (array_key_exists('type', $body)) {
            if (!is_string($body['type']) || !in_array($body['type'], self::TYPES, true)) {
                $errors['type'] = 'Jenis kantong harus salah satu dari: ' . implode(', ', self::TYPES);
            } else {
                $type = $body['type'];
            }
        }
        if ($errors !== []) {
            ApiResponse::validation($errors);
        }

        $this->assertNameAvailable($pdo, $userId, $name, (int) $wallet['wallet_id']);

        $pdo->prepare('UPDATE wallets SET name = :name, type = :type WHERE id = :id AND user_id = :uid')
            ->execute(['name' => $name, 'type' => $type, 'id' => $wallet['wallet_id'], 'uid' => $userId]);

        ApiResponse::success(
            self::present($this->find($pdo, $userId, (int) $wallet['wallet_id'])),
            'Kantong berhasil diperbarui'
        );
    }

    //DELETE /api/wallets/{id}
    public function destroy(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $targetId = $params['id'];

        try {
            $pdo->beginTransaction();

            $stmt = $pdo->prepare(
                'SELECT id, name, is_main, archived_at FROM wallets
                  WHERE user_id = :uid AND (id = :id OR is_main = 1)
                  ORDER BY id FOR UPDATE'
            );
            $stmt->execute(['uid' => $userId, 'id' => $targetId]);

            $target = null;
            $main = null;
            foreach ($stmt->fetchAll() as $row) {
                if ((int) $row['id'] === $targetId) {
                    $target = $row;
                }
                if ((int) $row['is_main'] === 1) {
                    $main = $row;
                }
            }

            if ($target === null || $target['archived_at'] !== null) {
                throw ApiException::notFound('Kantong tidak ditemukan');
            }
            if ((int) $target['is_main'] === 1) {
                throw new ApiException('Kantong Utama tidak dapat dihapus', 409);
            }
            if ($main === null) {
                throw new ApiException('Kantong Utama tidak ditemukan', 500);
            }

            $cents = $this->balanceCents($pdo, $targetId);
            if ($cents < 0) {
                throw new ApiException('Saldo kantong tidak valid, kantong tidak dapat dihapus', 409);
            }

            $moved = self::fromCents($cents);
            if ($cents > 0) {
                $this->insertTransfer(
                    $pdo,
                    $userId,
                    $targetId,
                    (int) $main['id'],
                    $moved,
                    'Penutupan kantong ' . $target['name']
                );
            }

            $pdo->prepare('UPDATE wallets SET archived_at = NOW() WHERE id = :id AND user_id = :uid')
                ->execute(['id' => $targetId, 'uid' => $userId]);

            $pdo->commit();
        } catch (Throwable $e) {
            $this->rollBack($pdo);
            throw $e;
        }

        ApiResponse::success(['moved_amount' => $moved], 'Kantong berhasil dihapus');
    }

    //bantuan

    /** Kantong aktif milik pengguna ini, atau 404. */
    private function find(PDO $pdo, int $userId, int $id): array
    {
        $stmt = $pdo->prepare(
            self::SELECT . ' WHERE wallet_id = :id AND user_id = :uid AND archived_at IS NULL'
        );
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        $row = $stmt->fetch();

        if ($row === false) {
            ApiResponse::notFound('Kantong tidak ditemukan');
        }

        return $row;
    }

    private function lockMainWallet(PDO $pdo, int $userId): int
    {
        $stmt = $pdo->prepare('SELECT id FROM wallets WHERE user_id = :uid AND is_main = 1 FOR UPDATE');
        $stmt->execute(['uid' => $userId]);
        $id = $stmt->fetchColumn();

        if ($id === false) {
            throw new ApiException('Kantong Utama tidak ditemukan', 500);
        }

        return (int) $id;
    }

    private function insertTransfer(PDO $pdo, int $userId, int $fromId, int $toId, string $amount, string $note): void
    {
        $pdo->prepare(
            "INSERT INTO transactions (user_id, type, wallet_id, to_wallet_id, amount, transaction_date, note)
             VALUES (:uid, 'transfer', :from, :to, :amount, :date, :note)"
        )->execute([
            'uid' => $userId,
            'from' => $fromId,
            'to' => $toId,
            'amount' => $amount,
            'date' => date('Y-m-d'),
            'note' => $note,
        ]);
    }

    private function balanceCents(PDO $pdo, int $walletId): int
    {
        $stmt = $pdo->prepare('SELECT current_balance FROM v_wallet_balances WHERE wallet_id = :id');
        $stmt->execute(['id' => $walletId]);
        $value = (string) $stmt->fetchColumn();

        $negative = str_starts_with($value, '-');
        [$int, $dec] = array_pad(explode('.', ltrim($value, '-'), 2), 2, '0');
        $cents = ((int) $int) * 100 + (int) str_pad(substr($dec, 0, 2), 2, '0');

        return $negative ? -$cents : $cents;
    }

    private static function fromCents(int $cents): string
    {
        return intdiv($cents, 100) . '.' . str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }

    private function rollBack(PDO $pdo): void
    {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
    }

    //nama harus unik di antara kantong aktif milik pengguna
    private function assertNameAvailable(PDO $pdo, int $userId, string $name, ?int $exceptId): void
    {
        $stmt = $pdo->prepare(
            'SELECT 1 FROM wallets WHERE user_id = :uid AND archived_at IS NULL AND name = :name AND id <> :except'
        );
        $stmt->execute(['uid' => $userId, 'name' => $name, 'except' => $exceptId ?? 0]);

        if ($stmt->fetchColumn() !== false) {
            throw new ApiException('Nama kantong sudah dipakai', 409, ['name' => 'Nama kantong sudah dipakai']);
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
            'is_main' => (bool) $row['is_main'],
            'current_balance' => $row['current_balance'],
        ];
    }
}