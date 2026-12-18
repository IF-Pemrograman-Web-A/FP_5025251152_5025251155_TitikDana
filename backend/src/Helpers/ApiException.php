<?php

declare(strict_types=1);

namespace App\Helpers;

use RuntimeException;

/**
 * Exception yang diubah menjadi respons JSON oleh public/index.php.
 * Dipakai di service agar transaksi database bisa di-rollback dengan rapi sebelum menjawab.
 */
final class ApiException extends RuntimeException
{
    /** @param array<string, string>|null $errors */
    public function __construct(
        string $message,
        public readonly int $status = 400,
        public readonly ?array $errors = null,
    ) {
        parent::__construct($message);
    }

    /** @param array<string, string> $errors */
    public static function validation(array $errors, string $message = 'Data tidak valid'): self
    {
        return new self($message, 422, $errors);
    }

    public static function notFound(string $message = 'Data tidak ditemukan'): self
    {
        return new self($message, 404);
    }
}