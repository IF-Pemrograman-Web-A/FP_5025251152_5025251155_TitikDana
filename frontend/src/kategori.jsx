import { useEffect, useState } from "react";
import { apiRequest } from "./api.js";

// label jenis kategori
const typeOptions = [
    { value: "expense", label: "Pengeluaran" },
    { value: "income", label: "Pemasukan" },
];

// halaman kelola kategori
export default function KategoriPage() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    // jenis yang sedang ditampilkan
    const [activeType, setActiveType] = useState("expense");

    // form tambah
    const [newName, setNewName] = useState("");
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    // ubah nama
    const [editingId, setEditingId] = useState(null);
    const [editName, setEditName] = useState("");

    // konfirmasi hapus
    const [confirmDeleteId, setConfirmDeleteId] = useState(null);

    // pesan hasil dan error pada baris
    const [message, setMessage] = useState("");
    const [rowError, setRowError] = useState("");

    // ambil semua kategori saat halaman dibuka
    useEffect(() => {
        let masihAktif = true;

        apiRequest("/api/categories")
        .then((result) => {
            if (masihAktif) setCategories(Array.isArray(result) ? result : []);
        })
        .catch((error) => {
            if (masihAktif) setLoadError(error.message);
        })
        .finally(() => {
            if (masihAktif) setLoading(false);
        });

        return () => {
        masihAktif = false;
        };
    }, []);

    // validasi nama di sisi frontend
    function validateName(name) {
        const trimmed = name.trim();
        if (trimmed === "") return "Nama kategori wajib diisi.";
        if (trimmed.length > 100) return "Nama kategori maksimal 100 karakter.";
        return "";
    }

    // tambah kategori
    async function handleAdd(event) {
        event.preventDefault();
        setMessage("");
        setRowError("");

        const problem = validateName(newName);
        if (problem) {
        setFormError(problem);
        return;
        }

        setSaving(true);
        setFormError("");

        try {
        const created = await apiRequest("/api/categories", {
            method: "POST",
            body: JSON.stringify({ name: newName.trim(), type: activeType }),
        });

        setCategories((current) => [...current, created]);
        setNewName("");
        setMessage(`Kategori "${created.name}" berhasil dibuat.`);
        } catch (error) {
        setFormError(error.message);
        } finally {
        setSaving(false);
        }
    }

    // mulai ubah nama
    function startEdit(category) {
        setEditingId(category.id);
        setEditName(category.name);
        setConfirmDeleteId(null);
        setRowError("");
        setMessage("");
    }

    function cancelEdit() {
        setEditingId(null);
        setEditName("");
        setRowError("");
    }

    // simpan nama baru
    async function handleSaveEdit(event) {
        event.preventDefault();

        const problem = validateName(editName);
        if (problem) {
        setRowError(problem);
        return;
        }

        try {
        const updated = await apiRequest(`/api/categories/${editingId}`, {
            method: "PUT",
            body: JSON.stringify({ name: editName.trim() }),
        });

        setCategories((current) =>
            current.map((category) =>
            category.id === updated.id ? updated : category,
            ),
        );
        setEditingId(null);
        setEditName("");
        setRowError("");
        setMessage(`Kategori diubah menjadi "${updated.name}".`);
        } catch (error) {
        setRowError(error.message);
        }
    }

    // hapus kategori
    async function handleDelete(category) {
        try {
        await apiRequest(`/api/categories/${category.id}`, {
            method: "DELETE",
        });

        setCategories((current) =>
            current.filter((item) => item.id !== category.id),
        );
        setConfirmDeleteId(null);
        setRowError("");
        setMessage(`Kategori "${category.name}" berhasil dihapus.`);
        } catch (error) {
        setConfirmDeleteId(null);
        setRowError(error.message);
        }
    }

    const visibleCategories = categories
        .filter((category) => category.type === activeType)
        .sort((a, b) => a.name.localeCompare(b.name, "id"));

    const activeLabel =
        typeOptions.find((option) => option.value === activeType)?.label ?? "";

    return (
        <div className="mx-auto max-w-5xl px-5 py-8">
        <h1 className="text-2xl font-bold text-brand">Kategori</h1>
        <p className="mt-1 text-sm text-brand-soft">
            Kelompokkan pemasukan dan pengeluaranmu dengan kategori sendiri.
        </p>

        {/* pilih jenis kategori */}
        <div className="mt-6 flex gap-2" role="group" aria-label="Jenis kategori">
            {typeOptions.map((option) => (
            <button
                key={option.value}
                type="button"
                aria-pressed={activeType === option.value}
                onClick={() => {
                setActiveType(option.value);
                setEditingId(null);
                setConfirmDeleteId(null);
                setFormError("");
                setRowError("");
                setMessage("");
                }}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                activeType === option.value
                    ? "bg-brand text-white"
                    : "border border-sand bg-white text-brand hover:bg-page"
                }`}
            >
                {option.label}
            </button>
            ))}
        </div>

        {/* form tambah kategori */}
        <section className="mt-6 rounded-3xl border border-sand bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-brand">
            Tambah kategori {activeLabel.toLowerCase()}
            </h2>

            <form onSubmit={handleAdd} className="mt-4" noValidate>
            <label
                htmlFor="nama-kategori-baru"
                className="block text-sm font-medium text-brand"
            >
                Nama kategori
            </label>

            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                <input
                id="nama-kategori-baru"
                type="text"
                value={newName}
                maxLength={100}
                onChange={(event) => setNewName(event.target.value)}
                aria-invalid={formError ? "true" : "false"}
                aria-describedby={formError ? "galat-kategori-baru" : undefined}
                placeholder={
                    activeType === "expense" ? "Contoh: Makan" : "Contoh: Gaji"
                }
                className="w-full rounded-xl border border-sand bg-white px-3 py-2 sm:max-w-sm"
                />

                <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#F6B93B] px-4 py-2 text-sm font-semibold text-brand transition-colors hover:bg-[#E7A932] disabled:opacity-60"
                >
                {saving ? "Menyimpan..." : "Tambah"}
                </button>
            </div>

            {formError && (
                <p
                id="galat-kategori-baru"
                role="alert"
                className="mt-2 text-sm text-merah"
                >
                {formError}
                </p>
            )}
            </form>
        </section>

        {/* daftar kategori */}
        <section className="mt-6 rounded-3xl border border-sand bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-brand">
            Kategori {activeLabel.toLowerCase()}
            </h2>

            {/* pesan hasil dan error baris */}
            <div aria-live="polite" role="status" className="min-h-5">
            {message && <p className="mt-2 text-sm text-hijau">{message}</p>}
            </div>
            {rowError && (
            <p role="alert" className="mt-2 text-sm text-merah">
                {rowError}
            </p>
            )}

            {loading ? (
            <p className="py-8 text-center text-sm text-brand-soft">
                Memuat kategori...
            </p>
            ) : loadError ? (
            <p role="alert" className="py-8 text-center text-sm text-merah">
                Gagal mengambil kategori: {loadError}
            </p>
            ) : visibleCategories.length === 0 ? (
            <p className="py-8 text-center text-sm text-brand-soft">
                Belum ada kategori {activeLabel.toLowerCase()}.
            </p>
            ) : (
            <ul className="mt-2 divide-y divide-sand">
                {visibleCategories.map((category) => (
                <li key={category.id} className="py-3">
                    {editingId === category.id ? (
                    // mode ubah nama
                    <form
                        onSubmit={handleSaveEdit}
                        onKeyDown={(event) => {
                        if (event.key === "Escape") cancelEdit();
                        }}
                        className="flex flex-col gap-2 sm:flex-row sm:items-center"
                        noValidate
                    >
                        <label htmlFor={`ubah-${category.id}`} className="sr-only">
                        Nama kategori
                        </label>
                        <input
                        id={`ubah-${category.id}`}
                        type="text"
                        value={editName}
                        maxLength={100}
                        autoFocus
                        onChange={(event) => setEditName(event.target.value)}
                        className="w-full rounded-xl border border-sand bg-white px-3 py-2 sm:max-w-sm"
                        />
                        <div className="flex gap-2">
                        <button
                            type="submit"
                            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"
                        >
                            Simpan
                        </button>
                        <button
                            type="button"
                            onClick={cancelEdit}
                            className="rounded-xl border border-sand px-4 py-2 text-sm font-semibold text-brand"
                        >
                            Batal
                        </button>
                        </div>
                    </form>
                    ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                        <p className="truncate font-semibold text-brand">
                            {category.name}
                        </p>
                        {category.in_use && (
                            <p className="text-xs text-brand-soft">
                            Dipakai transaksi, tidak dapat dihapus.
                            </p>
                        )}
                        </div>

                        {confirmDeleteId === category.id ? (
                        // konfirmasi hapus
                        <div className="flex items-center gap-2">
                            <span className="text-sm text-brand">
                            Hapus kategori ini?
                            </span>
                            <button
                            type="button"
                            onClick={() => handleDelete(category)}
                            className="rounded-xl bg-merah px-3 py-2 text-sm font-semibold text-white"
                            >
                            Ya, hapus
                            </button>
                            <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-xl border border-sand px-3 py-2 text-sm font-semibold text-brand"
                            >
                            Batal
                            </button>
                        </div>
                        ) : (
                        <div className="flex gap-2">
                            <button
                            type="button"
                            onClick={() => startEdit(category)}
                            aria-label={`Ubah kategori ${category.name}`}
                            className="rounded-xl border border-sand px-3 py-2 text-sm font-semibold text-brand hover:bg-page"
                            >
                            Ubah
                            </button>
                            <button
                            type="button"
                            disabled={category.in_use}
                            onClick={() => {
                                setConfirmDeleteId(category.id);
                                setRowError("");
                                setMessage("");
                            }}
                            aria-label={`Hapus kategori ${category.name}`}
                            className="rounded-xl border border-merah px-3 py-2 text-sm font-semibold text-merah hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                            Hapus
                            </button>
                        </div>
                        )}
                    </div>
                    )}
                </li>
                ))}
            </ul>
            )}
        </section>
        </div>
    );
}