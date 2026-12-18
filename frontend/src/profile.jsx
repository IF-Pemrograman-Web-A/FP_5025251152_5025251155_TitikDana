export default function ProfilePage({ user, onLogout }) {
// ambil nama, email, photo dari user
const name =
    user?.name ||
    user?.display_name ||
    user?.displayName ||
    "Pengguna TitikDana";

    const email = user?.email || "Email belum tersedia";
    const photo = user?.picture || user?.photo || user?.avatar_url;

    // tampilan halaman profile
    return (
        <div className="mx-auto max-w-5xl px-5 py-8">
        <h1 className="text-2xl font-bold text-brand">Profil</h1>
        <p className="mt-1 text-sm text-brand-soft">
            Informasi akun TitikDana kamu.
        </p>

        {/* card profil */}
        <section className="mt-6 rounded-3xl bg-brand p-6 text-white shadow-sm sm:p-8">
            <div className="flex items-center gap-5">
            {/* foto profil atau inisal jika tidak ada foto */}
            {photo ? (
                <img
                src={photo}
                alt={`Foto profil ${name}`}
                className="h-20 w-20 shrink-0 aspect-square rounded-full border-2 border-white/50 object-cover"
                />
            ) : (
                <div className="flex h-20 w-20 shrink-0 aspect-square items-center justify-center rounded-full bg-[#F6B93B] text-3xl font-bold text-brand">
                {name.charAt(0).toUpperCase()}
                </div>
            )}

            <div className="min-w-0">
                <p className="text-sm text-white/70">Akun Google</p>
                <h2 className="mt-1 truncate text-xl font-bold">{name}</h2>
                <p className="truncate text-sm text-white/80">{email}</p>
            </div>
            </div>
        </section>

        {/* informasi akun */}
        <section className="mt-6 rounded-3xl border border-sand bg-white p-6">
            <h2 className="text-lg font-bold text-brand">Informasi Akun</h2>

            <div className="mt-4 divide-y divide-sand">
            <div className="py-4">
                <p className="text-sm text-brand-soft">Nama</p>
                <p className="mt-1 font-medium text-brand">{name}</p>
            </div>

            <div className="py-4">
                <p className="text-sm text-brand-soft">Email</p>
                <p className="mt-1 font-medium text-brand">{email}</p>
            </div>

            <div className="py-4">
                <p className="text-sm text-brand-soft">Metode masuk</p>
                <p className="mt-1 font-medium text-brand">Google</p>
            </div>
            </div>

            {/* tombol logout */}
            <button
                type="button"
                onClick={onLogout}
                className="mt-6 w-full rounded-xl border border-merah px-4 py-3 font-semibold text-merah transition hover:bg-red-50 sm:w-auto"
                >
                Keluar
            </button>
        </section>
        </div>
    );
    }