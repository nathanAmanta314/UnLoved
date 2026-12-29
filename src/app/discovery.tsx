/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { isExample } from "@/lib/catalog";
import {
  ArrowDown,
  ArrowUpRight,
  MapPin,
  Heart,
  LayoutGrid,
  Headphones,
  Shirt,
  Armchair,
  CookingPot,
  BookOpen,
  Camera,
  Bike,
  CarFront,
  Gamepad2,
  Shapes,
  Star,
  MessageCircle,
  Handshake,
  Search,
  ChevronDown,
  ShieldCheck,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "./navigation";
import {
  cats,
  photo,
  rupiah,
  type Member,
  type Sale,
  type Post,
} from "@/lib/market";

export function jumpToCatalog() {
  document.getElementById("catalog-start")?.scrollIntoView({ block: "start" });
}
const icons: Record<string, LucideIcon> = {
  "": LayoutGrid,
  Elektronik: Headphones,
  Fashion: Shirt,
  Furnitur: Armchair,
  "Rumah Tangga": CookingPot,
  Buku: BookOpen,
  Hobi: Camera,
  Olahraga: Bike,
  Otomotif: CarFront,
  Gaming: Gamepad2,
  Lainnya: Shapes,
};
export function Categories({
  cat,
  choose,
}: {
  cat: string;
  choose: (v: string) => void;
}) {
  const strip = useRef<HTMLElement>(null);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    const nav = strip.current;
    const active = nav?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    if (nav && active && !expanded && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft =
        active.offsetLeft -
        nav.offsetLeft -
        (nav.clientWidth - active.offsetWidth) / 2;
    }
  }, [cat, expanded]);
  return (
    <div className="category-wrap" id="catalog-start">
      <nav
        id="category-list"
        ref={strip}
        className={"categories" + (expanded ? " expanded" : "")}
        aria-label="Kategori"
      >
        {["", ...cats].map((name) => {
          const Icon = icons[name] || Shapes;
          return (
            <button
              key={name}
              aria-pressed={cat === name}
              onClick={() => {
                expand(false);
                choose(name);
              }}
            >
              <span>
                <Icon />
              </span>
              {name || "Semua"}
            </button>
          );
        })}
      </nav>
      <button
        className="scroll-categories"
        aria-label={expanded ? "Ringkas kategori" : "Lihat semua kategori"}
        aria-expanded={expanded}
        aria-controls="category-list"
        onClick={() => expand(!expanded)}
      >
        <ChevronDown />
      </button>
    </div>
  );
}

export function Hero({
  rows,
  choose,
}: {
  rows: Post[];
  choose: (category: string) => void;
}) {
  const available = rows.filter((p) => p.photos.length);
  const named = available.filter((p) => p.title.trim().split(/\s+/).length > 1);
  const left = named[0] ?? available[0];
  const right =
    named.find((p) => p.category !== left?.category) ??
    named[1] ??
    available.find((p) => p !== left);
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="local">
          <MapPin /> Banyumas, Jawa Tengah
        </div>
        <h1>
          Barang lama,
          <br />
          <span>
            cerita baru.
            <svg
              viewBox="0 0 285 17"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M2 13Q82 -7 251 5Q297 11 279 15Q123 4 9 17Q-4 18 2 13"
              />
            </svg>
          </span>
        </h1>
        <p>Jual beli barang bekas di Banyumas lewat WhatsApp.</p>
        <div className="hero-actions">
          <button onClick={jumpToCatalog}>
            Lihat katalog <ArrowDown />
          </button>
          <a href="#panduan">
            Cara kerja <ArrowUpRight />
          </a>
        </div>
      </div>
      <div className="hero-scene">
        <div className="scrapbook">
          {[left, right].map(
            (p, i) =>
              p &&
              (isExample(p) ? (
                <button
                  type="button"
                  key={p.id}
                  className={"print print-" + i}
                  aria-label={"Jelajahi kategori " + p.category}
                  onClick={() => choose(p.category)}
                >
                  <img alt="" src={photo(p.photos[0])} />
                  <span>
                    {p.category} <ArrowUpRight />
                  </span>
                </button>
              ) : (
                <a
                  className={"print print-" + i}
                  href={"#barang/" + p.id}
                  key={p.id}
                  aria-label={p.title + " " + rupiah(p.price)}
                >
                  <img alt="" src={photo(p.photos[0])} />
                  <span>{rupiah(p.price)}</span>
                </a>
              )),
          )}
          <img
            alt=""
            className="otter"
            src="/mascot/box.png"
            fetchPriority="high"
          />
          <svg viewBox="0 0 104 77" className="loop" aria-hidden="true">
            <path
              d="M3 71Q88 37 51 12C29 -4 6 29 37 37Q61 43 98 11M79 11L99 9 95 28"
              stroke="currentColor"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <Heart className="doodle" aria-hidden="true" />
          <svg className="glints" viewBox="0 0 52 51" aria-hidden="true">
            <path
              d="M21 6Q21 24 39 27Q21 29 19 48Q18 30 2 27Q19 23 21 6M42 1Q42 10 51 11Q42 12 42 21Q41 12 32 11Q41 10 42 1"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}

