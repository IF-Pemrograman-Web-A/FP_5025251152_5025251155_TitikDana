<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use App\Middleware\AuthMiddleware;
use App\Services\GoogleAuthService;
use InvalidArgumentException;
use RuntimeException;

final class AuthController
{
    /**
     * POST /api/auth/google
     * Body JSON: {"credential": "<Google ID token>"}
     */
    public function google(Request $request, array $params): void
    {
        $credential = trim((string) $request->input('credential', ''));
        if ($credential === '') {
            ApiResponse::validation(['credential' => 'Token Google wajib diisi']);
        }

        try {
            $claims = (new GoogleAuthService())->verify($credential);
        } catch (InvalidArgumentException $e) {
            ApiResponse::error($e->getMessage(), 401);
        } catch (RuntimeException $e) {
            error_log('[AUTH] ' . $e->getMessage());
            ApiResponse::error('Verifikasi Google gagal, coba lagi beberapa saat', 502);
        }

        $pdo = Database::getConnection();

        $find = $pdo->prepare('SELECT id FROM users WHERE google_sub = :sub');
        $find->execute(['sub' => $claims['sub']]);
        $userId = $find->fetchColumn();

        if ($userId === false) {
            //user baru: trigger database membuat kategori bawaan secara otomatis
            $insert = $pdo->prepare(
                'INSERT INTO users (google_sub, email, name) VALUES (:sub, :email, :name)'
            );
            $insert->execute([
                'sub' => $claims['sub'],
                'email' => $claims['email'],
                'name' => $claims['name'],
            ]);
            $userId = (int) $pdo->lastInsertId();
        } else {
            $userId = (int) $userId;
            $update = $pdo->prepare('UPDATE users SET email = :email, name = :name WHERE id = :id');
            $update->execute([
                'email' => $claims['email'],
                'name' => $claims['name'],
                'id' => $userId,
            ]);
        }

        session_regenerate_id(true);
        $_SESSION[AuthMiddleware::SESSION_KEY] = $userId;

        ApiResponse::success([
            'id' => $userId,
            'name' => $claims['name'],
            'email' => $claims['email'],
        ], 'Login berhasil');
    }

    /** POST /api/logout */
    public function logout(Request $request, array $params): void
    {
        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $cookie = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 3600,
                'path' => $cookie['path'],
                'domain' => $cookie['domain'],
                'secure' => $cookie['secure'],
                'httponly' => $cookie['httponly'],
                'samesite' => $cookie['samesite'],
            ]);
        }
        session_destroy();

        ApiResponse::success(null, 'Logout berhasil');
    }
}