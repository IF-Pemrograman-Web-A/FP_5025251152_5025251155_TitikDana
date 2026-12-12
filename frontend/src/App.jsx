import { useState } from "react";

const wallets = [
  { id: 1, type: "Uang tunai", name: "Tunai", balance: "Rp850.000" },
  { id: 2, type: "Rekening bank", name: "Bank", balance: "Rp4.250.000" },
  { id: 3, type: "Dompet digital", name: "E-Wallet", balance: "Rp725.000" },
  { id: 4, type: "Tabungan", name: "Dana Liburan", balance: "Rp1.000.000" },
];

const transactions = [
  {
    id: 1,
    title: "Makan siang",
    detail: "Makanan & Minuman · Tunai",
    amount: 32000,
    type: "expense",
    date: "Hari ini, 12.30",
  },
  {
    id: 2,
    title: "Uang jajan",
    detail: "Uang Jajan · Bank",
    amount: 1500000,
    type: "income",
    date: "Hari ini, 09.15",
  },
  {
    id: 3,
    title: "Isi saldo e-wallet",
    detail: "Bank → E-Wallet",
    amount: 200000,
    type: "transfer",
    date: "Kemarin, 17.40",
  },
  {
    id: 4,
    title: "Buku kuliah",
    detail: "Pendidikan · Bank",
    amount: 125000,
    type: "expense",
    date: "Kemarin, 14.05",
  },
  {
    id: 5,
    title: "Uang jajan",
    detail: "Uang Jajan · Tunai",
    amount: 300000,
    type: "income",
    date: "7 Desember, 10.00",
  },
];

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

const menuItems = ["Beranda", "Kantong", "Laporan", "Profil"];

function App() {
  const [activeMenu, setActiveMenu] = useState("Beranda");

  return (
        <main className="min-h-screen bg-page px-5 py-8 text-brand">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">TitikDana</h1>

        <nav className="mt-6 flex gap-2 overflow-x-auto rounded-2xl border border-sand bg-white p-2" aria-label="Menu utama">
          {menuItems.map((item) => (
            <button
              key={item}
              onClick={() => setActiveMenu(item)}
              className={
                "whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors " +
                (activeMenu === item
                  ? "bg-brand text-white"
                  : "text-brand hover:bg-page")
              }
            >
              {item}
            </button>
          ))}
        </nav>

        <section className="mt-6 rounded-3xl bg-brand p-6 text-white shadow-sm sm:p-8">
          <p className="text-sm text-white/75">Total saldo saat ini</p>

          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
            Rp5.825.000
          </h2>

          <div className="my-6 border-t border-white/20"></div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-white/75">Pemasukan bulan ini</p>
              <p className="mt-2 font-semibold text-hijau">
                +Rp4.500.000
              </p>
            </div>

            <div className="text-right">
              <p className="text-sm text-white/75">Pengeluaran bulan ini</p>
              <p className="mt-2 font-semibold text-merah">
                -Rp782.000
              </p>
            </div>
          </div>
        </section>

        <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Kantong Saya</h2>
          </div>

          <button className="rounded-xl bg-[#F6B93B] px-4 py-2 text-sm font-semibold text-brand transition-colors hover:bg-[#E7A932]">
            Lihat Kantong
          </button>
        </div>

        <div className="flex snap-x gap-4 overflow-x-auto pb-4" aria-label="Daftar kantong; geser ke samping untuk melihat lainnya">
          {wallets.map((wallet) => (
            <article key={wallet.id} className="min-h-48 w-64 shrink-0 snap-start rounded-b-[2.5rem] border border-sand bg-white p-6">
              <p className="text-sm text-brand-soft">{wallet.type}</p>
              <h3 className="mt-1 text-lg font-semibold">{wallet.name}</h3>
              <p className="mt-6 text-2xl font-bold">{wallet.balance}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-b-[2.5rem] border border-sand bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Transaksi Terbaru</h2>
          </div>

          <button className="text-sm font-semibold text-black-500 hover:underline">
            Lihat semua
          </button>
        </div>

        <div className="divide-y divide-sand">
          {transactions.map((transaction) => {
              const isIncome = transaction.type === "income";
              const isTransfer = transaction.type === "transfer";
              const markerColor = isIncome ? "bg-hijau" : isTransfer ? "bg-[#F6B93B]" : "bg-merah";

              return (
                <article
                  key={transaction.id}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span
                      aria-hidden="true"
                      className={"h-20 w-1.5 shrink-0 " + markerColor}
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
            })}
        </div>
      </section>

      </div>
    </main>
  );
}

export default App;