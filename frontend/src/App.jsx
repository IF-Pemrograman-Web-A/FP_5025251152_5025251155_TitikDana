import { useEffect, useState } from "react";
import Login from "./login.jsx";
import WalletsPage from "./kantong.jsx";
import Laporan from "./laporan.jsx";
import ProfilePage from "./profile.jsx";
import { apiRequest } from "./api.js";

const initialTransactions = [
  {
    id: 1,
    title: "Makan siang",
    detail: "Makanan & Minuman · Tunai",
    amount: 32000,
    type: "expense",
    category: "Makanan & Minuman",
    date: "Hari ini, 12.30",
    dateISO: "2026-12-13",
  },
  {
    id: 2,
    title: "Uang jajan",
    detail: "Uang Jajan · Bank",
    amount: 1500000,
    type: "income",
    date: "Hari ini, 09.15",
    dateISO: "2026-12-13",
  },
  {
    id: 3,
    title: "Isi saldo e-wallet",
    detail: "Bank → E-Wallet",
    amount: 200000,
    type: "transfer",
    date: "Kemarin, 17.40",
    dateISO: "2026-12-12",
  },
  {
    id: 4,
    title: "Buku kuliah",
    detail: "Pendidikan · Bank",
    amount: 125000,
    type: "expense",
    category: "Pendidikan",
    date: "Kemarin, 14.05",
    dateISO: "2026-12-12",
  },
  {
    id: 5,
    title: "Uang jajan",
    detail: "Uang Jajan · Tunai",
    amount: 300000,
    type: "income",
    date: "7 Desember, 10.00",
    dateISO: "2026-12-07",
  },
];

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatTransactionForHome(item) {
  const category =
    item.category_name ||
    (item.type === "transfer" ? "Pindah dana" : "Lainnya");

  const dateISO = item.transaction_date;
  const date = new Date(`${dateISO}T00:00:00`);
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
  }).format(date);

  return {
    id: item.id,
    title:
      item.note?.trim() ||
      (item.type === "transfer" ? "Transfer antar kantong" : category),
    detail:
      item.type === "transfer"
        ? `${item.wallet_name} → ${item.to_wallet_name || "Kantong tujuan"}`
        : `${category} · ${item.wallet_name}`,
    amount: Number(item.amount || 0),
    type: item.type,
    date: dateLabel,
    dateISO,
  };
}

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const walletTypeLabels = {
  cash: "Uang tunai",
  bank: "Rekening bank",
  e_wallet: "Dompet digital",
  other: "Tabungan",
};

function formatWalletFromApi(wallet) {
  return {
    ...wallet,
    apiType: wallet.type,
    type: walletTypeLabels[wallet.type] ?? wallet.type,
    balance: formatRupiah(
      Number(wallet.current_balance ?? wallet.initial_balance ?? 0)
    ),
  };
}

const menuItems = ["Beranda", "Kantong", "Laporan", "Profil"];

