import { useEffect, useMemo, useState } from "react";
import { ArcElement, Chart as ChartJS, Legend, Tooltip, } from "chart.js";
import { Pie } from "react-chartjs-2";
import { apiRequest } from "./api.js";

ChartJS.register(ArcElement, Tooltip, Legend);

    const periodOptions = [
    { value: "day", label: "Hari" },
    { value: "week", label: "Minggu" },
    { value: "month", label: "Bulan" },
    { value: "year", label: "Tahun" },
    ];

    const typeOptions = [
    { value: "all", label: "Semua jenis" },
    { value: "expense", label: "Pengeluaran" },
    { value: "income", label: "Pemasukan" },
    { value: "transfer", label: "Transfer antar kantong" },
    ];

    const chartColors = [
    "#A27B5C",
    "#26A673",
    "#D64545",
    "#F6B93B",
    "#78909C",
    "#8E6BBF",
    "#4E91A8",
    ];

    function formatRupiah(amount) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(amount);
    }

function formatTransactionFromApi(item) {
    const dateISO = item.transaction_date;
    const category =
        item.category_name ||
        (item.type === "transfer" ? "Pindah dana" : "Lainnya");

    const date = new Date(`${dateISO}T00:00:00`);
    const dateLabel = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(date);

    return {
        id: item.id,
        type: item.type,
        title:
        item.note?.trim() ||
        (item.type === "transfer" ? "Transfer antar kantong" : category),
        detail:
        item.type === "transfer"
            ? `${item.wallet_name} → ${item.to_wallet_name || "Kantong tujuan"}`
            : `${category} · ${item.wallet_name}`,
        amount: Number(item.amount || 0),
        category,
        dateISO,
        date: dateLabel,
    };
}

    function getTransactionCategory(transaction) {
    if (transaction.category) return transaction.category;
    if (transaction.type === "income") return "Pemasukan";
    if (transaction.type === "transfer") return "Pindah dana";
    return "Lainnya";
    }

    function getDateRange(period) {
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const start = new Date();

    if (period === "day") {
        start.setHours(0, 0, 0, 0);
    } else if (period === "week") {
        const day = start.getDay();
        start.setDate(start.getDate() - (day === 0 ? 6 : day - 1));
        start.setHours(0, 0, 0, 0);
    } else if (period === "month") {
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
    } else {
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
    }

    return { start, end };
    }

