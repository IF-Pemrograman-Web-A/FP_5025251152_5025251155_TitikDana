<?php

declare(strict_types=1);

use App\Config\Database;
use App\Controllers\AuthController;
use App\Controllers\CategoryController;
use App\Controllers\ProfileController;
use App\Controllers\SummaryController;
use App\Controllers\TransactionController;
use App\Controllers\WalletController;
use App\Helpers\ApiResponse;
use App\Helpers\Request;

return [
    //cek server dan koneksi databse
    ['GET', '/api/health', static function (Request $request, array $params): void {
        try {
            Database::getConnection()->query('SELECT 1');
        } catch (Throwable) {
            ApiResponse::error('Database tidak dapat dihubungi', 503);
        }
        ApiResponse::success(['status' => 'ok', 'time' => date('c')]);
    }, false],

    ['POST', '/api/auth/google', [AuthController::class, 'google'], false],
    ['GET',  '/api/me',          [ProfileController::class, 'show'], true],
    ['POST', '/api/logout',      [AuthController::class, 'logout'], false],

    ['GET',    '/api/wallets',        [WalletController::class, 'index'], true],
    ['POST',   '/api/wallets',        [WalletController::class, 'store'], true],
    ['PUT',    '/api/wallets/{id}',   [WalletController::class, 'update'], true],
    ['DELETE', '/api/wallets/{id}',   [WalletController::class, 'destroy'], true],

    ['GET',    '/api/categories',       [CategoryController::class, 'index'], true],
    ['POST',   '/api/categories',       [CategoryController::class, 'store'], true],
    ['PUT',    '/api/categories/{id}',  [CategoryController::class, 'update'], true],
    ['DELETE', '/api/categories/{id}',  [CategoryController::class, 'destroy'], true],

    ['GET',    '/api/transactions',       [TransactionController::class, 'index'], true],
    ['POST',   '/api/transactions',       [TransactionController::class, 'store'], true],
    ['PUT',    '/api/transactions/{id}',  [TransactionController::class, 'update'], true],
    ['DELETE', '/api/transactions/{id}',  [TransactionController::class, 'destroy'], true],
    ['GET',    '/api/transactions/{id}/receipt', [TransactionController::class, 'receipt'], true],

    ['GET', '/api/summary', [SummaryController::class, 'index'], true],
];