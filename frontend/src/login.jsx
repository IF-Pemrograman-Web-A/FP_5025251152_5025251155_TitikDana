import { GoogleLogin } from "@react-oauth/google";

export default function Login({ onGoogleLogin, isOnline }) {

// tampilan halaman login
return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#F7F6F2] px-5 py-8">
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full min-w-0 max-w-6xl items-center justify-center">
        <section className="box-border w-full min-w-0 max-w-md rounded-b-[3rem] bg-[#A27B5C] p-6 text-white shadow-lg sm:p-10">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {/* logo */}
            <img
                src="/Logo-TitikDana.png"
                alt="Logo TitikDana"
                className="h-20 w-20 rounded-lg bg-[#A27B5C] object-contain p-1"
            />
            <p className="text-3xl font-bold">TitikDana</p>
        </div>

        <div className="mt-12">
            <p className="text-sm font-medium text-white/80"> Selamat datang </p>
            <h1 className="mt-2 text-3xl font-bold"> Masuk ke TitikDana </h1>
            {/* warning kalo offline */}
            {!isOnline && (
                <div
                    role="status"
                    className="mt-5 rounded-xl border border-white/30 bg-white/15 px-4 py-3 text-sm leading-5 text-white"
                >
                    Anda sedang offline. Sambungkan internet untuk masuk dengan Google.
                </div>
            )}
            <p className="mt-3 leading-6 text-white/90">
                Gunakan akun Google untuk melanjutkan dan mengelola catatan
                keuanganmu.
            </p>
        </div>

    <div className="mt-8 flex justify-center">
        {/* tombol login google */}
        <GoogleLogin
            onSuccess={(credentialResponse) => {
            const credential = credentialResponse.credential;

            if (!credential) {
                alert("Google tidak memberikan credential.");
                return;
            }

            onGoogleLogin(credential).catch((error) => {
                alert(error.message || "Login Google gagal.");
            });
            }}
            onError={() => {
            alert("Proses login Google gagal.");
            }}
            text="continue_with"
            theme="outline"
            size="large"
            shape="pill"
            logo_alignment="left"
            width={window.innerWidth < 480 ? "240" : "300"}
        />
    </div>

        <p className="mt-6 text-center text-xs leading-5 text-white/80">
            Kelola kantong dan catat transaksi keuanganmu dalam satu tempat.
        </p>
        </section>
    </div>
    </main>
);
}