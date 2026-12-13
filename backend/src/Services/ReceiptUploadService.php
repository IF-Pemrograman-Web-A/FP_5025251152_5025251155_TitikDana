<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Env;
use finfo;
use RuntimeException;

/**
 * Validasi, penyimpanan, dan pembacaan foto struk.
 * File disimpan di luar folder publik dengan nama acak; database hanya menyimpan nama file.
 */
final class ReceiptUploadService
{
    private const EXTENSION_BY_MIME = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    private const MIME_BY_EXTENSION = [
        'jpg' => 'image/jpeg',
        'png' => 'image/png',
        'webp' => 'image/webp',
    ];

    private const NAME_PATTERN = '/^[a-f0-9]{32}\.(jpg|png|webp)$/';

    /** Mengembalikan pesan error, atau null jika file valid. */
    public function validate(array $file): ?string
    {
        $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
        if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
            return 'Ukuran foto melebihi batas ' . $this->maxMegabytes() . ' MB';
        }
        if ($error !== UPLOAD_ERR_OK) {
            return 'Foto struk gagal diunggah, coba lagi';
        }

        $tmp = (string) ($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            return 'Berkas unggahan tidak valid';
        }
        if ((int) ($file['size'] ?? 0) > $this->maxBytes()) {
            return 'Ukuran foto melebihi batas ' . $this->maxMegabytes() . ' MB';
        }

        // Tipe asli ditentukan dari isi file, bukan dari ekstensi atau tipe kiriman browser
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
        if (!isset(self::EXTENSION_BY_MIME[$mime])) {
            return 'Foto struk harus berformat JPG, PNG, atau WebP';
        }
        if (@getimagesize($tmp) === false) {
            return 'Berkas bukan gambar yang valid';
        }

        return null;
    }

    /**
     * Menyimpan file yang SUDAH lolos validate(). Mengembalikan nama file acak.
     *
     * @throws RuntimeException jika gagal menulis ke disk
     */
    public function store(array $file): string
    {
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $name = bin2hex(random_bytes(16)) . '.' . self::EXTENSION_BY_MIME[$mime];

        $dir = $this->storageDir();
        if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) {
            throw new RuntimeException('Folder penyimpanan struk tidak dapat dibuat: ' . $dir);
        }
        if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
            throw new RuntimeException('Foto struk gagal disimpan ke ' . $dir);
        }

        return $name;
    }

    public function delete(?string $name): void
    {
        if ($name === null || !preg_match(self::NAME_PATTERN, $name)) {
            return;
        }
        $path = $this->storageDir() . '/' . $name;
        if (is_file($path)) {
            @unlink($path);
        }
    }

    /** @return array{0: string, 1: string}|null [path file, mime] atau null jika tidak ada */
    public function locate(string $name): ?array
    {
        if (!preg_match(self::NAME_PATTERN, $name)) {
            return null;
        }
        $path = $this->storageDir() . '/' . $name;
        if (!is_file($path)) {
            return null;
        }

        return [$path, self::MIME_BY_EXTENSION[pathinfo($name, PATHINFO_EXTENSION)]];
    }

    private function storageDir(): string
    {
        $configured = Env::get('RECEIPT_STORAGE_PATH', '');
        if ($configured !== null && $configured !== '') {
            return rtrim($configured, '/\\');
        }

        return dirname(__DIR__, 2) . '/storage/receipts';
    }

    private function maxMegabytes(): float
    {
        return (float) Env::get('UPLOAD_MAX_MB', '2');
    }

    private function maxBytes(): int
    {
        return (int) ($this->maxMegabytes() * 1024 * 1024);
    }
}