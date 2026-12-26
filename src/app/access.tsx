/* eslint-disable @next/next/no-img-element */
import { useState, useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/validation";

export default function Access({
  google,
  next,
  brand,
}: {
  google: boolean | null;
  next: string;
  brand: string;
}) {
  const [note, show] = useState("");
  const [pending, wait] = useState(false);
  const [local, setLocal] = useState(false);
  const [ready, setReady] = useState(google);
  useEffect(() => {
    const timer = setTimeout(
      () => setLocal(["localhost", "127.0.0.1"].includes(location.hostname)),
      0,
    );
    return () => clearTimeout(timer);
  }, []);
  function callback(to: string) {
    document.cookie =
      "unloved-return=" +
      encodeURIComponent(safeNext("/#" + to)) +
      "; Max-Age=3600; Path=/; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
    return location.origin + "/auth/callback";
  }
  async function oauth() {
    if (pending) return;
    wait(true);
    show("");
    try {
      const { data } = await (
        await fetch("/auth/status", { cache: "no-store" })
      ).json();
      setReady(data);
      if (!data) {
        show(
          data === false
            ? "Login Google belum aktif. Coba lagi setelah pengelola mengaktifkannya."
            : "Status Google belum dapat diperiksa. Coba lagi.",
        );
        return;
      }
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callback(next),
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      show("Tidak dapat membuka Google. Periksa koneksi lalu coba lagi.");
    } finally {
      wait(false);
    }
  }

  return (
    <section className="access">
      <div className="welcome-art">
        <img src="/mascot/wave.png" alt="" />
      </div>
      <div className="entry">
        <h1>Masuk ke {brand}</h1>
        <p>
          Satu akun Google untuk jual beli barang di Banyumas. Kalau baru
          pertama kali masuk, akunmu dibuat otomatis.
        </p>
        <button className="oauth" onClick={oauth} disabled={pending}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.09-1.92 3.28-4.75 3.28-8.07Z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.68l-3.57-2.75c-.99.66-2.26 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.15a11 11 0 0 0 0 9.86Z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1a11 11 0 0 0-9.85 6.07l3.69 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
            />
          </svg>
          {pending ? "Menghubungkan…" : "Lanjutkan dengan Google"}
        </button>
        {(note || ready === false) && (
          <div role="status" className="entry-status">
            {note ||
              "Login Google belum aktif. Kamu masih bisa melihat katalog dan menyimpan favorit di perangkat ini."}
            {local && ready === false && (
              <a href="/aktivasi-google">Panduan aktivasi untuk pengelola</a>
            )}
          </div>
        )}
        <a
          className="go-back"
          href={
            next.startsWith("barang/") || next.startsWith("toko/")
              ? "#" + next
              : "#home"
          }
        >
          <ArrowLeft /> Kembali{" "}
          {next.startsWith("barang/")
            ? "ke barang"
            : next.startsWith("toko/")
              ? "ke toko"
              : "ke katalog"}
        </a>
      </div>
    </section>
  );
}
