<?php
//router untuk PHP built-in server: /api -> backend, selain itu -> hasil build React.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if (str_starts_with($path, '/api')) {
    chdir('/app/backend/public');
    require '/app/backend/public/index.php';
    return true;
}

$file = '/app/dist' . $path;
if ($path !== '/' && is_file($file)) {
    if (str_ends_with($path, '.webmanifest')) {
        header('Content-Type: application/manifest+json');
        readfile($file);
        return true;
    }
    return false;
}

//fallback
header('Content-Type: text/html; charset=utf-8');
readfile('/app/dist/index.html');
return true;