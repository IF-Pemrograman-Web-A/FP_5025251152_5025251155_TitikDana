<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\ApiResponse;
use App\Helpers\Request;
use DateTimeImmutable;
use PDO;

final class SummaryController
{
    public function index(Request $request, array $params): void
    {
        $pdo = Database::getConnection();
        $userId = (int) $request->userId;
        $errors = [];

        $walletId = null;
        $rawWallet = $request->query('wallet_id', '');
        if ($rawWallet !== '') {
            if (!is_string($rawWallet) || !ctype_digit($rawWallet) || (int) $rawWallet < 1) {
                $errors['wallet_id'] = 'wallet_id tidak valid';
            } else {
                $walletId = (int) $rawWallet;
            }
        }

        $from = $this->parseDate($request->query('date_from', ''), 'date_from', $errors);
        $to = $this->parseDate($request->query('date_to', ''), 'date_to', $errors);
        if ($from !== null && $to !== null && $from > $to) {
            $errors['date_from'] = 'date_from tidak boleh setelah date_to';
        }

        $include = $request->query('include', '');
        if ($include !== '' && $include !== 'charts') {
            $errors['include'] = 'include hanya boleh berisi: charts';
        }

        $groupBy = $request->query('group_by', '');
        if ($groupBy !== '' && (!is_string($groupBy) || !in_array($groupBy, ['day', 'week', 'month'], true))) {
            $errors['group_by'] = 'group_by harus day, week, atau month';
        }

        if ($errors !== []) {
            ApiResponse::validation($errors, 'Filter tidak valid');
        }

        if ($walletId !== null) {
            $own = $pdo->prepare('SELECT 1 FROM wallets WHERE id = :id AND user_id = :uid AND archived_at IS NULL');
            $own->execute(['id' => $walletId, 'uid' => $userId]);
            if ($own->fetchColumn() === false) {
                ApiResponse::notFound('Kantong tidak ditemukan');
            }
        }

        if ($from === null && $to === null) {
            $today = new DateTimeImmutable('today');
            $from = $today->modify('first day of this month')->format('Y-m-d');
            $to = $today->modify('last day of this month')->format('Y-m-d');
        }

        // Filter untuk data transaksi: hanya pemasukan dan pengeluaran (transfer dikecualikan)
        $where = "t.user_id = :uid AND t.type IN ('income', 'expense')";
        $bind = ['uid' => $userId];
        if ($walletId !== null) {
            $where .= ' AND t.wallet_id = :wid';
            $bind['wid'] = $walletId;
        }
        if ($from !== null) {
            $where .= ' AND t.transaction_date >= :from';
            $bind['from'] = $from;
        }
        if ($to !== null) {
            $where .= ' AND t.transaction_date <= :to';
            $bind['to'] = $to;
        }

        $data = [
            'period' => ['date_from' => $from, 'date_to' => $to],
            'total_balance' => $this->totalBalance($pdo, $userId, $walletId),
        ];

        $totals = ['income' => '0.00', 'expense' => '0.00'];
        foreach ($this->rows(
            $pdo,
            "SELECT t.type, SUM(t.amount) AS total FROM transactions t WHERE $where GROUP BY t.type",
            $bind
        ) as $row) {
            $totals[$row['type']] = $this->money($row['total']);
        }
        $data['total_income'] = $totals['income'];
        $data['total_expense'] = $totals['expense'];

        if ($include === 'charts') {
            $data['charts'] = [
                'over_time' => $this->overTime($pdo, $where, $bind, $from, $to, (string) $groupBy),
                'expense_by_category' => $this->byCategory($pdo, $where, $bind, 'expense'),
                'income_by_category' => $this->byCategory($pdo, $where, $bind, 'income'),
            ];
        }

        ApiResponse::success($data);
    }

    private function totalBalance(PDO $pdo, int $userId, ?int $walletId): string
    {
        $sql = 'SELECT COALESCE(SUM(current_balance), 0) FROM v_wallet_balances WHERE user_id = :uid AND archived_at IS NULL';
        $bind = ['uid' => $userId];
        if ($walletId !== null) {
            $sql .= ' AND wallet_id = :wid';
            $bind['wid'] = $walletId;
        }
        $stmt = $pdo->prepare($sql);
        $stmt->execute($bind);

        return $this->money($stmt->fetchColumn());
    }

    /** Total per kategori untuk satu jenis, diurutkan dari yang terbesar. */
    private function byCategory(PDO $pdo, string $where, array $bind, string $type): array
    {
        $rows = $this->rows(
            $pdo,
            "SELECT c.id, c.name, SUM(t.amount) AS total
               FROM transactions t
               JOIN categories c ON c.id = t.category_id
              WHERE $where AND t.type = :cat_type
              GROUP BY c.id, c.name
              ORDER BY total DESC, c.name",
            $bind + ['cat_type' => $type]
        );

        return array_map(static fn (array $r): array => [
            'category_id' => (int) $r['id'],
            'name' => $r['name'],
            'total' => self::moneyStatic($r['total']),
        ], $rows);
    }

