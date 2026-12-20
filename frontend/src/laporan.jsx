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
        walletId: item.wallet_id,
        walletName: item.wallet_name,
        toWalletId: item.to_wallet_id,
        toWalletName: item.to_wallet_name,
        toWalletName: item.to_wallet_name,
        note: item.note || "",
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
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({
        amount: "",
        transaction_date: "",
        note: "",
    });
    const [actionError, setActionError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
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
    // filter kantong dan rentang tanggal
    const [selectedWallet, setSelectedWallet] = useState("all");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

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

    // daftar kantong untuk dropdown (diambil dari transaksi yang ada)
    const walletOptions = useMemo(() => {
        const wallets = new Map();

        transactions.forEach((transaction) => {
        if (transaction.walletId) {
            wallets.set(String(transaction.walletId), transaction.walletName);
        }
        if (transaction.toWalletId) {
            wallets.set(String(transaction.toWalletId), transaction.toWalletName);
        }
        });

        return [...wallets.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "id"));
    }, [transactions]);

    // rentang tanggal aktif kalau salah satu atau kedua tanggal diisi dan urutannya benar
    const rangeInvalid = dateFrom !== "" && dateTo !== "" && dateFrom > dateTo;
    const useCustomRange = (dateFrom !== "" || dateTo !== "") && !rangeInvalid;

    // cek periode (rentang tanggal atau bulan dan tahun) dan kantong
    function matchesPeriodAndWallet(transaction) {
        if (!transaction.dateISO) return false;

        if (useCustomRange) {
        if (dateFrom && transaction.dateISO < dateFrom) return false;
        if (dateTo && transaction.dateISO > dateTo) return false;
        } else {
        const date = new Date(`${transaction.dateISO}T00:00:00`);
        if (
            date.getMonth() !== selectedMonth ||
            date.getFullYear() !== selectedYear
        ) {
            return false;
        }
        }

        if (selectedWallet !== "all") {
        const matchesWallet =
            String(transaction.walletId) === selectedWallet ||
            String(transaction.toWalletId) === selectedWallet;
        if (!matchesWallet) return false;
        }

        return true;
    }

    // Filter transaksi sesuai periode, kantong, jenis, dan kategori
    const filteredTransactions = transactions
        .filter((transaction) => {
        const matchesType =
            selectedType === "all" || transaction.type === selectedType;
        const matchesCategory =
            selectedCategory === "Semua kategori" ||
            transaction.category === selectedCategory;

        return (
            matchesPeriodAndWallet(transaction) && matchesType && matchesCategory
        );
        })
        .sort((a, b) => b.dateISO.localeCompare(a.dateISO));

    // Pengeluaran pada periode dan kantong terpilih
    const monthlyExpenses = expenseTransactions.filter(matchesPeriodAndWallet);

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

    // Pemasukan pada periode dan kantong terpilih
    const monthlyIncomes = transactions.filter(
        (transaction) =>
        transaction.type === "income" && matchesPeriodAndWallet(transaction),
    );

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

    // Label periode untuk judul total pengeluaran
    function formatDateLabel(iso) {
        return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        }).format(new Date(`${iso}T00:00:00`));
    }

    const walletLabel =
        selectedWallet === "all"
        ? ""
        : ` · ${
            walletOptions.find((wallet) => wallet.id === selectedWallet)?.name ?? ""
            }`;

    const periodLabel = useCustomRange
        ? dateFrom && dateTo
        ? `${formatDateLabel(dateFrom)} – ${formatDateLabel(dateTo)}`
        : dateFrom
            ? `sejak ${formatDateLabel(dateFrom)}`
            : `sampai ${formatDateLabel(dateTo)}`
        : `bulan ${monthLabel}`;

    const filterActive =
        selectedWallet !== "all" ||
        dateFrom !== "" ||
        dateTo !== "" ||
        selectedType !== "all" ||
        selectedCategory !== "Semua kategori";

    // kembalikan semua filter ke awal
    function resetFilters() {
        setSelectedMonth(new Date().getMonth());
        setSelectedYear(new Date().getFullYear());
        setSelectedType("all");
        setSelectedCategory("Semua kategori");
        setSelectedWallet("all");
        setDateFrom("");
        setDateTo("");
    }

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

    // edit transaksi
    async function saveTransactionEdit(event) {
        event.preventDefault();

        const amount = Number(editForm.amount);
        if (!Number.isFinite(amount) || amount <= 0 || !editForm.transaction_date) {
            setActionError("Isi jumlah dan tanggal transaksi dengan benar.");
            return;
        }

        setActionLoading(true);
        setActionError("");

        try {
            const updated = await apiRequest(
                `/api/transactions/${selectedTransaction.id}`,
                {
                    method: "PUT",
                    body: JSON.stringify({
                        amount,
                        transaction_date: editForm.transaction_date,
                        note: editForm.note.trim(),
                    }),
                },
            );

            const transaction = formatTransactionFromApi(updated);
            setTransactions((current) =>
                current.map((item) =>
                    item.id === transaction.id ? transaction : item,
                ),
            );
            setSelectedTransaction(transaction);
            setIsEditing(false);
        } catch (error) {
            setActionError(error.message || "Gagal mengubah transaksi.");
        } finally {
            setActionLoading(false);
        }
    }

    // hapus transaksi
    async function deleteSelectedTransaction() {
        if (!window.confirm("Hapus transaksi ini?")) return;

        setActionLoading(true);
        setActionError("");

        try {
            await apiRequest(`/api/transactions/${selectedTransaction.id}`, {
                method: "DELETE",
            });

            setTransactions((current) =>
                current.filter((item) => item.id !== selectedTransaction.id),
            );
            setSelectedTransaction(null);
        } catch (error) {
            setActionError(error.message || "Gagal menghapus transaksi.");
        } finally {
            setActionLoading(false);
        }
    }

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
                    Total pengeluaran {periodLabel}{walletLabel}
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
                        Belum ada pengeluaran pada periode ini.
                    </p>
                    )}
                </div>
                </article>

                {/* Slide pemasukan */}
                <article className="w-full shrink-0 snap-center">
                <p className="text-sm text-white/75">
                    Total pemasukan {periodLabel}{walletLabel}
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
                        Belum ada pemasukan pada periode ini.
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

            {/* filter periode dan kantong */}
            <div className="mt-5 flex flex-wrap items-end gap-3">
            <select
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(Number(event.target.value))}
                disabled={useCustomRange}
                className="rounded-xl border border-sand bg-white px-3 py-2 text-sm disabled:opacity-50"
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
                disabled={useCustomRange}
                className="rounded-xl border border-sand bg-white px-3 py-2 text-sm disabled:opacity-50"
                aria-label="Pilih tahun"
            >
                {yearOptions.map((year) => (
                <option key={year} value={year}>
                    {year}
                </option>
                ))}
            </select>

            <select
                value={selectedWallet}
                onChange={(event) => setSelectedWallet(event.target.value)}
                className="rounded-xl border border-sand bg-white px-3 py-2 text-sm"
                aria-label="Filter kantong"
            >
                <option value="all">Semua kantong</option>
                {walletOptions.map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                </option>
                ))}
            </select>
            </div>

            {/* filter rentang tanggal */}
            <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
                <label
                htmlFor="filter-dari-tanggal"
                className="block text-xs text-brand-soft"
                >
                Dari tanggal
                </label>
                <input
                id="filter-dari-tanggal"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => setDateFrom(event.target.value)}
                className="mt-1 rounded-xl border border-sand bg-white px-3 py-2 text-sm"
                />
            </div>

            <div>
                <label
                htmlFor="filter-sampai-tanggal"
                className="block text-xs text-brand-soft"
                >
                Sampai tanggal
                </label>
                <input
                id="filter-sampai-tanggal"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => setDateTo(event.target.value)}
                className="mt-1 rounded-xl border border-sand bg-white px-3 py-2 text-sm"
                />
            </div>

            {filterActive && (
                <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl border border-sand px-4 py-2 text-sm font-semibold text-brand hover:bg-page"
                >
                Atur ulang filter
                </button>
            )}
            </div>

            {useCustomRange && (
            <p className="mt-2 text-xs text-brand-soft">
                Rentang tanggal sedang dipakai, jadi pilihan bulan dan tahun dinonaktifkan.
            </p>
            )}

            {rangeInvalid && (
            <p role="alert" className="mt-2 text-sm text-merah">
                Tanggal awal tidak boleh setelah tanggal akhir. Rentang tanggal diabaikan.
            </p>
            )}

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

                {isEditing ? (
                    <form onSubmit={saveTransactionEdit} className="mt-5 space-y-3">
                        <label className="block text-sm font-medium text-brand">
                            Catatan
                            <input
                                type="text"
                                value={editForm.note}
                                onChange={(event) =>
                                    setEditForm({ ...editForm, note: event.target.value })
                                }
                                className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
                            />
                        </label>

                        <label className="block text-sm font-medium text-brand">
                            Jumlah (Rp)
                            <input
                                type="number"
                                min="1"
                                value={editForm.amount}
                                onChange={(event) =>
                                    setEditForm({ ...editForm, amount: event.target.value })
                                }
                                className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
                                required
                            />
                        </label>

                        <label className="block text-sm font-medium text-brand">
                            Tanggal
                            <input
                                type="date"
                                value={editForm.transaction_date}
                                onChange={(event) =>
                                    setEditForm({
                                        ...editForm,
                                        transaction_date: event.target.value,
                                    })
                                }
                                className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
                                required
                            />
                        </label>

                        {actionError && (
                            <p role="alert" className="text-sm text-merah">{actionError}</p>
                        )}

                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={actionLoading}
                                className="rounded-xl bg-brand px-4 py-2 font-semibold text-white disabled:opacity-50"
                            >
                                {actionLoading ? "Menyimpan..." : "Simpan perubahan"}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditing(false);
                                    setActionError("");
                                }}
                                className="rounded-xl border border-sand px-4 py-2"
                            >
                                Batal
                            </button>
                        </div>
                    </form>
                ) : (
                    <>
                        <p className="mt-5 text-sm text-brand-soft">
                            {selectedTransaction.date}
                        </p>
                        <p className="mt-1 text-2xl font-bold text-brand">
                            {formatRupiah(selectedTransaction.amount)}
                        </p>

                        {actionError && (
                            <p role="alert" className="mt-3 text-sm text-merah">{actionError}</p>
                        )}

                        <div className="mt-4 flex gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setEditForm({
                                        amount: String(selectedTransaction.amount),
                                        transaction_date: selectedTransaction.dateISO,
                                        note: selectedTransaction.note || "",
                                    });
                                    setActionError("");
                                    setIsEditing(true);
                                }}
                                className="rounded-xl bg-brand px-4 py-2 font-semibold text-white"
                            >
                                Ubah
                            </button>
                            <button
                                type="button"
                                onClick={deleteSelectedTransaction}
                                disabled={actionLoading}
                                className="rounded-xl bg-red-100 px-4 py-2 font-semibold text-red-700 disabled:opacity-50"
                            >
                                {actionLoading ? "Memproses..." : "Hapus"}
                            </button>
                        </div>
                    </>
                )}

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