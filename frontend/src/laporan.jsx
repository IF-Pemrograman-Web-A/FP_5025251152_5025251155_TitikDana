import { useEffect, useMemo, useState } from "react";
import { ArcElement, Chart as ChartJS, Legend, Tooltip, } from "chart.js";
import { Pie } from "react-chartjs-2";
import { apiRequest, apiRequestBlob } from "./api.js";

// chart.js buat pie chart
ChartJS.register(ArcElement, Tooltip, Legend);

    // opsi periode
    const periodOptions = [
    { value: "day", label: "Hari" },
    { value: "week", label: "Minggu" },
    { value: "month", label: "Bulan" },
    { value: "year", label: "Tahun" },
    ];

    // opsi filter
    const typeOptions = [
    { value: "all", label: "Semua jenis" },
    { value: "expense", label: "Pengeluaran" },
    { value: "income", label: "Pemasukan" },
    { value: "transfer", label: "Transfer antar kantong" },
    ];

    // warna pie chart
    const chartColors = [
    "#A27B5C",
    "#26A673",
    "#D64545",
    "#F6B93B",
    "#78909C",
    "#8E6BBF",
    "#4E91A8",
    ];

    // format angka ke rupiah
    function formatRupiah(amount) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(amount);
    }

    // format transaksi dari API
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
        hasReceipt: item.has_receipt,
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

    // ambil nama kategori
    function getTransactionCategory(transaction) {
    if (transaction.category) return transaction.category;
    if (transaction.type === "income") return "Pemasukan";
    if (transaction.type === "transfer") return "Pindah dana";
    return "Lainnya";
    }

    // hitung rentang tanggal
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

