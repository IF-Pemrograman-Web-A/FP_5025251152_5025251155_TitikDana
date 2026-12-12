<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use PDO;
    
final class CategoryController
{
    private const TYPES = ['income', 'expense'];

    private const SELECT = 'SELECT c.id, c.name, c.type,
                                   EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = c.id) AS in_use
                            FROM categories c';

    /** GET /api/categories?type=income|expense (type opsional) */
    public function index(Request $request, array $params): void
    {
        $sql = self::SELECT . ' WHERE c.user_id = :uid';
        $bind = ['uid' => $request->userId];

        $type = $request->query('type');
        if ($type !== null && $type !== '') {
            if (!is_string($type) || !in_array($type, self::TYPES, true)) {
                ApiResponse::validation(['type' => 'Jenis kategori harus income atau expense']);
            }
            $sql .= ' AND c.type = :type';
            $bind['type'] = $type;
        }

        $stmt = Database::getConnection()->prepare($sql . ' ORDER BY c.type, c.name');
        $stmt->execute($bind);

        ApiResponse::success(array_map([self::class, 'present'], $stmt->fetchAll()));
    }

    /** POST /api/categories  Body: name, type */
    public function store(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $errors = [];

        $name = $this->validName($request->input('name'), $errors);
        $type = $request->input('type');
        if (!is_string($type) || !in_array($type, self::TYPES, true)) {
            $errors['type'] = 'Jenis kategori harus income atau expense';
        }

        if ($errors !== []) {
            ApiResponse::validation($errors);
        }
        $this->assertNameAvailable($pdo, (int) $request->userId, $type, $name, null);

        $pdo->prepare('INSERT INTO categories (user_id, name, type) VALUES (:uid, :name, :type)')
            ->execute(['uid' => $request->userId, 'name' => $name, 'type' => $type]);

        $category = $this->find($pdo, (int) $request->userId, (int) $pdo->lastInsertId());
        ApiResponse::created(self::present($category), 'Kategori berhasil dibuat');
    }

    /** PUT /api/categories/{id}  Body: name dan/atau type */
    public function update(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $category = $this->find($pdo, $userId, $params['id']);

        $body = $request->all();
        if (!array_key_exists('name', $body) && !array_key_exists('type', $body)) {
            ApiResponse::validation(['_' => 'Tidak ada data yang diubah']);
        }

        $errors = [];
        $name = $category['name'];
        $type = $category['type'];

        if (array_key_exists('name', $body)) {
            $name = $this->validName($body['name'], $errors) ?? $name;
        }
        if (array_key_exists('type', $body)) {
            if (!is_string($body['type']) || !in_array($body['type'], self::TYPES, true)) {
                $errors['type'] = 'Jenis kategori harus income atau expense';
            } else {
                $type = $body['type'];
            }
        }
        if ($errors !== []) {
            ApiResponse::validation($errors);
        }

        if ($type !== $category['type'] && (int) $category['in_use'] === 1) {
            ApiResponse::error(
                'Jenis kategori tidak dapat diubah karena sudah dipakai transaksi',
                409,
                ['type' => 'Jenis kategori tidak dapat diubah karena sudah dipakai transaksi']
            );
        }
        $this->assertNameAvailable($pdo, $userId, $type, $name, (int) $category['id']);

        $pdo->prepare('UPDATE categories SET name = :name, type = :type WHERE id = :id AND user_id = :uid')
            ->execute(['name' => $name, 'type' => $type, 'id' => $category['id'], 'uid' => $userId]);

        ApiResponse::success(
            self::present($this->find($pdo, $userId, (int) $category['id'])),
            'Kategori berhasil diperbarui'
        );
    }

    /** DELETE /api/categories/{id}  Ditolak (409) jika sudah dipakai transaksi */
    public function destroy(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $category = $this->find($pdo, $userId, $params['id']);

        if ((int) $category['in_use'] === 1) {
            ApiResponse::error('Kategori tidak dapat dihapus karena sudah dipakai oleh transaksi', 409);
        }

        $pdo->prepare('DELETE FROM categories WHERE id = :id AND user_id = :uid')
            ->execute(['id' => $category['id'], 'uid' => $userId]);

        ApiResponse::success(null, 'Kategori berhasil dihapus');
    }

    /** Kategori milik pengguna ini, atau 404. */
    private function find(PDO $pdo, int $userId, int $id): array
    {
        $stmt = $pdo->prepare(self::SELECT . ' WHERE c.id = :id AND c.user_id = :uid');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        $row = $stmt->fetch();

        if ($row === false) {
            ApiResponse::notFound('Kategori tidak ditemukan');
        }

        return $row;
    }

    private function assertNameAvailable(PDO $pdo, int $userId, string $type, string $name, ?int $exceptId): void
    {
        $stmt = $pdo->prepare(
            'SELECT 1 FROM categories WHERE user_id = :uid AND type = :type AND name = :name AND id <> :except'
        );
        $stmt->execute(['uid' => $userId, 'type' => $type, 'name' => $name, 'except' => $exceptId ?? 0]);

        if ($stmt->fetchColumn() !== false) {
            ApiResponse::error(
                'Nama kategori sudah dipakai pada jenis yang sama',
                409,
                ['name' => 'Nama kategori sudah dipakai pada jenis yang sama']
            );
        }
    }

    private function validName(mixed $value, array &$errors): ?string
    {
        if (!is_string($value) || trim($value) === '') {
            $errors['name'] = 'Nama kategori wajib diisi';

            return null;
        }
        $name = trim($value);
        $length = function_exists('mb_strlen') ? mb_strlen($name) : strlen($name);
        if ($length > 100) {
            $errors['name'] = 'Nama kategori maksimal 100 karakter';

            return null;
        }

        return $name;
    }

    private static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'type' => $row['type'],
            'in_use' => (bool) $row['in_use'],
        ];
    }
}