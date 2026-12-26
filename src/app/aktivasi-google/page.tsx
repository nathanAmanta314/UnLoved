import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { googleEnabled } from "@/lib/google";
import Copy from "./copy";

export const metadata = {
  title: "Aktivasi Google · UnLoved",
  robots: { index: false, follow: false },
};

function Open({ href, children }: { href: string; children: string }) {
  return (
    <a
      className="underline underline-offset-4"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children} ↗
    </a>
  );
}

export default async function Setup() {
  const host = (await headers()).get("host");
  if (!host || !/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)) notFound();
  const origin = "http://" + host;
  const base = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
  const project = base.hostname.split(".")[0];
  const dashboard =
    "https://supabase.com/dashboard/project/" + project + "/auth/";
  const active = await googleEnabled();
  return (
    <main style={{ maxWidth: 740 }}>
      <Link prefetch={false} href="/#login">
        ← UnLoved
      </Link>
      <h1 style={{ marginTop: 18 }}>Aktifkan login Google</h1>
      <section
        className="panel"
        style={{ background: active ? "#ebfbf1" : "#ffedf0" }}
      >
        <h3>
          {active
            ? "Google aktif di Supabase"
            : active === false
              ? "Google belum aktif di Supabase"
              : "Status Supabase belum dapat diperiksa"}
        </h3>
        <p>
          {active
            ? "Uji masuk untuk memastikan alamat dan kredensial cocok."
            : "Ikuti empat langkah di bawah. Setelah menyimpan pengaturan di Supabase, kembali ke sini untuk memeriksa statusnya."}
        </p>
        <div className="actions" style={{ flexWrap: "wrap" }}>
          <a className="primary rounded-xl px-4 py-3" href="/aktivasi-google">
            Periksa status lagi
          </a>
          <Link prefetch={false} href="/#login">
            Uji masuk
          </Link>
        </div>
      </section>
      <section className="panel">
        <h2 style={{ marginTop: 0 }}>1. Buat proyek di Google Cloud</h2>
        <p>
          Buka{" "}
          <Open href="https://console.cloud.google.com/projectcreate">
            Buat proyek
          </Open>{" "}
          dengan akun Google pengelola. Isi nama proyek <strong>UnLoved</strong>
          , klik <b>Create</b>, lalu pilih proyek itu di bagian atas Google
          Cloud.
        </p>
        <p>
          Masuk ke{" "}
          <Open href="https://console.cloud.google.com/auth/overview">
            Google Auth Platform
          </Open>{" "}
          dan pastikan proyek yang dipilih adalah UnLoved. Klik{" "}
          <b>Get started</b>. Isi nama aplikasi, email dukungan, pilih{" "}
          <b>External</b>, lalu isi email kontak dan selesaikan pendaftaran.
        </p>
        <p>
          Di{" "}
          <Open href="https://console.cloud.google.com/auth/scopes">
            Data Access
          </Open>
          , pilih <b>Add or remove scopes</b>. Centang <b>openid</b>,{" "}
          <b>userinfo.email</b> dan <b>userinfo.profile</b>, lalu simpan. Jika
          tersedia dalam mode Testing, tambahkan email uji di{" "}
          <Open href="https://console.cloud.google.com/auth/audience">
            Audience → Test users
          </Open>
          .
        </p>
      </section>
      <section className="panel">
        <h2 style={{ marginTop: 0 }}>2. Buat kunci login di Google</h2>
        <p>
          Buka{" "}
          <Open href="https://console.cloud.google.com/auth/clients">
            Clients
          </Open>
          . Klik <b>Create client</b>, pilih <b>Web application</b>, lalu beri
          nama <b>UnLoved Web</b>. Klik <b>Add URI</b> pada masing-masing kolom
          berikut.
        </p>
        <Copy name="Authorized JavaScript origins" value={origin} />
        <Copy
          name="Authorized redirect URIs"
          value={base.origin + "/auth/v1/callback"}
        />
        <p>
          Klik <b>Create</b>. Biarkan jendela berisi Client ID dan Client Secret
          terbuka sampai langkah berikutnya selesai. Simpan rahasia tersebut
          dengan aman dan jangan bagikan lewat chat.
        </p>
      </section>
      <section className="panel">
        <h2 style={{ marginTop: 0 }}>3. Hubungkan ke Supabase</h2>
        <p>
          Buka <Open href={dashboard + "providers"}>Sign In / Providers</Open>{" "}
          dan pilih <b>Google</b>. Aktifkan <b>Enable Sign in with Google</b>,
          tempel Client ID dan Client Secret dari Google ke kolom yang sesuai,
          lalu klik <b>Save</b>. Tidak perlu mengubah .env.local.
        </p>
      </section>
      <section className="panel">
        <h2 style={{ marginTop: 0 }}>4. Izinkan kembali ke UnLoved</h2>
        <p>
          Di{" "}
          <Open href={dashboard + "url-configuration"}>URL Configuration</Open>,
          cari <b>Redirect URLs</b>, klik <b>Add URL</b> dan simpan alamat
          berikut. Biarkan alamat lain yang sudah ada.
        </p>
        <Copy name="Redirect URLs" value={origin + "/auth/callback"} />
        <p>
          Gunakan alamat yang sama selama pengujian. Klik{" "}
          <a href="/aktivasi-google">periksa status lagi</a>, lalu buka{" "}
          <Link prefetch={false} href="/#login">
            halaman masuk
          </Link>{" "}
          dan pilih <b>Lanjutkan dengan Google</b>. Untuk menguji akses Owner,
          gunakan email yang sama dengan akun Owner lama dan periksa menu Admin.
        </p>
      </section>
      <small>
        Rujukan resmi ·{" "}
        <Open href="https://supabase.com/docs/guides/auth/social-sign-in/auth-google">
          Login Google
        </Open>{" "}
        ·{" "}
        <Open href="https://supabase.com/docs/guides/auth/redirect-urls">
          Redirect URLs
        </Open>
      </small>
    </main>
  );
}
