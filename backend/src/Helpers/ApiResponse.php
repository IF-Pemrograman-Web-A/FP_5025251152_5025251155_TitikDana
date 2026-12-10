<?php

declare(strict_types=1);

namespace App\Helpers;

final class ApiResponse
{
    public static function json(array $payload, int $status): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION
        );
        exit;
    }

    public static function success(mixed $data = null, string $message = 'Berhasil', int $status = 200): never
    {
        self::json(['success' => true, 'message' => $message, 'data' => $data], $status);
    }

    public static function created(mixed $data = null, string $message = 'Data berhasil dibuat'): never
    {
        self::success($data, $message, 201);
    }

    public static function error(string $message, int $status = 400, ?array $errors = null): never
    {
        $payload = ['success' => false, 'message' => $message];
        if ($errors !== null) {
            $payload['errors'] = $errors;
        }
        self::json($payload, $status);
    }

    /** @param array<string, string> $errors */
    public static function validation(array $errors, string $message = 'Data tidak valid'): never
    {
        self::error($message, 422, $errors);
    }

    public static function unauthorized(string $message = 'Silakan login terlebih dahulu'): never
    {
        self::error($message, 401);
    }

    public static function notFound(string $message = 'Data tidak ditemukan'): never
    {
        self::error($message, 404);
    }
}