export function score(sales: Sale[]) {
  const reviews = sales.filter((s) => s.stars > 0);
  return reviews.length
    ? (reviews.reduce((sum, s) => sum + s.stars, 0) / reviews.length).toFixed(1)
    : "";
}
export function Rating({ reviews }: { reviews: Sale[] }) {
  return reviews.length ? (
    <span className="rating">
      <Star fill="currentColor" />
      {score(reviews)} · {reviews.length} ulasan
    </span>
  ) : (
    <span className="rating">Belum ada ulasan</span>
  );
}
export function LocalShops({
  rows,
  members,
  sales,
}: {
  rows: Post[];
  members: Member[];
  sales: Sale[];
}) {
  const sellers = Array.from(new Set(rows.map((p) => p.seller))).slice(0, 3);
  if (!sellers.length) return null;
  return (
    <section className="local-shops">
      <h2>Penjual di Banyumas</h2>
      <div className="shops">
        {sellers.map((id) => {
          const seller = members.find((p) => p.id === id);
          if (!seller) return null;
          const items = rows.filter((p) => p.seller === id);
          return (
            <a href={"#toko/" + id} key={id}>
              <div className="shop-photos">
                {items.slice(0, 3).map((p) => (
                  <img
                    loading="lazy"
                    alt=""
                    key={p.id}
                    src={photo(p.photos[0])}
                  />
                ))}
              </div>
              <div className="shop-info">
                <Avatar person={seller} />
                <div>
                  <h3>{seller.name}</h3>
                  <small>
                    {seller.area || "Banyumas"} · {items.length} barang
                  </small>
                  <Rating
                    reviews={sales.filter(
                      (s) => s.seller === seller.id && s.stars > 0,
                    )}
                  />
                </div>
                <ArrowUpRight />
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}

export function HowItWorks({ guide = false }: { guide?: boolean }) {
  return (
    <section className="how">
      {guide ? <h1>Cara kerja UnLoved</h1> : <h2>Jual beli di sekitar kita</h2>}
      <div className="steps">
        <div>
          <Search />
          <h3>Cari di kecamatanmu</h3>
          <p>
            Pilih lokasi, kondisi, dan harga. Belum ketemu? Buat permintaan di{" "}
            <a href="#dicari">Dicari</a>.
          </p>
        </div>
        <div>
          <MessageCircle />
          <h3>Ngobrol lewat WhatsApp</h3>
          <p>
            Masuk dengan Google, isi kecamatan, lalu verifikasi nomor lewat
            admin. Buka chat dari halaman barang dan periksa pesan sebelum
            mengirimnya.
          </p>
        </div>
        <div>
          <Handshake />
          <h3>Bertemu dan cek barang</h3>
          <p>
            Sepakati tempat umum di Banyumas. Periksa kondisi barang sebelum
            membayar langsung ke penjual.
          </p>
        </div>
      </div>
      {guide ? (
        <>
          <div className="hint">
            <ShieldCheck />
            <span>
              Pembayaran barang dan pengiriman disepakati langsung dengan
              penjual. Jangan bagikan kode OTP, PIN, atau alamat rumah di iklan.
            </span>
          </div>
          <h2>Pertanyaan umum</h2>
          <details>
            <summary>Bagaimana cara menjual barang?</summary>
            <p>
              Masuk lewat Google. Isi nomor WhatsApp dan kecamatan di{" "}
              <a href="#profil">profil</a>. Kirim kode verifikasi dari nomor itu
              ke WhatsApp admin. Setelah admin memverifikasi nomor, pilih{" "}
              <a href="#jual">Jual barang</a>, unggah 2–6 foto, tulis kondisi
              dan harga, lalu ajukan iklan. Cek status peninjauan di{" "}
              <a href="#milik">Iklan saya</a>.
            </p>
          </details>
          <details>
            <summary>Siapa yang bisa melihat nomor WhatsApp?</summary>
            <p>
              Admin melihat nomor pengirim saat verifikasi. Nomor tidak tampil
              di katalog. Anggota terverifikasi yang membuka chat dari iklanmu
              akan mendapatkan nomor WhatsApp milikmu. Pemblokiran di UnLoved
              tidak memblokir nomor di WhatsApp.
            </p>
          </details>
          <details>
            <summary>Bagaimana cara membayar promosi banner?</summary>
            <p>
              Tunggu tagihan di <a href="#milik">Iklan saya</a>. Periksa nomor
              rekening, penerima, total, dan batas waktu di sana. Setelah
              transfer, pilih “Saya sudah transfer”. Admin memeriksa mutasi
              sebelum menayangkan banner. Jika tagihan kedaluwarsa setelah
              membayar, hubungi admin dan jangan transfer lagi.
            </p>
          </details>
          <details>
            <summary>Bagaimana cara memberi ulasan?</summary>
            <p>
              Setelah penjual mencatat penjualan dengan kode kontak, buka
              undangan di <a href="#aktivitas">Transaksi</a>. Konfirmasi hanya
              jika barang sudah diterima dan pembayaran selesai. Setelah itu,
              beri bintang dan tulis pengalamanmu.
            </p>
          </details>
          <details>
            <summary>Apa yang harus dilakukan jika ada masalah?</summary>
            <p>
              Hentikan transaksi dan simpan bukti percakapan. Masuk untuk
              melaporkan iklan dari halaman barang atau blokir akun dari profil
              penjual. Cek tindak lanjut di{" "}
              <a href="#aktivitas/laporan">Laporan saya</a>.
            </p>
          </details>
          <a href="#home" className="primary">
            Kembali ke katalog
          </a>
        </>
      ) : (
        <a href="#panduan">
          Baca panduan <ArrowUpRight />
        </a>
      )}
    </section>
  );
}
export function Share({ title }: { title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [feedback, setFeedback] = useState("Salin tautan");
  const url =
    typeof location === "undefined"
      ? ""
      : location.origin + "/" + location.hash;
  const share = async () => {
    setFeedback("Salin tautan");
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    ref.current?.showModal();
  };
  return (
    <>
      <button className="heart" onClick={share} aria-label="Bagikan barang">
        <Share2 />
      </button>
      <dialog className="share-dialog" ref={ref}>
        <form method="dialog">
          <h3>Bagikan barang</h3>
          <input
            readOnly
            aria-label="Tautan barang"
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setFeedback("Tautan tersalin");
              } catch {
                ref.current?.querySelector("input")?.select();
                setFeedback("Salin tautan yang dipilih");
              }
            }}
          >
            {feedback}
          </button>
          <button>Tutup</button>
        </form>
      </dialog>
    </>
  );
}