function App() {
  const [activeMenu, setActiveMenu] = useState("Beranda");
  const [showLoginPreview, setShowLoginPreview] = useState(true);
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [transactionType, setTransactionType] = useState("expense");
  const [transactionError, setTransactionError] = useState("");

useEffect(() => {
  if (showLoginPreview) return;

  let masihAktif = true;
  let bulanTerakhir = currentMonthKey();

  async function ambilRingkasan() {
    try {
      const data = await apiRequest("/api/summary");
      if (masihAktif) setSummary(data);
    } catch (error) {
      console.error("Gagal mengambil ringkasan:", error.message);
    }
  }

  async function ambilKantong() {
    try {
      const data = await apiRequest("/api/wallets");
      if (masihAktif) {
        setWallets(
          Array.isArray(data) ? data.map(formatWalletFromApi) : []
        );
      }
    } catch (error) {
      console.error("Gagal mengambil kantong:", error.message);
    }
  }

  function cekPergantianBulan() {
    const bulanSekarang = currentMonthKey();

    if (bulanSekarang !== bulanTerakhir) {
      bulanTerakhir = bulanSekarang;
      ambilRingkasan();
    }
  }

  ambilRingkasan();
  ambilKantong();

  const timer = window.setInterval(cekPergantianBulan, 60_000);
  window.addEventListener("focus", cekPergantianBulan);

  return () => {
    masihAktif = false;
    window.clearInterval(timer);
    window.removeEventListener("focus", cekPergantianBulan);
  };
}, [showLoginPreview]);

useEffect(() => {
  if (showLoginPreview || !showTransactionModal) return;

  let masihAktif = true;

  async function ambilKategori() {
    try {
      const data = await apiRequest(
        `/api/categories?type=${transactionType}`
      );

      if (masihAktif) {
        setCategories(Array.isArray(data) ? data : []);
        setTransactionError("");
      }
    } catch (error) {
      if (masihAktif) setTransactionError(error.message);
    }
  }

  ambilKategori();

  return () => {
    masihAktif = false;
  };
}, [showLoginPreview, showTransactionModal, transactionType]);

useEffect(() => {
  if (showLoginPreview) return;

  let masihAktif = true;

  async function ambilTransaksiTerbaru() {
    try {
      const result = await apiRequest(
        "/api/transactions?limit=5&page=1"
      );

      if (masihAktif) {
        const items = Array.isArray(result.items) ? result.items : [];
        setTransactions(items.map(formatTransactionForHome));
      }
    } catch (error) {
      console.error("Gagal mengambil transaksi terbaru:", error.message);
    }
  }

  ambilTransaksiTerbaru();

  return () => {
    masihAktif = false;
  };
}, [showLoginPreview]);

  function handleAddTransaction(event) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const type = formData.get("type");
    const title = formData.get("title").trim();
    const category = formData.get("category").trim();
    const amount = Number(formData.get("amount"));
    const dateISO = formData.get("dateISO");

    const date = new Date(`${dateISO}T00:00:00`);
    const dateLabel = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
    }).format(date);

    const newTransaction = {
      id: Date.now(),
      title,
      detail: category,
      amount,
      type,
      category,
      date: dateLabel,
      dateISO,
    };

    setTransactions((currentTransactions) => [
      newTransaction,
      ...currentTransactions,
    ]);

    setShowTransactionModal(false);
  }

  async function handleGoogleLogin(credential) {
  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL}/api/auth/google`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ credential }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Login Google gagal.");
  }

    const userData =
    result.data?.user ??
    result.data?.profile ??
    result.user ??
    result.data ??
    {};

  setProfile({
    name:
      userData.name ??
      userData.display_name ??
      userData.displayName ??
      userData.full_name,
    email: userData.email ?? userData.google_email,
    picture:
      userData.picture ??
      userData.avatar_url ??
      userData.photo,
  });
    setShowLoginPreview(false);
}

async function handleLogout() {
  try {
    const response = await fetch(
      `${import.meta.env.VITE_API_BASE_URL}/api/logout`,
      {
        method: "POST",
        credentials: "include",
      },
    );

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.success === false) {
      throw new Error(result?.message || "Logout gagal.");
    }

    setProfile(null);
    setActiveMenu("Beranda");
    setShowLoginPreview(true);
  } catch (error) {
    alert(error.message || "Tidak dapat logout.");
  }
}

async function handleAddWallet(newWallet) {
  const savedWallet = await apiRequest("/api/wallets", {
    method: "POST",
    body: JSON.stringify({
      name: newWallet.name,
      type: newWallet.type,
      initial_balance: newWallet.initial_balance,
    }),
  });

  setWallets((currentWallets) => [
    ...currentWallets,
    formatWalletFromApi(savedWallet),
  ]);
}

  if (showLoginPreview) {
    return <Login onGoogleLogin={handleGoogleLogin} />;
  }

  return (
    <main className="min-h-screen bg-page text-brand">
      <header className="sticky top-0 z-20 border-b border-[#DCD7C9] bg-page/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-4">
          <span className="shrink-0 text-2xl font-bold">TitikDana</span>

          <nav className="flex gap-6 overflow-x-auto">
            {menuItems.map((item) => (
              <button
                key={item}
                onClick={() => setActiveMenu(item)}
                className={`whitespace-nowrap border-b-2 px-1 py-2 text-sm font-medium transition-colors ${
                  activeMenu === item
                    ? "border-[#F6B93B] text-[#2C3639]"
                    : "border-transparent text-[#3F4E4F] hover:text-[#F6B93B]"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>
        </div>
      </header>

{activeMenu === "Kantong" ? (
  <WalletsPage wallets={wallets} onAddWallet={handleAddWallet} />
) : activeMenu === "Laporan" ? (
  <Laporan />
) : activeMenu === "Profil" ? (
  <ProfilePage user={profile} onLogout={handleLogout} />
) : (
  <>
  <button
    type="button"
    onClick={() => setShowTransactionModal(true)}
    aria-label="Tambah pemasukan atau pengeluaran"
    className="fixed bottom-10 right-10 z-40 flex h-20 w-20 items-center justify-center rounded-full bg-[#F6B93B] text-5xl font-medium leading-none text-brand shadow-lg transition hover:bg-[#E7A932]"
  >
    +
  </button>

  <div className="mx-auto max-w-5xl px-5 py-8">
    {/* summary card beranda*/}
    <section className="mt-6 rounded-3xl bg-brand p-6 text-white shadow-sm sm:p-8">
      <p className="text-sm text-white/75">Total saldo saat ini</p>

      <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
        {formatRupiah(Number(summary?.total_balance ?? 0))}
      </h2>

      <div className="my-6 border-t border-white/20" />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-white/75">Pemasukan bulan ini</p>
          <p className="mt-2 font-semibold text-hijau">{formatRupiah(Number(summary?.total_income ?? 0))}</p>
        </div>

        <div className="text-right">
          <p className="text-sm text-white/75">Pengeluaran bulan ini</p>
          <p className="mt-2 font-semibold text-merah">−{formatRupiah(Number(summary?.total_expense ?? 0))}</p>
        </div>
      </div>
    </section>

    {/* Kantong di beranda */}
    <section className="mt-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">Kantong Saya</h2>

        <button
          onClick={() => setActiveMenu("Kantong")}
          className="rounded-xl bg-[#F6B93B] px-4 py-2 text-sm font-semibold text-brand transition-colors hover:bg-[#E7A932]"
        >
          Lihat Kantong
        </button>
      </div>

      <div
        className="flex snap-x gap-4 overflow-x-auto pb-4"
        aria-label="Daftar kantong; geser ke samping untuk melihat lainnya"
      >
        {wallets.map((wallet) => (
          <article
            key={wallet.id}
            className="min-h-48 w-64 shrink-0 snap-start rounded-b-[2.5rem] border border-sand bg-white p-6"
          >
            <p className="text-sm text-brand-soft">{wallet.type}</p>
            <h3 className="mt-1 text-lg font-semibold">{wallet.name}</h3>
            <p className="mt-6 text-2xl font-bold">{wallet.balance}</p>
          </article>
        ))}
      </div>
    </section>

    <section className="mt-8 rounded-b-[2.5rem] border border-sand bg-white p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">Transaksi Terbaru</h2>

        <button
          type="button"
          onClick={() => setActiveMenu("Laporan")}
          className="text-sm font-semibold text-[#A27B5C] hover:underline"
        >
          Lihat semua
        </button>
      </div>

      <div className="divide-y divide-sand">
        {transactions.length === 0 ? (
          <p className="py-8 text-center text-sm text-brand-soft">
            Belum ada transaksi terbaru.
          </p>
        ) : (
          transactions.map((transaction) => {
          const isIncome = transaction.type === "income";
          const isTransfer = transaction.type === "transfer";
          const markerColor = isIncome
            ? "bg-hijau"
            : isTransfer
              ? "bg-[#F6B93B]"
              : "bg-merah";

          return (
            <article
              key={transaction.id}
              className="flex items-center justify-between gap-4 py-4"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span
                  aria-hidden="true"
                  className={`h-20 w-1.5 shrink-0 ${markerColor}`}
                />

                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-brand">
                    {transaction.title}
                  </h3>
                  <p className="truncate text-sm text-brand-soft">
                    {transaction.detail}
                  </p>
                  <p className="mt-1 text-xs text-brand-soft">
                    {transaction.date}
                  </p>
                </div>
              </div>

              <p className="shrink-0 text-sm font-bold text-brand">
                {isIncome ? "+" : isTransfer ? "" : "−"}
                {formatRupiah(transaction.amount)}
              </p>
            </article>
          );
          })
        )}
      </div>
    </section>
  </div>
</>
)}

{showTransactionModal && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
      className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl"
    >
      <div className="mb-5 flex items-center justify-between">
        <h2
          id="transaction-modal-title"
          className="text-xl font-bold text-brand"
        >
          Tambah Transaksi
        </h2>

        <button
          type="button"
          onClick={() => setShowTransactionModal(false)}
          aria-label="Tutup formulir"
          className="text-2xl text-brand-soft hover:text-brand"
        >
          ×
        </button>
      </div>

      <form onSubmit={handleAddTransaction} className="space-y-4">
        <label className="block text-sm font-medium text-brand">
          Jenis transaksi
          <select
              name="type"
              value={transactionType}
              onChange={(event) => setTransactionType(event.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2"
            >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-brand">
          Nama transaksi
          <input
            name="title"
            type="text"
            required
            placeholder="Contoh: Makan siang"
            className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
          />
        </label>

        <label className="block text-sm font-medium text-brand">
          Kategori
          <select
            name="category_id"
            required
            className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2"
          >
            <option value="">Pilih kategori</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-brand">
          Jumlah (Rp)
          <input
            name="amount"
            type="number"
            min="1"
            required
            placeholder="Contoh: 32000"
            className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
          />
        </label>

        <label className="block text-sm font-medium text-brand">
          Tanggal
          <input
            name="dateISO"
            type="date"
            required
            defaultValue={new Date(
              Date.now() - new Date().getTimezoneOffset() * 60000,
            )
              .toISOString()
              .slice(0, 10)}
            className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
          />
        </label>

        <button
          type="submit"
          className="w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white transition hover:bg-brand-soft"
        >
          Simpan transaksi
        </button>
      </form>
    </section>
  </div>

)}

</main>
);
}

export default App;