    /**
     * Pemasukan dan pengeluaran dari waktu ke waktu.
     *
     * Setiap titik: period (label), period_start, period_end (dipotong sesuai rentang), income, expense.
     * Periode tanpa transaksi diisi 0.00 agar grafik tidak bolong.
     */
    private function overTime(
        PDO $pdo,
        string $where,
        array $bind,
        ?string $from,
        ?string $to,
        string $groupBy
    ): array {
        if ($from === null || $to === null) {
            $range = $this->rows(
                $pdo,
                "SELECT MIN(t.transaction_date) AS first_date, MAX(t.transaction_date) AS last_date
                   FROM transactions t WHERE $where",
                $bind
            )[0];
            $from ??= $range['first_date'];
            $to ??= $range['last_date'];
        }
        if ($from === null || $to === null) {
            return ['granularity' => $groupBy !== '' ? $groupBy : 'day', 'points' => []];
        }

        $start = new DateTimeImmutable($from);
        $end = new DateTimeImmutable($to);
        $days = $start->diff($end)->days + 1;
        $granularity = $groupBy !== '' ? $groupBy : ($days <= 31 ? 'day' : 'month');

        $count = match ($granularity) {
            'day' => $days,
            'week' => (int) ceil($days / 7),
            default => ((int) $end->format('Y') - (int) $start->format('Y')) * 12
                + (int) $end->format('n') - (int) $start->format('n') + 1,
        };
        if ($count > 400) {
            ApiResponse::validation(
                ['group_by' => "Rentang terlalu panjang untuk pengelompokan $granularity ($count titik, maksimal 400)"],
                'Filter tidak valid'
            );
        }

        // Siapkan semua periode (dalam sen agar penjumlahan tepat)
        $buckets = [];
        if ($granularity === 'day') {
            for ($d = $start; $d <= $end; $d = $d->modify('+1 day')) {
                $key = $d->format('Y-m-d');
                $buckets[$key] = $this->bucket($key, $d, $d);
            }
        } elseif ($granularity === 'week') {
            for ($d = $start; $d <= $end; $d = $d->modify('+7 days')) {
                $periodEnd = min($d->modify('+6 days'), $end);
                $buckets[$d->format('Y-m-d')] = $this->bucket($d->format('Y-m-d'), $d, $periodEnd);
            }
        } else {
            for ($m = $start->modify('first day of this month'); $m <= $end; $m = $m->modify('+1 month')) {
                $periodStart = max($m, $start);
                $periodEnd = min($m->modify('last day of this month'), $end);
                $buckets[$m->format('Y-m')] = $this->bucket($m->format('Y-m'), $periodStart, $periodEnd);
            }
        }

        // Ambil total per hari lalu masukkan ke periode yang sesuai
        $rows = $this->rows(
            $pdo,
            "SELECT t.transaction_date AS day, t.type, SUM(t.amount) AS total
               FROM transactions t WHERE $where GROUP BY t.transaction_date, t.type",
            $bind
        );
        foreach ($rows as $row) {
            $key = match ($granularity) {
                'day' => $row['day'],
                'week' => $start
                    ->modify('+' . (intdiv((new DateTimeImmutable($row['day']))->diff($start)->days, 7) * 7) . ' days')
                    ->format('Y-m-d'),
                default => substr($row['day'], 0, 7),
            };
            if (isset($buckets[$key])) {
                $buckets[$key][$row['type']] += self::toCents($row['total']);
            }
        }

        $points = array_map(static fn (array $b): array => [
            'period' => $b['period'],
            'period_start' => $b['period_start'],
            'period_end' => $b['period_end'],
            'income' => self::fromCents($b['income']),
            'expense' => self::fromCents($b['expense']),
        ], array_values($buckets));

        return ['granularity' => $granularity, 'points' => $points];
    }

    private function bucket(string $period, DateTimeImmutable $start, DateTimeImmutable $end): array
    {
        return [
            'period' => $period,
            'period_start' => $start->format('Y-m-d'),
            'period_end' => $end->format('Y-m-d'),
            'income' => 0,
            'expense' => 0,
        ];
    }

    private static function toCents(mixed $value): int
    {
        [$int, $dec] = explode('.', self::moneyStatic($value), 2);

        return ((int) $int) * 100 + (int) $dec;
    }

    private static function fromCents(int $cents): string
    {
        return intdiv($cents, 100) . '.' . str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }

    private function rows(PDO $pdo, string $sql, array $bind): array
    {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($bind);

        return $stmt->fetchAll();
    }

    /** Memastikan nominal berbentuk string dengan 2 desimal. */
    private function money(mixed $value): string
    {
        return self::moneyStatic($value);
    }

    private static function moneyStatic(mixed $value): string
    {
        $text = (string) ($value ?? '0');
        if (!str_contains($text, '.')) {
            return $text . '.00';
        }
        [$int, $dec] = explode('.', $text, 2);

        return $int . '.' . str_pad(substr($dec, 0, 2), 2, '0');
    }

    /** @param array<string, string> $errors */
    private function parseDate(mixed $value, string $field, array &$errors): ?string
    {
        if ($value === '' || $value === null) {
            return null;
        }
        $date = is_string($value) ? DateTimeImmutable::createFromFormat('!Y-m-d', $value) : false;
        if ($date === false || $date->format('Y-m-d') !== $value) {
            $errors[$field] = "$field harus berformat YYYY-MM-DD yang valid";

            return null;
        }

        return $value;
    }
}