export default function Laporan() {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    useEffect(() => {
        let masihAktif = true;

        async function ambilTransaksi() {
        try {
            let page = 1;
            let total = Infinity;
            let semuaTransaksi = [];

            while (semuaTransaksi.length < total) {
            const result = await apiRequest(
                `/api/transactions?limit=200&page=${page}`
            );
            const items = Array.isArray(result.items) ? result.items : [];

            semuaTransaksi = [...semuaTransaksi, ...items];
            total = Number(result.total ?? semuaTransaksi.length);

            if (items.length === 0) break;
            page += 1;
            }

            if (masihAktif) {
            setTransactions(semuaTransaksi.map(formatTransactionFromApi));
            }
        } catch (error) {
            if (masihAktif) setLoadError(error.message);
        } finally {
            if (masihAktif) setLoading(false);
        }
        }

        ambilTransaksi();

        return () => {
        masihAktif = false;
        };
}, []);

    const [period, setPeriod] = useState("week");
    const [selectedType, setSelectedType] = useState("all");
    const [selectedCategory, setSelectedCategory] =
        useState("Semua kategori");

    const expenseTransactions = useMemo(
        () => transactions.filter((transaction) => transaction.type === "expense"),
        [transactions],
    );

    const categories = [
        "Semua kategori",
        ...new Set(
        transactions
            .map((transaction) => transaction.category)
            .filter(Boolean),
        ),
    ];

    const filteredTransactions = useMemo(() => {
        const { start, end } = getDateRange(period);

        return transactions
        .filter((transaction) => {
            if (!transaction.dateISO) return false;

            const date = new Date(`${transaction.dateISO}T00:00:00`);
            const matchesPeriod = date >= start && date <= end;
            const matchesType =
            selectedType === "all" || transaction.type === selectedType;
            const matchesCategory =
            selectedCategory === "Semua kategori" ||
            transaction.category === selectedCategory;

            return matchesPeriod && matchesType && matchesCategory;
        })
        .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    }, [transactions, period, selectedType, selectedCategory]);

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const monthlyExpenses = expenseTransactions.filter((transaction) => {
        if (!transaction.dateISO) return false;

        const date = new Date(`${transaction.dateISO}T00:00:00`);

        return (
        date.getMonth() === currentMonth &&
        date.getFullYear() === currentYear
        );
    });

    const monthlyTotalsByCategory = monthlyExpenses.reduce(
        (totals, transaction) => {
        const category = getTransactionCategory(transaction);

        totals[category] =
            (totals[category] || 0) + Number(transaction.amount || 0);

        return totals;
        },
        {},
    );

    const monthlyCategories = Object.keys(monthlyTotalsByCategory);

    const monthlyTotal = monthlyExpenses.reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0,
    );

    const pieData = {
        labels: monthlyCategories,
        datasets: [
        {
            data: monthlyCategories.map(
            (category) => monthlyTotalsByCategory[category],
            ),
            backgroundColor: monthlyCategories.map(
            (_, index) => chartColors[index % chartColors.length],
            ),
            borderColor: "#2C3639",
            borderWidth: 3,
        },
        ],
    };

    const pieOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
        legend: {
            position: "bottom",
            labels: {
            color: "#F7F6F2",
            padding: 18,
            usePointStyle: true,
            },
        },
        tooltip: {
            callbacks: {
            label: (context) =>
                `${context.label}: ${formatRupiah(context.raw)}`,
            },
        },
        },
    };

    const monthLabel = new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
    }).format(now);

    return (
        <div className="mx-auto max-w-5xl px-5 py-8">
        <h1 className="text-2xl font-bold text-brand">
            Laporan Pengeluaran
        </h1>

        <section className="mt-6 rounded-3xl bg-brand p-6 text-white shadow-sm sm:p-8">
            <p className="text-sm text-white/75">
            Total pengeluaran bulan {monthLabel}
            </p>

            <h2 className="mt-2 text-3xl font-bold">
            {formatRupiah(monthlyTotal)}
            </h2>

            <div className="mt-6 rounded-2xl bg-white/10 p-4">
            {monthlyCategories.length > 0 ? (
                <div className="relative mx-auto h-72 max-w-xl">
                <Pie data={pieData} options={pieOptions} />
                </div>
            ) : (
                <p className="py-12 text-center text-sm text-white/75">
                Belum ada pengeluaran bulan ini.
                </p>
            )}
            </div>
        </section>

        <section className="mt-8 rounded-3xl border border-sand bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-brand">
                Histori Transaksi
            </h2>

            <div className="flex flex-wrap gap-2">
                <select
                value={selectedType}
                onChange={(event) => setSelectedType(event.target.value)}
                className="rounded-xl border border-sand bg-white px-3 py-2 text-sm"
                aria-label="Filter jenis transaksi"
                >
                {typeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                    {option.label}
                    </option>
                ))}
                </select>

                <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                className="rounded-xl border border-sand bg-white px-3 py-2 text-sm"
                aria-label="Filter kategori"
                >
                {categories.map((category) => (
                    <option key={category} value={category}>
                    {category}
                    </option>
                ))}
                </select>
            </div>
            </div>

            <div className="mt-5 flex gap-2 overflow-x-auto">
            {periodOptions.map((option) => (
                <button
                key={option.value}
                onClick={() => setPeriod(option.value)}
                className={`rounded-xl px-4 py-2 text-sm font-medium ${
                    period === option.value
                    ? "bg-brand text-white"
                    : "bg-page text-brand hover:bg-sand"
                }`}
                >
                {option.label}
                </button>
            ))}
            </div>

            <div className="mt-4 divide-y divide-sand">
            {loading ? (
            <p className="py-8 text-center text-sm text-brand-soft">
                Memuat transaksi...
            </p>
            ) : loadError ? (
            <p className="py-8 text-center text-sm text-merah">
                Gagal mengambil transaksi: {loadError}
            </p>
            ) : filteredTransactions.length > 0 ? (
                filteredTransactions.map((transaction) => {
                const isIncome = transaction.type === "income";
                const isTransfer = transaction.type === "transfer";

                const markerColor = isIncome
                    ? "bg-hijau"
                    : isTransfer
                    ? "bg-[#F6B93B]"
                    : "bg-merah";

                const amountPrefix = isIncome
                    ? "+"
                    : isTransfer
                    ? ""
                    : "−";

                return (
                    <article
                    key={transaction.id}
                    className="flex items-center justify-between gap-4 py-4"
                    >
                    <div className="flex min-w-0 items-center gap-4">
                        <span
                        aria-hidden="true"
                        className={`h-16 w-1.5 shrink-0 rounded-full ${markerColor}`}
                        />

                        <div className="min-w-0">
                        <h3 className="truncate font-semibold text-brand">
                            {transaction.title}
                        </h3>

                        <p className="truncate text-sm text-brand-soft">
                            {transaction.detail ||
                            getTransactionCategory(transaction)}
                        </p>

                        <p className="mt-1 text-xs text-brand-soft">
                            {transaction.date || transaction.dateISO}
                        </p>
                        </div>
                    </div>

                    <p className="shrink-0 text-sm font-bold text-brand">
                        {amountPrefix}
                        {formatRupiah(transaction.amount)}
                    </p>
                    </article>
                );
                })
            ) : (
                <p className="py-8 text-center text-sm text-brand-soft">
                Belum ada transaksi untuk filter ini.
                </p>
            )}
            </div>
        </section>
        </div>
    );
    }