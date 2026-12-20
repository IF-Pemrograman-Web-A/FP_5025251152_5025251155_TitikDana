import { useEffect, useState } from "react";
import Login from "./login.jsx";
import WalletsPage from "./kantong.jsx";
import Laporan from "./laporan.jsx";
import KategoriPage from "./kategori.jsx";
import ProfilePage from "./profile.jsx";
import { apiRequest } from "./api.js";

// format angka menjadi rupiah (Rp.)
function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

// ngubah data transaksi dari API 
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

const menuItems = ["Beranda", "Kantong", "Kategori", "Laporan", "Profil"];

function App() {
  const [activeMenu, setActiveMenu] = useState("Beranda");
  const [showLoginPreview, setShowLoginPreview] = useState(true);
  const [checkingSession, setCheckingSession] = useState(true);
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [transactionType, setTransactionType] = useState("expense");
  const [transferSourceWalletId, setTransferSourceWalletId] = useState("");
  const [transactionError, setTransactionError] = useState("");
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

useEffect(() => {
  let masihAktif = true;

  apiRequest("/api/me")
    .then((user) => {
      if (!masihAktif) return;
      setProfile(user);
      setShowLoginPreview(false);
    })
    .catch(() => {
      if (!masihAktif) return;
      setProfile(null);
      setShowLoginPreview(true);
    })
    .finally(() => {
      if (masihAktif) setCheckingSession(false);
    });

  return () => {
    masihAktif = false;
  };
}, []);

useEffect(() => {
  const updateOnlineStatus = () => setIsOnline(navigator.onLine);

  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);

  return () => {
    window.removeEventListener("online", updateOnlineStatus);
    window.removeEventListener("offline", updateOnlineStatus);
  };
}, []);

