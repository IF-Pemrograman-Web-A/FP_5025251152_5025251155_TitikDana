<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiResponse;
use App\Helpers\Request;

final class ProfileController
{
    /** GET /api/me - data pengguna yang sedang login */
    public function show(Request $request, array $params): void
    {
        $stmt = Database::getConnection()->prepare(
            'SELECT id, name, email FROM users WHERE id = :id'
        );
        $stmt->execute(['id' => $request->userId]);
        $user = $stmt->fetch();

        if ($user === false) {
            // Sesi masih ada tetapi akunnya sudah tidak ada  dianggap belum login
            $_SESSION = [];
            session_destroy();
            ApiResponse::unauthorized();
        }

        ApiResponse::success($user);
    }
}