import { useState } from "react";

const walletTypeValues = {
    "Uang tunai": "cash",
    "Rekening bank": "bank",
    "Dompet digital": "e_wallet",
    Tabungan: "other",
};

function formatRupiah(amount) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(amount);
}

export default function WalletsPage({ wallets, onAddWallet }) {
    const [showModal, setShowModal] = useState(false);
    const [name, setName] = useState("");
    const [type, setType] = useState("Uang tunai");
    const [balance, setBalance] = useState("");

async function handleSubmit(event) {
    event.preventDefault();

    try {
        await onAddWallet({
        name: name.trim(),
        type: walletTypeValues[type],
        initial_balance: Number(balance) || 0,
        });

        setName("");
        setType("Uang tunai");
        setBalance("");
        setShowModal(false);
    } catch (error) {
        alert(error.message || "Gagal menyimpan kantong.");
    }
}

return (
    <div className="mx-auto max-w-5xl px-5 py-8">
    <div className="mb-6">
        <h1 className="text-2xl font-bold">Kantong Saya</h1>
    </div>

    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {wallets.map((wallet) => (
        <article
            key={wallet.id}
            className="min-h-56 rounded-b-[3rem] border border-[#DCD7C9] bg-white p-6"
        >
            <p className="text-sm text-[#3F4E4F]">{wallet.type}</p>
            <h2 className="mt-2 text-xl font-semibold">{wallet.name}</h2>
            <p className="mt-8 text-2xl font-bold text-[#2C3639]">
                {wallet.balance}
            </p>
        </article>
        ))}

        <button
            type="button"
            onClick={() => setShowModal(true)}
            className="flex min-h-56 flex-col items-center justify-center rounded-t-2xl rounded-b-[3rem] border-2 border-dashed border-[#A27B5C] bg-[#F7F6F2] text-[#A27B5C] transition hover:bg-[#DCD7C9]/40"
        >
            <span className="text-5xl font-light">+</span>
            <span className="mt-2 font-semibold">Tambah Kantong</span>
        </button>
    </div>

    {showModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4">
            <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
            <h2 className="text-xl font-bold">Tambah Kantong</h2>
            <p className="mt-1 text-sm text-[#3F4E4F]">
                Masukkan informasi kantong baru.
            </p>

        <label className="mt-5 block text-sm font-medium">
                Nama kantong
            <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Contoh: Dana Liburan"
                className="mt-2 w-full rounded-lg border border-[#DCD7C9] px-3 py-2 outline-none focus:border-[#A27B5C]"
            />
        </label>

        <label className="mt-4 block text-sm font-medium">
                Jenis kantong
            <select
                value={type}
                onChange={(event) => setType(event.target.value)}
                className="mt-2 w-full rounded-lg border border-[#DCD7C9] bg-white px-3 py-2 outline-none focus:border-[#A27B5C]"
            >
                <option>Uang tunai</option>
                <option>Rekening bank</option>
                <option>Dompet digital</option>
                <option>Tabungan</option>
            </select>
        </label>

        <label className="mt-4 block text-sm font-medium">
                Saldo awal
            <input
                type="number"
                min="0"
                value={balance}
                onChange={(event) => setBalance(event.target.value)}
                placeholder="0"
                className="mt-2 w-full rounded-lg border border-[#DCD7C9] px-3 py-2 outline-none focus:border-[#A27B5C]"
            />
        </label>

        <div className="mt-6 flex justify-end gap-3">
            <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg px-4 py-2 text-[#3F4E4F] hover:bg-[#F7F6F2]"
            >
                Batal
            </button>
            <button
                type="submit"
                className="rounded-lg bg-[#A27B5C] px-4 py-2 font-semibold text-white hover:bg-[#8E694D]"
            >
                Simpan
            </button>
            </div>
        </form>
        </div>
    )}
    </div>
);
}