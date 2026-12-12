<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use App\Services\ReceiptUploadService;
use App\Services\TransactionService;

/** Lapisan HTTP tipis: seluruh aturan bisnis ada di TransactionService. */
final class TransactionController
{
    /**
     * GET /api/transactions
     */
    public function index(Request $request, array $params): void
    {
        ApiResponse::success($this->service()->list((int) $request->userId, $request->queryAll()));
    }

    /**
     * POST /api/transactions  (JSON, atau multipart/form-data jika ada foto di field `receipt`)
     * Field: type, wallet_id, amount, transaction_date, note?, category_id (income/expense),
     *        to_wallet_id (transfer).
     */
    public function store(Request $request, array $params): void
    {
        $transaction = $this->service()->create(
            (int) $request->userId,
            $request->all(),
            $request->file('receipt')
        );

        ApiResponse::created($transaction, 'Transaksi berhasil dicatat');
    }

    /**
     * PUT /api/transactions/{id}  (kirim sebagai POST + _method=PUT bila membawa file)
     * Field boleh parsial. `receipt` mengganti foto; `remove_receipt=true` menghapus foto.
     * Jenis transaksi tidak dapat diubah.
     */
    public function update(Request $request, array $params): void
    {
        $removeReceipt = filter_var($request->input('remove_receipt', false), FILTER_VALIDATE_BOOLEAN);

        $transaction = $this->service()->update(
            (int) $request->userId,
            $params['id'],
            $request->all(),
            $request->file('receipt'),
            $removeReceipt
        );

        ApiResponse::success($transaction, 'Transaksi berhasil diperbarui');
    }

    /** DELETE /api/transactions/{id} */
    public function destroy(Request $request, array $params): void
    {
        $this->service()->delete((int) $request->userId, $params['id']);

        ApiResponse::success(null, 'Transaksi berhasil dihapus');
    }

    /** GET /api/transactions/{id}/receipt - mengirim gambar, hanya untuk pemilik transaksi */
    public function receipt(Request $request, array $params): void
    {
        [$path, $mime] = $this->service()->receiptFile((int) $request->userId, $params['id']);

        header('Content-Type: ' . $mime);
        header('Content-Length: ' . filesize($path));
        header('Content-Disposition: inline');
        header('Cache-Control: private, max-age=86400');
        readfile($path);
        exit;
    }

    private function service(): TransactionService
    {
        return new TransactionService(Database::getConnection(), new ReceiptUploadService());
    }
}