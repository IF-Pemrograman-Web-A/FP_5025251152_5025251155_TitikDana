<?php

declare(strict_types=1);

use App\Config\Env;
use App\Helpers\ApiException;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use App\Middleware\AuthMiddleware;

$root = dirname(__DIR__);

// Autoload sederhana: namespace App\ -> folder src/
spl_autoload_register(static function (string $class) use ($root): void {
    $prefix = 'App\\';
    if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
        return;
    }
    $file = $root . '/src/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

Env::load($root . '/.env');
date_default_timezone_set(Env::get('APP_TIMEZONE', 'Asia/Jakarta'));

$debug = Env::get('APP_ENV', 'production') !== 'production';
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

header('X-Content-Type-Options: nosniff');

// CORS: izinkan frontend yang terdaftar di FRONTEND_ORIGIN, termasuk cookie sesi
$allowedOrigins = array_filter(array_map('trim', explode(',', Env::get('FRONTEND_ORIGIN', ''))));
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($requestOrigin !== '' && in_array($requestOrigin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, X-HTTP-Method-Override');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Vary: Origin');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Sesi login (gc_maxlifetime harus ikut diatur, default PHP hanya 24 menit)
ini_set('session.gc_maxlifetime', (string) (int) Env::get('SESSION_LIFETIME', '604800'));
session_name(Env::get('SESSION_NAME', 'titikdana_session'));
session_set_cookie_params([
    'lifetime' => (int) Env::get('SESSION_LIFETIME', '604800'),
    'path' => '/',
    'secure' => Env::bool('SESSION_SECURE', false),
    'httponly' => true,
    'samesite' => Env::get('SESSION_SAMESITE', 'Lax'),
]);
session_start();

/** Menerjemahkan error database (termasuk SIGNAL dari trigger) menjadi respons API. */
function respondDatabaseError(PDOException $e, bool $debug): never
{
    $driverCode = (int) ($e->errorInfo[1] ?? 0);

    if ((string) $e->getCode() === '45000') {
        ApiResponse::error($e->errorInfo[2] ?? 'Data tidak valid', 422);
    }

    switch ($driverCode) {
        case 1451:
            ApiResponse::error('Data masih dipakai oleh data lain dan tidak dapat dihapus', 409);
        case 1452:
            ApiResponse::error('Data terkait tidak ditemukan atau bukan milik Anda', 422);
        case 1062:
            ApiResponse::error('Data dengan nilai yang sama sudah ada', 409);
        case 3819:
        case 4025:
            ApiResponse::error('Data melanggar aturan validasi', 422);
    }

    error_log('[DB] ' . $e->getMessage());
    ApiResponse::error($debug ? $e->getMessage() : 'Terjadi kesalahan pada server', 500);
}

try {
    $request = Request::capture(Env::get('APP_BASE_PATH', ''));
    $routes = require $root . '/routes/api.php';

    $pathMatched = false;
    $allowedMethods = [];

    foreach ($routes as [$method, $pattern, $handler, $requiresAuth]) {
        $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>\d+)', $pattern) . '$#';
        if (!preg_match($regex, $request->path, $matches)) {
            continue;
        }

        $pathMatched = true;
        if ($method !== $request->method) {
            $allowedMethods[] = $method;
            continue;
        }

        $params = array_map('intval', array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY));

        if ($requiresAuth) {
            if (!class_exists(AuthMiddleware::class)) {
                ApiResponse::error('Autentikasi belum diimplementasikan', 501);
            }
            AuthMiddleware::handle($request); // mengisi $request->userId atau menjawab 401
        }

        if ($handler instanceof Closure) {
            $handler($request, $params);
        } else {
            [$class, $action] = $handler;
            if (!class_exists($class) || !method_exists($class, $action)) {
                ApiResponse::error('Endpoint belum diimplementasikan', 501);
            }
            (new $class())->$action($request, $params);
        }

        ApiResponse::error('Handler tidak mengirim respons', 500);
    }

    if ($pathMatched) {
        header('Allow: ' . implode(', ', array_unique($allowedMethods)));
        ApiResponse::error('Metode tidak diizinkan', 405);
    }

    ApiResponse::notFound('Endpoint tidak ditemukan');
} catch (ApiException $e) {
    ApiResponse::error($e->getMessage(), $e->status, $e->errors);
} catch (PDOException $e) {
    respondDatabaseError($e, $debug);
} catch (Throwable $e) {
    error_log('[APP] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    ApiResponse::error($debug ? $e->getMessage() : 'Terjadi kesalahan pada server', 500);
}