// halaman laporan
export default function Laporan() {
    const [transactions, setTransactions] = useState([]);
    const [selectedTransaction, setSelectedTransaction] = useState(null);
    const [receiptUrl, setReceiptUrl] = useState("");
    const [receiptError, setReceiptError] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    // ambil semua transaksi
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

// load foto saat klik transaksi
useEffect(() => {
    let masihAktif = true;
    let objectUrl = "";

    setReceiptUrl("");
    setReceiptError("");

    if (!selectedTransaction?.hasReceipt) return;

    apiRequestBlob(`/api/transactions/${selectedTransaction.id}/receipt`)
        .then((blob) => {
        if (!masihAktif) return;

        objectUrl = URL.createObjectURL(blob);
        setReceiptUrl(objectUrl);
        })
        .catch((error) => {
        if (masihAktif) {
            setReceiptError(error.message || "Gagal memuat foto bukti.");
        }
        });

    return () => {
        masihAktif = false;
        // hapus url sementara
        if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
}, [selectedTransaction]);

    // state filter bulan, tahun, jenis, kategori
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedType, setSelectedType] = useState("all");
    const [selectedCategory, setSelectedCategory] =
        useState("Semua kategori");

    // hanya transaksi pengeluaran
    const expenseTransactions = useMemo(
        () => transactions.filter((transaction) => transaction.type === "expense"),
        [transactions],
    );

    // daftar kategori dropdown
    const categories = [
        "Semua kategori",
        ...new Set(
        transactions
            .map((transaction) => transaction.category)
            .filter(Boolean),
        ),
    ];

    // Filter transaksi sesuai bulan, tahun, jenis, dan kategori
    const filteredTransactions = useMemo(() => {
    const start = new Date(selectedYear, selectedMonth, 1);
    const end = new Date(
        selectedYear,
        selectedMonth + 1,
        0,
        23,
        59,
        59,
        999,
    );

    return transactions
        .filter((transaction) => {
        if (!transaction.dateISO) return false;

        const date = new Date(`${transaction.dateISO}T00:00:00`);
        const matchesMonth = date >= start && date <= end;
        const matchesType =
            selectedType === "all" || transaction.type === selectedType;
        const matchesCategory =
            selectedCategory === "Semua kategori" ||
            transaction.category === selectedCategory;

        return matchesMonth && matchesType && matchesCategory;
        })
        .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    }, [transactions, selectedMonth, selectedYear, selectedType, selectedCategory]);

    const now = new Date();
    const currentMonth = selectedMonth;
    const reportYear = selectedYear;
    // Pengeluaran pada bulan dan tahun terpilih
    const monthlyExpenses = expenseTransactions.filter((transaction) => {
        if (!transaction.dateISO) return false;

        const date = new Date(`${transaction.dateISO}T00:00:00`);

        return (
        date.getMonth() === currentMonth &&
        date.getFullYear() === reportYear
        );
    });

    // Total pengeluaran per kategori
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

    // Total pengeluaran bulan terpilih
    const monthlyTotal = monthlyExpenses.reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0,
    );

    // Data pie chart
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

    const monthlyIncomes = transactions.filter((transaction) => {
        if (!transaction.dateISO) return false;

        const date = new Date(`${transaction.dateISO}T00:00:00`);

        return (
            transaction.type === "income" &&
            date.getMonth() === currentMonth &&
            date.getFullYear() === reportYear
        );
        });

        const incomeTotalsByCategory = monthlyIncomes.reduce((totals, transaction) => {
        const category = getTransactionCategory(transaction);
        totals[category] =
            (totals[category] || 0) + Number(transaction.amount || 0);
        return totals;
        }, {});

        const incomeCategories = Object.keys(incomeTotalsByCategory);

        const monthlyIncomeTotal = monthlyIncomes.reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0
        );

        const incomePieData = {
        labels: incomeCategories,
        datasets: [{
            data: incomeCategories.map((category) => incomeTotalsByCategory[category]),
            backgroundColor: incomeCategories.map(
            (_, index) => chartColors[index % chartColors.length]
            ),
            borderColor: "#2C3639",
            borderWidth: 3,
        }],
    };

    // Pengaturan pie chart (legend dan tooltip rupiah)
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

    // Label bulan untuk judul
    const monthLabel = new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
    }).format(new Date(selectedYear, selectedMonth, 1));

    // Daftar tahun untuk dropdown
    const optionCurrentYear = new Date().getFullYear();
    const yearsInTransactions = transactions
        .map((transaction) => Number(transaction.dateISO?.slice(0, 4)))
        .filter(Number.isFinite);

    const earliestYear = Math.min(optionCurrentYear, ...yearsInTransactions);
    const yearOptions = Array.from(
        { length: optionCurrentYear - earliestYear + 1 },
        (_, index) => optionCurrentYear - index,
    );

    return (
        // Tampilan halaman laporan
        <div className="mx-auto max-w-5xl px-5 py-8">
        <h1 className="text-2xl font-bold text-brand">
            Laporan Transaksi
        </h1>

        {/* total pengeluaran dan pie chart */}
        <section className="mt-6 rounded-3xl bg-brand p-6 text-white shadow-sm sm:p-8">
            <div className="flex snap-x snap-mandatory touch-pan-x overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">

                {/* Slide pengeluaran */}
                <article className="w-full shrink-0 snap-center">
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
                </article>

                {/* Slide pemasukan */}
                <article className="w-full shrink-0 snap-center">
                <p className="text-sm text-white/75">
                    Total pemasukan bulan {monthLabel}
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                    {formatRupiah(monthlyIncomeTotal)}
                </h2>

                <div className="mt-6 rounded-2xl bg-white/10 p-4">
                    {incomeCategories.length > 0 ? (
                    <div className="relative mx-auto h-72 max-w-xl">
                        <Pie data={incomePieData} options={pieOptions} />
                    </div>
                    ) : (
                    <p className="py-12 text-center text-sm text-white/75">
                        Belum ada pemasukan bulan ini.
                    </p>
                    )}
                </div>
                </article>

            </div>
            <p className="mt-3 text-center text-xs text-white/70">
                Geser ke samping untuk melihat grafik lainnya
            </p>
        </section>

        {/* histori transaksi */}
        <section className="mt-8 rounded-3xl border border-sand bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-brand">
                Histori Transaksi
            </h2>

            {/* filter jenis dan kategori */}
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

     {/* filter bulan dan tahun */}
    <div className="mt-5 flex flex-wrap gap-2">
    <select
        value={selectedMonth}
        onChange={(event) => setSelectedMonth(Number(event.target.value))}
        className="rounded-xl border border-sand bg-white px-3 py-2 text-sm"
        aria-label="Pilih bulan"
    >
        {Array.from({ length: 12 }, (_, month) => (
        <option key={month} value={month}>
            {new Intl.DateTimeFormat("id-ID", { month: "long" }).format(
            new Date(2026, month, 1),
            )}
        </option>
        ))}
    </select>

    <select
        value={selectedYear}
        onChange={(event) => setSelectedYear(Number(event.target.value))}
        className="rounded-xl border border-sand bg-white px-3 py-2 text-sm"
        aria-label="Pilih tahun"
    >
        {yearOptions.map((year) => (
        <option key={year} value={year}>
            {year}
        </option>
        ))}
    </select>
    </div>

            <div className="mt-4 divide-y divide-sand">
            {/* daftar transaksi : loading, error, data, atau kosong */}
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

                // warna penanda dan tanda nominal per jenis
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
                    onClick={() => setSelectedTransaction(transaction)}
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

        {/* modal detail transaksi */}
        {selectedTransaction && (
            <div
                className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4"
                onClick={(event) => {
                if (event.target === event.currentTarget) {
                    setSelectedTransaction(null);
                }
                }}
            >
                <section
                role="dialog"
                aria-modal="true"
                className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl"
                >
                <div className="flex items-start justify-between gap-4">
                    <div>
                    <h2 className="text-xl font-bold text-brand">
                        {selectedTransaction.title}
                    </h2>
                    <p className="mt-1 text-sm text-brand-soft">
                        {selectedTransaction.detail}
                    </p>
                    </div>

                    <button
                    type="button"
                    onClick={() => setSelectedTransaction(null)}
                    className="text-2xl text-brand-soft"
                    aria-label="Tutup detail transaksi"
                    >
                    ×
                    </button>
                </div>

                <p className="mt-5 text-sm text-brand-soft">
                    {selectedTransaction.date}
                </p>
                <p className="mt-1 text-2xl font-bold text-brand">
                    {formatRupiah(selectedTransaction.amount)}
                </p>

                <div className="mt-5">
                    <h3 className="mb-2 font-semibold text-brand">Foto bukti</h3>

                    {/* foto bukti */}
                    {!selectedTransaction.hasReceipt ? (
                    <p className="text-sm text-brand-soft">
                        Tidak ada foto bukti untuk transaksi ini.
                    </p>
                    ) : receiptUrl ? (
                    <img
                        src={receiptUrl}
                        alt={`Foto bukti ${selectedTransaction.title}`}
                        className="max-h-96 w-full rounded-xl border border-sand object-contain"
                    />
                    ) : receiptError ? (
                    <p className="text-sm text-merah">{receiptError}</p>
                    ) : (
                    <p className="text-sm text-brand-soft">Memuat foto bukti...</p>
                    )}
                </div>
                </section>
            </div>
        )}

        </div>
    );
    }