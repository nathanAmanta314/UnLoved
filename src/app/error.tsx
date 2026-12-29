"use client";
import Link from "next/link";
export default function ErrorPage() {
  return (
    <main>
      <section className="panel" role="alert">
        <h1>Halaman belum bisa ditampilkan</h1>
        <p>
          Muat ulang halaman. Jika baru saja menyimpan perubahan, periksa
          statusnya sebelum mengulang.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Muat ulang
        </button>{" "}
        <Link href="/">Kembali ke katalog</Link>
      </section>
    </main>
  );
}
