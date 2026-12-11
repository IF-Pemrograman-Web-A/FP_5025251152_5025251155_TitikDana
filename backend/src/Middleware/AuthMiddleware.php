<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Helpers\ApiResponse;
use App\Helpers\Request;

/**
 * Memastikan request berasal dari pengguna yang sudah login.
 * Identitas HANYA diambil dari sesi server, tidak pernah dari input frontend.
 */
final class AuthMiddleware
{
    public const SESSION_KEY = 'user_id';

    public static function handle(Request $request): void
    {
        $userId = $_SESSION[self::SESSION_KEY] ?? null;

        if (!is_int($userId) || $userId <= 0) {
            ApiResponse::unauthorized();
        }

        $request->userId = $userId;
    }
}