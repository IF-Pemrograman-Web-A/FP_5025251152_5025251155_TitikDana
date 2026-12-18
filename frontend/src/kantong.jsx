import { useState } from "react";

const walletTypeValues = {
    "Uang tunai": "cash",
    "Rekening bank": "bank",
    "Dompet digital": "e_wallet",
    Tabungan: "other",
};

// format angka ke rupiah
function formatRupiah(amount) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(amount);
}

    // halaman daftar kantong
    export default function WalletsPage({
        wallets,
        onAddWallet,
        onTransferWallet,
        onUpdateWallet,
        onDeleteWallet,
    }) {
    
    const [showModal, setShowModal] = useState(false);
    const [selectedWallet, setSelectedWallet] = useState(null);
    const [editingWallet, setEditingWallet] = useState(null);
    const [name, setName] = useState("");
    const [type, setType] = useState("Uang tunai");

// simpan kantong untuk tambah atau edit
async function handleSubmit(event) {
    event.preventDefault();

    try {
        if (editingWallet) {
        await onUpdateWallet(editingWallet.id, {
            name: name.trim(),
            type: walletTypeValues[type],
        });
        } else {
        await onAddWallet({
            name: name.trim(),
            type: walletTypeValues[type],
            initial_balance: 0,
        });
        }

        setName("");
        setType("Uang tunai");
        setEditingWallet(null);
        setShowModal(false);
    } catch (error) {
        alert(error.message || "Gagal menyimpan kantong.");
    }
}

// hapus kantong dengan notif confirm
async function handleDeleteSelectedWallet() {
    if (!selectedWallet) return;

    const confirmed = window.confirm(
        `Hapus kantong "${selectedWallet.name}"? Saldo ${selectedWallet.balance} akan dipindahkan ke Kantong Utama.`,
    );

    if (!confirmed) return;

    try {
        const result = await onDeleteWallet(selectedWallet.id);
        setSelectedWallet(null);

        alert(
        `Kantong dihapus. Saldo ${formatRupiah(Number(result.moved_amount))} dipindahkan ke Kantong Utama.`,
        );
    } catch (error) {
        alert(error.message || "Gagal menghapus kantong.");
    }
}

// tampilan halaman kantong
return (
    <div className="mx-auto max-w-5xl px-5 py-8">
    <div className="mb-6">
        <h1 className="text-2xl font-bold">Kantong Saya</h1>
    </div>

    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* card kantong */}
        {wallets.map((wallet) => (
        <article
            key={wallet.id}
            className="min-h-56 cursor-pointer rounded-b-[3rem] border border-[#DCD7C9] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[#A27B5C] hover:shadow-lg"
            onClick={() => setSelectedWallet(wallet)}
        >
            <p className="text-sm text-[#3F4E4F]">{wallet.type}</p>
            <h2 className="mt-2 text-xl font-semibold">{wallet.name}</h2>
            <p className="mt-8 text-2xl font-bold text-[#2C3639]">
            {wallet.balance}
            </p>

            <button
            type="button"
            onClick={(event) => {
            {/* cegah klik tombol ikut membuka detail card */}
            event.stopPropagation();
            onTransferWallet(wallet.id);
            }}
            className="mx-auto mt-4 block rounded-xl bg-[#F6B93B] px-4 py-2 font-semibold text-[#2C3639] transition hover:bg-[#E7A932] hover:shadow-md"
            >
            Transfer dari kantong ini
            </button>
        </article>
        ))}

        <button
            type="button"
            onClick={() => {
            {/* buka modal kosong buat kantong baru */}
            setEditingWallet(null);
            setName("");
            setType("Uang tunai");
            setShowModal(true);
            }}
            className="flex min-h-56 flex-col items-center justify-center rounded-t-2xl rounded-b-[3rem] border-2 border-dashed border-[#A27B5C] bg-[#F7F6F2] text-[#A27B5C] transition hover:bg-[#DCD7C9]/40"
        >
            <span className="text-5xl font-light">+</span>
            <span className="mt-2 font-semibold">Tambah Kantong</span>
        </button>
    </div>

    {/* modal detail kantong */}
    {selectedWallet && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
            <div>
            <h2 className="text-xl font-bold">{selectedWallet.name}</h2>
            <p className="mt-1 text-sm text-[#3F4E4F]">
                {selectedWallet.type}
            </p>
            </div>

            <button
            type="button"
            onClick={() => setSelectedWallet(null)}
            className="text-2xl text-[#3F4E4F]"
            aria-label="Tutup menu kantong"
            >
            ×
            </button>
        </div>

        <p className="mt-6 text-sm text-[#3F4E4F]">Saldo kantong</p>
        <p className="mt-1 text-2xl font-bold text-[#2C3639]">
            {selectedWallet.balance}
        </p>

        <div className="mt-6 flex gap-3">
            <button
            type="button"
            className="flex-1 rounded-xl border border-[#DCD7C9] px-4 py-3 font-semibold"
            onClick={() => {
            {/* isi form data kantong yg diedit */}
            setName(selectedWallet.name);
            setType(selectedWallet.type);
            setEditingWallet(selectedWallet);
            setSelectedWallet(null);
            setShowModal(true);
}}
            >
            Edit kantong
            </button>
            <button
            type="button"
            className="flex-1 rounded-xl bg-red-600 px-4 py-3 font-semibold text-white"
            onClick={handleDeleteSelectedWallet}
            >
            Hapus kantong
            </button>
        </div>
        </div>
    </div>
    )}

    {/* modal tambah atau edit kantong */}
    {showModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4">
            <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
            <h2 className="text-xl font-bold">
            {editingWallet ? "Edit Kantong" : "Tambah Kantong"}
            </h2>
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
                {editingWallet ? "Simpan perubahan" : "Simpan"}
            </button>
            </div>
        </form>
        </div>
    )}
    </div>
);
}