useEffect(() => {
  if (showLoginPreview) return;

  let masihAktif = true;
  let bulanTerakhir = currentMonthKey();

  // Ambil ringkasan dan kantong habis login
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

  // ambil ulang ringkasan habis ganti bulan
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

// ambil kategori saat modal dibuka
useEffect(() => {
  if (showLoginPreview || !showTransactionModal) return;

  if (transactionType === "transfer") {
    setCategories([]);
    setTransactionError("");
    return;
  }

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

// ambil 5 transaksi terbaru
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

// nyimpen transaksi terbaru
async function handleAddTransaction(event) {
  event.preventDefault();

  const formData = new FormData(event.currentTarget);

  const payload = {
    type: transactionType,
    amount: Number(formData.get("amount")),
    transaction_date: formData.get("dateISO"),
    note: String(formData.get("note") ?? "").trim(),
  };

  if (transactionType === "income") {
    payload.category_id = Number(formData.get("category_id"));
  }

  if (transactionType === "expense") {
    payload.wallet_id = Number(formData.get("wallet_id"));
    payload.category_id = Number(formData.get("category_id"));
  }

  if (transactionType === "transfer") {
    payload.wallet_id = Number(transferSourceWalletId);
    payload.to_wallet_id = Number(formData.get("to_wallet_id"));
  }

  if (transactionType === "transfer") {
    const sourceWallet = wallets.find(
      (wallet) => Number(wallet.id) === Number(payload.wallet_id)
    );
    const sourceBalance = Number(sourceWallet?.current_balance ?? 0);

    if (payload.amount > sourceBalance) {
      setTransactionError(
        `Saldo tidak cukup. Saldo tersedia ${formatRupiah(sourceBalance)}.`
      );
      return;
    }
  }

  if (
    transactionType === "expense" ||
    transactionType === "transfer"
  ) {
    const sourceWallet = wallets.find(
      (wallet) => Number(wallet.id) === Number(payload.wallet_id)
    );
    const sourceBalance = Number(sourceWallet?.current_balance ?? 0);

    if (payload.amount > sourceBalance) {
      setTransactionError(
        `Saldo kantong tidak cukup. Saldo tersedia ${formatRupiah(sourceBalance)}.`
      );
      return;
    }
  }

  const batasNominal = 9999999999999; // batas integer untuk kolom DECIMAL(15,2)

  if (
    transactionType === "income" &&
    (!Number.isFinite(payload.amount) || payload.amount > batasNominal)
  ) {
    setTransactionError(
      `Nominal pemasukan terlalu besar. Maksimum ${formatRupiah(batasNominal)}.`
    );
    return;
  }

  const requestBody = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      requestBody.append(key, String(value));
    }
  });

  const receiptFile = formData.get("receipt");
  if (receiptFile instanceof File && receiptFile.size > 0) {
    requestBody.append("receipt", receiptFile);
  }

  try {
    await apiRequest("/api/transactions", {
      method: "POST",
      body: requestBody,
    });

    setShowTransactionModal(false);
    setTransferSourceWalletId("");
    setTransactionType("expense");
    setTransactionError("");

    // refresg data setelah transaksi tersimpan
    try {
      const [summaryData, walletData, transactionResult] = await Promise.all([
        apiRequest("/api/summary"),
        apiRequest("/api/wallets"),
        apiRequest("/api/transactions?limit=5&page=1"),
      ]);

      setSummary(summaryData);
      setWallets(
        Array.isArray(walletData) ? walletData.map(formatWalletFromApi) : [],
      );

      const items = Array.isArray(transactionResult.items)
        ? transactionResult.items
        : [];

      setTransactions(items.map(formatTransactionForHome));
    } catch (refreshError) {
      console.error("Transaksi tersimpan, tetapi tampilan gagal diperbarui:", refreshError);
    }
  } catch (error) {
    setTransactionError(error.message || "Gagal menyimpan transaksi.");
  }
}

  // login google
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

    // ambil data user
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

// logout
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

// tambah kantong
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

// edit kantong
async function handleUpdateWallet(walletId, changes) {
  const updatedWallet = await apiRequest(`/api/wallets/${walletId}`, {
    method: "PUT",
    body: JSON.stringify({
      name: changes.name,
      type: changes.type,
    }),
  });

  setWallets((currentWallets) =>
    currentWallets.map((wallet) =>
      String(wallet.id) === String(walletId)
        ? formatWalletFromApi(updatedWallet)
        : wallet,
    ),
  );
}

// hapus kantong
async function handleDeleteWallet(walletId) {
  const result = await apiRequest(`/api/wallets/${walletId}`, {
    method: "DELETE",
  });

  const refreshedWallets = await apiRequest("/api/wallets");
  setWallets(
    Array.isArray(refreshedWallets)
      ? refreshedWallets.map(formatWalletFromApi)
      : [],
  );

  return result;
}

  // start transfer dari halaman kantong
  function handleStartTransfer(walletId) {
    setTransferSourceWalletId(String(walletId));
    setTransactionType("transfer");
    setTransactionError("");
    setShowTransactionModal(true);
  }

  // jika blm login masuk ke page login
  if (checkingSession) {
    return <div className="p-6 text-center">Memuat sesi...</div>;
  }

  if (showLoginPreview) {
    return <Login onGoogleLogin={handleGoogleLogin} isOnline={isOnline} />;
  }

  return (
    <main className="min-h-screen bg-page text-brand pb-24 sm:pb-0">
      {/* header dan navigasi */}
      <header className="sticky top-0 z-20 border-b border-[#DCD7C9] bg-page/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/Logo-TitikDana.png"
              alt="Logo TitikDana"
              className="h-10 w-10 object-contain"
            />
            <span className="text-2xl font-bold text-brand">TitikDana</span>
          </div>

          <nav className="fixed inset-x-0 bottom-0 z-50 flex justify-around border-t border-[#DCD7C9] bg-page/95 px-2 pt-2 pb-2 backdrop-blur sm:static sm:w-auto sm:justify-end sm:gap-6 sm:border-0 sm:bg-transparent sm:p-0">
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

{/* banner offline */}
{!isOnline && (
  <div
    role="status"
    className="bg-[#2C3639] px-4 py-2 text-center text-sm font-medium text-white"
  >
    Kamu sedang offline. Data transaksi membutuhkan koneksi internet.
  </div>
)}

{/* pilih halaman sesuai menu yang aktif */}
{activeMenu === "Kantong" ? (
  <WalletsPage
  wallets={wallets}
  onAddWallet={handleAddWallet}
  onTransferWallet={handleStartTransfer}
  onUpdateWallet={handleUpdateWallet}
  onDeleteWallet={handleDeleteWallet}
  />
) : activeMenu === "Kategori" ? (
  <KategoriPage />
) : activeMenu === "Laporan" ? (
  <Laporan />
) : activeMenu === "Profil" ? (
  <ProfilePage user={profile} onLogout={handleLogout} />
) : (
  <>
  {/* tombol tambah transaksi */}
  <button
    type="button"
    onClick={() => {
      setTransactionType("expense");
      setTransferSourceWalletId("");
      setTransactionError("");
      setShowTransactionModal(true);
    }}
    aria-label="Tambah pemasukan atau pengeluaran"
    className="fixed bottom-24 right-5 sm:bottom-10 sm:right-10 z-40 flex h-20 w-20 items-center justify-center rounded-full bg-[#F6B93B] text-5xl font-medium leading-none text-brand shadow-lg transition hover:bg-[#E7A932]"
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

    {/* pemasukan dan pengeluaran bulan ini */}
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

      {/* daftar kantong */}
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
            <p   className={`mt-6 whitespace-nowrap font-bold leading-tight text-brand ${
              String(wallet.balance ?? "").length > 20
                ? "text-base"
                : String(wallet.balance ?? "").length > 16
                  ? "text-lg"
                  : "text-2xl"
            }`}>{wallet.balance}</p>
          </article>
        ))}
      </div>
    </section>

    {/* transaksi terbaru */}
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
        {/* jika belum ada transaksi */}
        {transactions.length === 0 ? (
          <p className="py-8 text-center text-sm text-brand-soft">
            Belum ada transaksi terbaru.
          </p>
        ) : (
          transactions.map((transaction) => {
            {/* warna penanda jenis transaksi */}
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

{/* modal tambah transaksi */}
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

      {/* form transaksi */}
      <form onSubmit={handleAddTransaction} className="space-y-4">
        {transactionType !== "transfer" && (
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
        )}

{/* kantong sumber untuk pengeluaran */}
{transactionType === "expense" && (
  <label className="block text-sm font-medium text-brand">
    <span className="mb-1.5 block">Kantong sumber</span>
    <select name="wallet_id" required defaultValue="" className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2">
      <option value="">Pilih kantong sumber</option>
      {wallets.map((wallet) => (
        <option key={wallet.id} value={wallet.id}>
          {wallet.name}
        </option>
      ))}
    </select>
  </label>
)}

{/* bagian khusus transfer */}
{transactionType === "transfer" && (
  <>
    <input
    type="hidden"
    name="dateISO"
    value={new Date(
      Date.now() - new Date().getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 10)}
    />

    <input
      type="hidden"
      name="wallet_id"
      value={transferSourceWalletId}
    />

    <p>
      Kantong asal:{" "}
      {wallets.find(
        (wallet) => String(wallet.id) === transferSourceWalletId,
      )?.name}
    </p>

    <label className="block text-sm font-medium text-brand">
      Kantong tujuan
      <select name="to_wallet_id" required defaultValue="" className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2">
        <option value="">Pilih kantong tujuan</option>
        {wallets
          .filter(
            (wallet) => String(wallet.id) !== transferSourceWalletId,
          )
          .map((wallet) => (
            <option key={wallet.id} value={wallet.id}>
              {wallet.name}
            </option>
          ))}
      </select>
    </label>
  </>
)}

      {/* nama transaksi */}
      {transactionType !== "transfer" && (
        <label className="block text-sm font-medium text-brand">
          Nama transaksi
          <input
            name="note"
            type="text"
            required
            placeholder="Contoh: Makan siang"
            className="mt-1 w-full rounded-xl border border-sand px-3 py-2"
          />
        </label>
      )}

      {/* kategori */}
      {transactionType !== "transfer" && (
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
      )}

      {/* jumlah */}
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

      {/* tanggal (default hari ini) */}
      {transactionType !== "transfer" && (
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
      )}

      {/*Foto bukti cuma jpeg, png, webp*/}
      {transactionType !== "transfer" && (
        <label className="block text-sm font-medium text-brand">
          Foto bukti (opsional)
          <input
            type="file"
            name="receipt"
            accept="image/jpeg,image/png,image/webp"
            className="mt-2 block w-full rounded-xl border border-sand bg-white px-3 py-2 text-sm"
          />
          <span className="mt-1 block text-xs text-brand-soft">
            JPG, PNG, atau WebP. Maksimal 2 MB.
          </span>
        </label>
      )}

        {/*Tombol Submit Form*/}

        {transactionError && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {transactionError}
          </p>
        )}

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