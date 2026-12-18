<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Env;
use InvalidArgumentException;
use RuntimeException;

final class GoogleAuthService
{
    private const DEFAULT_TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

    /**
     * @return array{sub: string, email: string, name: string}
     *
     * @throws InvalidArgumentException jika token tidak valid (-> 401)
     * @throws RuntimeException         jika Google tidak dapat dihubungi atau konfigurasi salah (-> 5xx)
     */
    public function verify(string $idToken): array
    {
        $clientId = Env::get('GOOGLE_CLIENT_ID', '');
        if ($clientId === '') {
            throw new RuntimeException('GOOGLE_CLIENT_ID belum diatur di .env');
        }

        [$status, $body] = $this->fetchTokenInfo($idToken);

        if ($status === 400 || $status === 401) {
            throw new InvalidArgumentException('Token Google tidak valid atau kedaluwarsa');
        }
        if ($status !== 200) {
            throw new RuntimeException('Layanan verifikasi Google tidak merespons dengan benar');
        }

        $claims = json_decode($body, true);
        if (!is_array($claims)) {
            throw new RuntimeException('Respons verifikasi Google tidak dapat dibaca');
        }

        if (($claims['aud'] ?? '') !== $clientId) {
            throw new InvalidArgumentException('Token bukan untuk aplikasi ini');
        }
        if (!in_array($claims['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) {
            throw new InvalidArgumentException('Penerbit token tidak dikenali');
        }
        if ((int) ($claims['exp'] ?? 0) < time()) {
            throw new InvalidArgumentException('Token sudah kedaluwarsa');
        }
        if (($claims['email_verified'] ?? '') !== 'true' && ($claims['email_verified'] ?? false) !== true) {
            throw new InvalidArgumentException('Email Google belum terverifikasi');
        }

        $sub = (string) ($claims['sub'] ?? '');
        $email = (string) ($claims['email'] ?? '');
        if ($sub === '' || $email === '') {
            throw new InvalidArgumentException('Token tidak memuat identitas pengguna');
        }

        $name = trim((string) ($claims['name'] ?? ''));
        if ($name === '') {
            $name = strstr($email, '@', true) ?: $email;
        }

        return [
            'sub' => $sub,
            'email' => $email,
            'name' => function_exists('mb_substr') ? mb_substr($name, 0, 100) : substr($name, 0, 100),
        ];
    }

    /** @return array{0: int, 1: string} [status HTTP, body] */
    private function fetchTokenInfo(string $idToken): array
    {
        $url = Env::get('GOOGLE_TOKENINFO_URL', self::DEFAULT_TOKENINFO_URL)
            . '?id_token=' . rawurlencode($idToken);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_CONNECTTIMEOUT => 4,
        ]);
        $body = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $error = curl_error($ch);
        curl_close($ch);

        if ($body === false) {
            throw new RuntimeException('Tidak dapat menghubungi Google: ' . $error);
        }

        return [$status, (string) $body];
    }
}