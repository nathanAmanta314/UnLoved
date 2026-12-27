"use client";
/* eslint-disable @next/next/no-img-element */
import {
  useRef,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import areas from "@/lib/areas.json";
import {
  api,
  photo,
  rupiah,
  cats,
  quality,
  statuses,
  date,
  type Market,
  type Post,
} from "@/lib/market";
import { PhotoEditor, resolvePhotos } from "./photos";
import Dashboard from "./dashboard";
import { SellerPromo, type SubmitAd } from "./promotions";
import { uploadFiles } from "@/lib/market";
import { SaleControls } from "./sales";
import {
  Hero,
  Categories,
  HowItWorks,
  LocalShops,
  Rating,
  Share,
  jumpToCatalog,
  score,
} from "./discovery";
import {
  Wordmark,
  AccountCard,
  SiteHeader,
  Gallery,
  Avatar,
} from "./navigation";
import {
  Heart,
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  Info,
  MapPin,
  Search,
  Users,
  UserRound,
  Phone,
  ChevronDown,
  ArrowDownUp,
  SlidersHorizontal,
  RefreshCw,
  X,
  Plus,
  MessageCircle,
  Check,
  Store,
  Inbox,
  ShieldCheck,
} from "lucide-react";
import Access from "./access";
import { Code, ReportForm, AccountStatus } from "./flow";

const nav = (to: string) => {
  location.hash = to;
  window.scrollTo(0, 0);
};
const saveKey = "unloved-favorites-v2";
const options = (a: string[]) => a.map((t) => <option key={t}>{t}</option>);
const when = (v: string) => Date.parse(v);
function Panel({ children }: { children: ReactNode }) {
  return <section className="panel">{children}</section>;
}
export default function App({
  initial,
  failure,
  google,
}: {
  initial: Market | null;
  failure?: string;
  google: boolean | null;
}) {
  const [filterOpen, showFilters] = useState(false);
  const [limit, setLimit] = useState(8);
  const lastGrid = useRef<{ route: string; top: number; limit: number } | null>(
    null,
  );
  const [db, setDb] = useState(initial),
    [path, setPath] = useState("home"),
    [back, setBack] = useState("home");
  const [drafts, storeDrafts] = useState<
    Record<string, Record<string, string>>
  >({});
  const [msg, message] = useState(failure || ""),
    [busy, setBusy] = useState(false);
  const [q, search] = useState(""),
    [cat, setCat] = useState(""),
    [area, locate] = useState(""),
    [grade, setGrade] = useState(""),
    [sort, setSort] = useState("Terbaru");
  const [floor, min] = useState(""),
    [ceiling, max] = useState(""),
    [guestSaved, setSaved] = useState<string[]>([]);
  const [wa, setWa] = useState<{
    post: string;
    link: string;
    draft: string;
    code: string;
  } | null>(null);
  const slots = useRef<Parameters<typeof resolvePhotos>[1] | null>(null);
  const [now, tick] = useState(0);
  useEffect(() => {
    const route = () => {
      slots.current = null;
      const target = location.hash.slice(1) || "home";
      setPath(target);
      window.scrollTo(0, 0);
      setWa(null);
      showFilters(false);
      const previous = lastGrid.current;
      if (previous?.route === target) {
        setLimit(previous.limit);
        requestAnimationFrame(() => window.scrollTo(0, previous.top));
        lastGrid.current = null;
      } else {
        if (!target.startsWith("barang/")) lastGrid.current = null;
        setLimit(8);
      }
    };
    const start = setTimeout(() => {
      const authError = new URLSearchParams(location.search).get("error");
      if (
        authError &&
        ["cancelled", "link_invalid", "google_unavailable"].includes(authError)
      ) {
        message(
          authError === "cancelled"
            ? "Login Google dibatalkan. Anda dapat mencoba lagi."
            : authError === "link_invalid"
              ? "Tautan masuk tidak berlaku. Coba masuk lagi di browser yang sama."
              : "Google belum dapat dihubungi. Silakan coba lagi.",
        );
        history.replaceState(history.state, "", "/#login");
      }
      route();
      tick(Date.now());
      try {
        storeDrafts(JSON.parse(localStorage.getItem("ul-drafts-v2") || "{}"));
        setSaved(JSON.parse(localStorage.getItem(saveKey) || "[]"));
      } catch {}
    }, 0);
    const timer = setInterval(() => tick(Date.now()), 30000);
    window.addEventListener("hashchange", route);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      window.removeEventListener("hashchange", route);
    };
  }, []);
  const manager = db?.me?.role === "owner" || db?.me?.role === "admin";
  const epoch = useRef(0);
  useEffect(() => {
    if (
      busy ||
      !(
        (manager && path.startsWith("admin")) ||
        (db?.me?.id &&
          ["aktivitas", "milik", "mengikuti", "notifikasi", "profil"].includes(
            path.split("/")[0],
          ))
      )
    )
      return;
    let active = true,
      loading = false;
    const refresh = async () => {
      if (!active || loading || document.hidden) return;
      loading = true;
      const seq = epoch.current;
      try {
        const next = await api<Market>("read");
        if (active && seq === epoch.current) setDb(next);
      } catch {
        if (active)
          message("Tidak dapat memuat aktivitas terbaru. Coba muat ulang.");
      } finally {
        loading = false;
      }
    };
    void refresh();
    const interval = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [manager, path, busy, db?.me?.id]);
  const userId = db?.me?.id;
  useEffect(() => {
    if (
      !userId ||
      busy ||
      path.startsWith("admin") ||
      ["aktivitas", "milik", "mengikuti", "notifikasi"].includes(
        path.split("/")[0],
      )
    )
      return;
    let live = true,
      checking = false;
    const poll = async () => {
      if (document.hidden || checking) return;
      checking = true;
      const seq = epoch.current;
      try {
        const notices = await api<Market["notices"]>("inbox");
        if (live && seq === epoch.current)
          setDb((prev) =>
            prev?.me?.id === userId ? { ...prev, notices } : prev,
          );
      } catch {
        /* Retry when the tab is active. */
      } finally {
        checking = false;
      }
    };
    const interval = setInterval(poll, 60000);
    window.addEventListener("focus", poll);
    return () => {
      live = false;
      clearInterval(interval);
      window.removeEventListener("focus", poll);
    };
  }, [userId, busy, path]);
  async function run(
    task: () => Promise<unknown>,
    target?: string,
    success = "Tersimpan.",
  ) {
    if (busy) return;
    epoch.current++;
    setBusy(true);
    message("");
    try {
      await task();
      try {
        setDb(await api<Market>("read"));
      } catch (e) {
        if (success === "Data diperbarui.") throw e;
        message(
          "Tindakan berhasil, tetapi data terbaru belum dapat dimuat. Muat ulang halaman sebelum mencoba lagi.",
        );
        return;
      }
      tick(Date.now());
      if (target) nav(target);
      message(success);
    } catch (e) {
      message(e instanceof Error ? e.message : "Coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  const act = (
    op: string,
    data: Record<string, unknown>,
    target?: string,
    success?: string,
  ) =>
    op === "read"
      ? run(async () => {}, target, success ?? "Data diperbarui.")
      : run(() => api(op, data), target, success);
  const logout = async () => {
    await createClient().auth.signOut({ scope: "local" });
    location.replace("/");
    location.reload();
  };
  if (!db)
    return (
      <main>
        <Panel>
          <h1>Data belum tersedia</h1>
          <p>{msg}</p>
          <button onClick={() => location.reload()}>Muat ulang</button>{" "}
          <button onClick={logout}>Keluar dari akun</button>
        </Panel>
      </main>
    );
  const { me, members, posts, relations, contacts, sales, ads, config } = db;
  const staff = me && ["owner", "admin"].includes(me.role);
  const [page, id] = path.split("/");
  const person = (key: string) => members.find((m) => m.id === key);
  const name = (key: string) => person(key)?.name || "Anggota";
  const post = (key: string) => posts.find((p) => p.id === key);
  const mine = posts.filter((p) => p.seller === me?.id);
  const status = (p: Post) =>
    p.status === "active" && now >= when(p.expires)
      ? "expired"
      : p.display === "reserved" && p.reserved && now >= when(p.reserved)
        ? "active"
        : p.display;
  const live = posts.filter(
    (p) =>
      ["reserved", "active"].includes(status(p)) &&
      !person(p.seller)?.suspended,
  );
  const related = (t: string, k: string) =>
    relations.some((r) => r.target === t && r.kind === k);
  const requireLogin = (dest: string) => {
    setBack(dest);
    nav(me ? dest : "login");
  };
  const sendPromo: SubmitAd = (op, data, file) =>
    run(
      async () => {
        if (!me) throw Error("Silakan masuk.");
        const image = file ? (await uploadFiles(me.id, [file]))[0] : undefined;
        await api(op, { ...data, image });
      },
      undefined,
      op === "promote"
        ? "Pengajuan diterima. Lihat kode dan langkah pembayaran di Iklan saya."
        : "Promosi diperbarui.",
    );
  const saved = me ? db.favorites : guestSaved;
  function fave(key: string) {
    if (me) {
      void act(
        "favorite",
        { id: key, save: !saved.includes(key) },
        undefined,
        saved.includes(key)
          ? "Dihapus dari favorit."
          : "Tersimpan di favorit akun Anda.",
      );
      return;
    }
    const next = saved.includes(key)
      ? saved.filter((x) => x !== key)
      : [...saved, key];
    setSaved(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
    } catch {
      message("Favorit tamu hanya tersimpan selama halaman ini terbuka.");
    }
  }
  function favorite(p: Post) {
    return (
      <button
        aria-label="Favorit"
        aria-pressed={saved.includes(p.id)}
        className="heart"
        onClick={() => fave(p.id)}
      >
        <Heart
          size={18}
          fill={saved.includes(p.id) ? "currentColor" : "none"}
        />
      </button>
    );
  }
  const grid = (rows: Post[]) =>
    rows.length ? (
      <div className="products">
        {rows.map((p) => (
          <article key={p.id} className="card">
            <a
              href={"#barang/" + p.id}
              onClick={(e) => {
                if (
                  page !== "barang" &&
                  !e.ctrlKey &&
                  !e.metaKey &&
                  !e.shiftKey
                ) {
                  lastGrid.current = {
                    route: path,
                    top: window.scrollY,
                    limit,
                  };
                }
              }}
            >
              <div
                className={"card-photo" + (!p.photos.length ? " wanted" : "")}
              >
                <img alt="" loading="lazy" src={photo(p.photos[0])} />
                {status(p) !== "active" && (
                  <span className="stock-badge">{statuses[status(p)]}</span>
                )}
              </div>
              <div className="info">
                <h3>{p.title}</h3>
                <strong>
                  {p.price === 0 ? "Gratis" : rupiah(p.price)}
                  {p.negotiable && !!p.price && p.kind === "jual" && (
                    <em>Nego</em>
                  )}
                </strong>
                <small>
                  <span className="place">
                    <MapPin />
                    {p.area}
                  </span>
                  <i />
                  <span className="condition">{p.quality}</span>
                </small>
                {(p.stock > 1 || p.kind === "cari") && (
                  <small>
                    {p.kind === "cari"
                      ? "Dicari oleh " + name(p.seller)
                      : p.stock + " unit tersedia"}
                  </small>
                )}
              </div>
            </a>
            {favorite(p)}
          </article>
        ))}
      </div>
    ) : (
      <div className="empty">
        <Inbox size={30} />
        <h3>
          {page === "favorit"
            ? "Belum ada favorit"
            : page === "dicari"
              ? "Belum ada permintaan"
              : "Belum ada barang yang sesuai"}
        </h3>
        {(page === "home" || page === "dicari") &&
        (q || cat || area || grade || floor || ceiling) ? (
          <button onClick={reset}>Reset filter</button>
        ) : (
          <a href="#home">
            Jelajahi katalog <ArrowRight />
          </a>
        )}
      </div>
    );
  const postTitle = (p: Post) => (
    <div className="flex items-center gap-3">
      <img className="thumb" src={photo(p.photos[0])} alt="" />
      <div>
        <a href={"#barang/" + p.id}>
          <h3>{p.title}</h3>
        </a>
        <p>
          {rupiah(p.price)} · {p.area}
        </p>
      </div>
    </div>
  );
  const reportCount = db.flags.filter((f) => !f.decision).length;
  const receipt = (s: Market["sales"][number]) => (
    <div className="flex items-center gap-3">
      <img
        className="thumb"
        src={photo(s.snapshot.photo || undefined)}
        alt=""
      />
      <div>
        <h3>
          {post(s.post) ? (
            <a href={"#barang/" + s.post}>{s.snapshot.title}</a>
          ) : (
            s.snapshot.title
          )}
        </h3>
        <p>
          {s.quantity} unit · {rupiah(s.snapshot.price)} per unit ·{" "}
          {s.snapshot.area}
        </p>
        <small>
          {s.snapshot.category} · {s.snapshot.quality} · Harga iklan saat
          transaksi
        </small>
      </div>
    </div>
  );
  const reviewCard = (s: Market["sales"][number]) => {
    return (
      <Panel key={s.id}>
        {receipt(s)}
        <div className="stars" aria-label={s.stars + " dari 5 bintang"}>
          {"★".repeat(s.stars)}
          {"☆".repeat(5 - s.stars)} <span>{s.stars}/5</span>
        </div>
        {s.review && <p className="whitespace-pre-wrap">{s.review}</p>}
        <small>
          {s.reviewed_at
            ? "Diulas " + date(s.reviewed_at)
            : "Transaksi " + date(s.created)}
        </small>
      </Panel>
    );
  };
  const pendingActions = me
    ? sales.filter(
        (s) =>
          s.buyer === me.id && !s.answer && now < when(s.created) + 604800000,
      ).length +
      mine.filter(
        (p) =>
          status(p) === "revision" ||
          status(p) === "expired" ||
          (p.status === "active" && when(p.expires) - now <= 259200000),
      ).length
    : 0;
  const unread = db.notices.filter((n) => !n.seen);
  const accountProps = {
    page:
      path === "aktivitas/laporan" || path === "admin/laporan" ? path : page,
    logout,
    pending: pendingActions,
    reports: reportCount,
    unread: unread.length,
  };
  const submit =
    (fn: (d: Record<string, string>, f: HTMLFormElement) => void) =>
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      fn(
        Object.fromEntries(new FormData(e.currentTarget)) as Record<
          string,
          string
        >,
        e.currentTarget,
      );
    };
  const chat = async (p: Post) => {
    if (!me) {
      requireLogin(path);
      return;
    }
    if (!me.phone || !me.area || !me.verified_at) {
      nav("profil/" + p.id);
      message(
        "Lengkapi profil dan verifikasi WhatsApp sebelum menghubungi pemilik iklan.",
      );
      return;
    }
    // Open synchronously from the click so a browser does not suppress the tab after the RPC.
    if (busy) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.opener = null;
      tab.document.title = "UnLoved";
      tab.document.body.textContent = "Menyiapkan WhatsApp…";
    }
    setBusy(true);
    message("");
    try {
      const { phone, code } = await api<{ phone: string; code: string }>(
        "contact",
        { id: p.id },
      );
      const draft =
        "Halo " +
        name(p.seller) +
        ", saya " +
        me.name +
        " dari UnLoved. " +
        (p.kind === "jual"
          ? "Apakah " +
            p.title +
            " seharga " +
            rupiah(p.price) +
            " masih tersedia?"
          : "Apakah Anda masih mencari " + p.title + "?") +
        (p.negotiable && p.kind === "jual"
          ? " Apakah harganya dapat dinegosiasikan?"
          : "") +
        " " +
        location.origin +
        "/#barang/" +
        p.id +
        "\nKode kontak " +
        code.slice(0, 8).toUpperCase();
      const test = phone === "6280000000000";
      const link =
        "https://wa.me/" +
        (test ? "" : phone) +
        "?text=" +
        encodeURIComponent(draft);
      setWa({ post: p.id, draft, code, link });
      if (tab && !tab.closed) tab.location.replace(link);
      else message("Tab baru diblokir. Gunakan tautan Buka WhatsApp di bawah.");
      setDb(await api<Market>("read"));
    } catch (err) {
      try {
        if (tab && !tab.closed && tab.location.href === "about:blank")
          tab.close();
      } catch {}
      message(err instanceof Error ? err.message : "Kontak tidak tersedia.");
    } finally {
      setBusy(false);
    }
  };
  const item = post(id);
  const promo = ads.find(
    (d) =>
      d.state === "live" &&
      now > 0 &&
      when(d.ends) > now &&
      live.some((p) => p.id === d.post),
  );
  const featured = promo ? post(promo.post) : undefined;
  const keywords = q
    .trim()
    .toLocaleLowerCase("id-ID")
    .split(/\s+/)
    .filter(Boolean);
  const relevance = (p: Post) =>
    keywords.reduce(
      (sum, word) =>
        sum +
        (p.title.toLowerCase().includes(word)
          ? 5
          : p.category.toLowerCase().includes(word)
            ? 3
            : 1),
      0,
    );
  const list = live
    .filter(
      (p) =>
        p.kind === (page === "dicari" ? "cari" : "jual") &&
        keywords.every((word) =>
          [p.title, p.description, p.category, p.area, name(p.seller)]
            .join(" ")
            .toLowerCase()
            .includes(word),
        ) &&
        (!cat || p.category === cat) &&
        (!area || p.area === area) &&
        (!grade || grade === p.quality) &&
        (!floor || p.price >= +floor) &&
        (!ceiling || p.price <= +ceiling),
    )
    .sort((a, b) =>
      sort === "Relevansi"
        ? relevance(b) - relevance(a) || when(b.bumped) - when(a.bumped)
        : sort === "Kecamatan saya" && me?.area
          ? Number(b.area === me.area) - Number(a.area === me.area) ||
            when(b.bumped) - when(a.bumped)
          : sort === "Termurah"
            ? a.price - b.price
            : sort === "Termahal"
              ? b.price - a.price
              : when(b.bumped) - when(a.bumped),
    );
  const reset = () => {
    lastGrid.current = null;
    setLimit(8);
    search("");
    setCat("");
    locate("");
    setGrade("");
    min("");
    max("");
    setSort("Terbaru");
  };
  const salesOf = (key: string) => sales.filter((s) => s.seller === key);

  const selected = sales.find((s) => s.invite === id && s.buyer === me?.id);
  const seller = person(id);
  const own = !!me && item?.seller === me.id;
  let body: ReactNode = (
    <Panel>
      Halaman tidak ditemukan. <a href="#home">Kembali ke beranda</a>
    </Panel>
  );
  const wanted = page === "dicari";
  const catalog = page === "home" || wanted;
  const listings = live.filter(
    (p) => p.kind === "jual" && status(p) === "active",
  );
  const searchBar = (
    <form
      className="catalog-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (catalog) jumpToCatalog();
        else nav("home");
      }}
    >
      <button aria-label="Jalankan pencarian">
        <Search />
      </button>
      <input
        type="search"
        aria-label="Cari"
        placeholder={wanted ? "Cari permintaan" : "Cari barang, penjual…"}
        value={q}
        onChange={(e) => {
          lastGrid.current = null;
          setLimit(8);
          search(e.target.value);
        }}
      />
      <label className="location-choice">
        <MapPin />
        <span>{area || "Banyumas"}</span>
        <ChevronDown />
        <select
          aria-label="Lokasi pencarian"
          value={area}
          onChange={(e) => {
            lastGrid.current = null;
            locate(e.target.value);
            setLimit(8);
            if (!catalog) nav("home");
            else requestAnimationFrame(jumpToCatalog);
          }}
        >
          <option value="">Semua Banyumas</option>
          {options(areas)}
        </select>
      </label>
    </form>
  );
  if (catalog) {
    const promoted = !wanted && featured;
    const browsing = !q.trim() && !area && !cat && !floor && !ceiling && !grade;
    const showHero = !wanted && !promoted && !q.trim();

    const filters = [area, grade, floor || ceiling].filter(Boolean).length;
    body = (
      <>
        {showHero ? (
          <Hero rows={listings} />
        ) : (
          <h1 className="sr-only">
            {wanted ? "Permintaan" : "Barang preloved"} Banyumas
          </h1>
        )}
        {promoted && !q.trim() && (
          <section className="paid-banner">
            <img
              alt={promoted.title}
              src={photo(promo?.image || promoted.photos[0])}
            />
            <div>
              <small className="kicker">
                <Store /> DIPROMOSIKAN
              </small>
              <h2>{promoted.title}</h2>
              <p>
                {rupiah(promoted.price)} · {promoted.area}
              </p>
              <a href={"#barang/" + promoted.id}>
                Lihat barang <ArrowRight />
              </a>
            </div>
          </section>
        )}
        {wanted && (
          <div className="request-intro">
            <div>
              <h2>Dicari warga</h2>
              <p>Tawarkan barang yang Anda miliki atau ajukan permintaan.</p>
            </div>
            <button className="primary" onClick={() => requireLogin("cari")}>
              <Plus />
              Buat permintaan
            </button>
          </div>
        )}
        <Categories
          cat={cat}
          choose={(value) => {
            setCat(value);
            setLimit(8);
            requestAnimationFrame(jumpToCatalog);
          }}
        />
        <div id="catalog-head" className="catalog-head">
          <h2 className="catalog-count">
            {wanted ? (
              "Permintaan"
            ) : browsing && sort === "Terbaru" ? (
              <>
                Katalog<span className="latest"> terbaru</span>
              </>
            ) : (
              "Katalog"
            )}{" "}
            <span className="quantity" aria-live="polite">
              {list.length}
              <span className="count-unit">
                {wanted ? " permintaan" : " barang"}
              </span>
            </span>
          </h2>
          <div className="toolbar">
            <button
              onClick={() => act("read", {}, undefined, "Data diperbarui.")}
              className="icon-btn refresh"
              title="Muat ulang"
              aria-label="Muat ulang"
            >
              <RefreshCw size={16} />
            </button>
            <button
              className="filter-btn"
              aria-controls="filters"
              aria-expanded={filterOpen}
              onClick={() => showFilters(!filterOpen)}
            >
              <SlidersHorizontal />
              Filter{filters > 0 && <span className="counter">{filters}</span>}
            </button>
            <label className="sort-select">
              <ArrowDownUp />
              <select
                aria-label="Urutan"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {options([
                  "Terbaru",
                  "Relevansi",
                  ...(me?.area ? ["Kecamatan saya"] : []),
                  "Termurah",
                  "Termahal",
                ])}
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
        <section id="filters" className="filter-panel" hidden={!filterOpen}>
          <div className="filters">
            <label>
              Kecamatan
              <select
                aria-label="Kecamatan"
                value={area}
                onChange={(e) => locate(e.target.value)}
              >
                <option value="">Semua kecamatan</option>
                {options(areas)}
              </select>
            </label>
            <label>
              Kondisi
              <select
                aria-label="Kondisi"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
              >
                <option value="">Semua kondisi</option>
                {options(quality)}
              </select>
            </label>
            <label>
              Harga minimum
              <input
                type="number"
                min={0}
                placeholder="Rp 0"
                value={floor}
                onChange={(e) => min(e.target.value)}
              />
            </label>
            <label>
              Harga maksimum
              <input
                type="number"
                min={0}
                placeholder="Tanpa batas"
                value={ceiling}
                onChange={(e) => max(e.target.value)}
              />
            </label>
          </div>
          <div className="filter-actions">
            {floor && ceiling && +floor > +ceiling && (
              <small role="alert">Harga minimum melebihi harga maksimum.</small>
            )}
            <button onClick={reset}>Reset filter</button>
            <button className="primary" onClick={() => showFilters(false)}>
              Lihat hasil
            </button>
          </div>
        </section>
        {!filterOpen && !browsing && (
          <div className="active-filters">
            {q.trim() && (
              <button onClick={() => search("")}>
                “{q}” <X />
              </button>
            )}
            {cat && (
              <button onClick={() => setCat("")}>
                {cat}
                <X />
              </button>
            )}
            {area && (
              <button onClick={() => locate("")}>
                {area}
                <X />
              </button>
            )}
            {grade && (
              <button onClick={() => setGrade("")}>
                {grade}
                <X />
              </button>
            )}
            {(floor || ceiling) && (
              <button
                onClick={() => {
                  min("");
                  max("");
                }}
              >
                {rupiah(+floor)} – {ceiling ? rupiah(+ceiling) : "Tanpa batas"}
                <X />
              </button>
            )}
          </div>
        )}
        {grid(list.slice(0, limit))}
        {list.length > limit && (
          <button className="more-items" onClick={() => setLimit(limit + 8)}>
            Lihat lainnya <ChevronDown />
          </button>
        )}
        {!wanted && browsing && (
          <>
            <LocalShops rows={listings} members={members} sales={sales} />
            <HowItWorks />
          </>
        )}
      </>
    );
  } else if (page === "panduan") body = <HowItWorks guide />;
  else if (page === "favorit")
    body = (
      <>
        <h1>{me ? "Favorit saya" : "Favorit tamu di perangkat ini"}</h1>
        <p>
          {me
            ? "Tersimpan di akun Anda dan dapat dibuka dari perangkat lain."
            : "Favorit tamu disimpan di browser ini. Setelah masuk, Anda akan melihat favorit akun sendiri."}
        </p>
        {grid(
          saved
            .map((id) => post(id))
            .filter(
              (p): p is Post =>
                !!p &&
                ["active", "reserved", "sold"].includes(status(p)) &&
                !person(p.seller)?.suspended,
            ),
        )}
        {saved
          .filter((id) => !post(id))
          .map((id) => (
            <Panel key={id}>
              <p>Iklan ini sudah tidak tersedia.</p>
              <button onClick={() => fave(id)}>Hapus dari favorit</button>
            </Panel>
          ))}
      </>
    );
  else if (!me && !["toko", "barang"].includes(page)) {
    const next =
      page === "login" || page === "daftar"
        ? id === "admin"
          ? "admin"
          : id === "penjual"
            ? "milik"
            : id === "pembeli"
              ? "home"
              : back
        : page === "sandi"
          ? "profil"
          : path;
    body = <Access google={google} brand={config.brand} next={next} />;
  } else if (me && ["login", "daftar", "sandi"].includes(page)) {
    body = (
      <Panel>
        <h1>Anda sudah masuk</h1>
        <p>
          {me.name} ·{" "}
          {me.role === "owner"
            ? "Owner"
            : me.role === "admin"
              ? "Admin"
              : "Pembeli dan penjual"}
        </p>
        <div className="actions">
          <a href="#profil">Profil saya</a>
          <a href="#milik">Iklan saya</a>
          {staff && <a href="#admin">Admin</a>}
          <button onClick={logout}>Ganti akun</button>
        </div>
      </Panel>
    );
  } else if (page === "barang" && item) {
    const others = listings.filter((p) => p.id !== id);
    const shopRows = others.filter((p) => p.seller === item.seller).slice(0, 4);
    const similar = others
      .filter((p) => p.category === item.category && !shopRows.includes(p))
      .slice(0, 4);
    body = (
      <>
        <a
          className="go-back"
          href={item.kind === "jual" ? "#home" : "#dicari"}
        >
          <ArrowLeft />
          Kembali ke {item.kind === "jual" ? "katalog" : "permintaan"}
        </a>
        <div className="product-view">
          <Gallery item={item} key={id} />
          <Panel>
            <div className="line">
              <small>
                {statuses[status(item)]} · {item.category}
              </small>
              <div className="social-actions">
                <Share title={item.title} />
                {favorite(item)}
              </div>
            </div>
            <h1>{item.title}</h1>
            <h2>
              {rupiah(item.price)}{" "}
              {item.negotiable && <span className="nego">Bisa nego</span>}
            </h2>
            <p className="item-meta">
              <MapPin />
              {item.area} · {item.quality}
              {item.kind === "jual" && item.stock > 0
                ? " · Stok " + item.stock + " unit"
                : ""}
            </p>

            <a className="seller-link" href={"#toko/" + item.seller}>
              {person(item.seller) && <Avatar person={person(item.seller)!} />}
              <span>
                <small>
                  {item.kind === "jual" ? "Penjual" : "Pencari barang"}
                </small>
                {name(item.seller)}
                <Rating reviews={salesOf(item.seller).filter((s) => s.stars)} />
              </span>
              <ArrowUpRight />
            </a>
            {own ? (
              <div className="actions">
                <a href="#milik">Kelola iklan</a>
                {["pending", "active", "revision"].includes(item.status) && (
                  <a href={"#edit/" + id}>Edit produk</a>
                )}
              </div>
            ) : (
              status(item) === "active" && (
                <div className="contact-bar">
                  <a
                    href={item.kind === "jual" ? "#home" : "#dicari"}
                    aria-label="Kembali ke daftar barang"
                  >
                    <ArrowLeft />
                  </a>
                  <button
                    className="primary contact"
                    onClick={() => chat(item)}
                  >
                    <MessageCircle />
                    {me ? "Chat WhatsApp" : "Masuk untuk chat WhatsApp"}
                  </button>
                </div>
              )
            )}
            {!own &&
              item.photos.some((key) =>
                key.startsWith("https://images.unsplash.com/"),
              ) &&
              status(item) === "active" && (
                <small className="block mt-2">
                  Produk contoh. Jika nomor masih fiktif, WhatsApp akan meminta
                  Anda memilih penerima. Pesan tidak dikirim otomatis.
                </small>
              )}
            {wa?.post === item.id && (
              <div className="note">
                <Code
                  label="Kode kontak"
                  value={wa.code.slice(0, 8).toUpperCase()}
                />
                <p>
                  Kirim kode ini bersama pesan WhatsApp. Kode menghubungkan akun
                  Anda dengan iklan ini selama 7 hari. Simpan bukti transaksi
                  secara terpisah.
                </p>
                <details>
                  <summary>Lihat pesan</summary>
                  <p>{wa.draft}</p>
                </details>
                {wa.link.startsWith("https://wa.me/?") && (
                  <p>Nomor contoh. Pilih kontak uji Anda di WhatsApp.</p>
                )}
                <a target="_blank" rel="noopener noreferrer" href={wa.link}>
                  Buka WhatsApp →
                </a>
              </div>
            )}
            <h3>Deskripsi</h3>
            <p className="whitespace-pre-wrap">{item.description}</p>
            {!own && (
              <aside className="safety">
                <ShieldCheck />
                <div>
                  <strong>Tips bertemu di Banyumas</strong>
                  <small>
                    Pilih tempat umum dan cek barang sebelum membayar.{" "}
                    <a href="#panduan">Baca panduan</a>
                  </small>
                </div>
              </aside>
            )}
            {sales
              .filter((s) => s.post === id && s.stars)
              .map((s) => (
                <div className="note" key={s.id}>
                  <h3>Ulasan pembeli</h3>
                  <strong>
                    {"★".repeat(s.stars)} · {s.stars}/5
                  </strong>
                  <p>{s.review}</p>
                </div>
              ))}
            {!own && me && !me.verified_at && (
              <a href={"#profil/" + id}>Verifikasi WhatsApp untuk melapor →</a>
            )}
            {!own && me?.verified_at && (
              <ReportForm id={id} flags={db.flags} myId={me.id} act={act} />
            )}
            {!own && !me && (
              <button
                className="text-btn report-login"
                onClick={() => requireLogin(path)}
              >
                Masuk untuk melaporkan
              </button>
            )}
          </Panel>
        </div>
        {!!shopRows.length && (
          <section className="related">
            <div className="line">
              <h2>Lainnya dari {name(item.seller)}</h2>
              <a href={"#toko/" + item.seller}>
                Lihat toko <ArrowUpRight />
              </a>
            </div>
            {grid(shopRows)}
          </section>
        )}
        {!!similar.length && (
          <section className="related">
            <h2>Barang serupa</h2>
            {grid(similar)}
          </section>
        )}
      </>
    );
  } else if (page === "toko" && seller) {
    const shop = live.filter((p) => p.seller === id && p.kind === "jual");
    const sold = posts.filter(
      (p) => p.seller === id && status(p) === "sold" && p.kind === "jual",
    );
    const requests = live.filter((p) => p.seller === id && p.kind === "cari");
    const reviews = salesOf(id).filter((s) => s.stars);
    const tab = path.split("/")[2] || "barang";
    const tabs = [
      ["barang", "Barang", shop.length],
      ...(requests.length ? [["dicari", "Dicari", requests.length]] : []),
      ["terjual", "Terjual", sold.length],
      ["ulasan", "Ulasan", reviews.length],
    ];
    const showing =
      tab === "terjual" ? sold : tab === "dicari" ? requests : shop;
    const self = me?.id === id;

    body = (
      <>
        <Panel>
          <div className="seller-identity">
            <Avatar person={seller} />
            <div>
              <h1>{seller.name}</h1>
              <small>
                <MapPin size={15} />
                {seller.area || "Banyumas"} · {seller.followers} pengikut
              </small>
              <a href={"#toko/" + id + "/ulasan"}>
                <Rating reviews={reviews} />
              </a>
            </div>
          </div>
          {self && (
            <div className="line">
              <a href="#profil">Edit profil</a>
              <a className="primary" href="#jual">
                <Plus />
                Jual barang
              </a>
            </div>
          )}
          {!me && (
            <button className="primary" onClick={() => requireLogin(path)}>
              Masuk untuk mengikuti
            </button>
          )}
          {me && me.id !== id && (
            <div className="line">
              <button
                className={related(id, "follow") ? "" : "primary"}
                onClick={() => act("follow", { target: id })}
              >
                {related(id, "follow") ? "Berhenti mengikuti" : "Ikuti"}
              </button>
              <button onClick={() => act("block", { target: id })}>
                {related(id, "block") ? "Buka blokir" : "Blokir"}
              </button>
            </div>
          )}
        </Panel>
        <nav className="entry-tabs" aria-label="Etalase penjual">
          {tabs.map(([key, label, count]) => (
            <a
              key={key}
              aria-current={tab === key ? "page" : undefined}
              href={"#toko/" + id + "/" + key}
            >
              {label} <span>{count}</span>
            </a>
          ))}
        </nav>
        {tab === "ulasan" ? (
          reviews.length ? (
            <>
              <div className="rating-overview">
                <strong>{score(reviews)}</strong>
                <div>
                  <Rating reviews={reviews} />
                  <small>Dari pembeli yang mengonfirmasi transaksi</small>
                </div>
              </div>
              <div className="review-grid">{reviews.map(reviewCard)}</div>
            </>
          ) : (
            <div className="empty">
              <h3>Belum ada ulasan</h3>
              <p>Ulasan pembeli akan muncul setelah transaksi dikonfirmasi.</p>
            </div>
          )
        ) : showing.length ? (
          grid(showing)
        ) : (
          <div className="empty">
            <img alt="" width="132" src="/mascot/lying.png" />
            <h3>
              {tab === "terjual"
                ? "Belum ada barang terjual"
                : "Belum ada barang di sini"}
            </h3>
            {self ? (
              <a href="#jual">
                Pasang barang pertama <ArrowRight />
              </a>
            ) : (
              <a href="#home">
                Jelajahi katalog <ArrowRight />
              </a>
            )}
          </div>
        )}
      </>
    );
  } else if (me && page === "mengikuti") {
    const followed = relations.filter(
      (r) => r.kind === "follow" && person(r.target),
    );
    body = (
      <>
        <h1>Mengikuti</h1>
        <Panel>
          {followed.length ? (
            followed.map((f) => (
              <div key={f.target} className="line">
                <a href={"#toko/" + f.target}>{name(f.target)}</a>
                <button onClick={() => act("follow", { target: f.target })}>
                  Berhenti mengikuti
                </button>
              </div>
            ))
          ) : (
            <p>
              Buka profil penjual di <a href="#home">katalog</a>, lalu pilih
              Ikuti untuk melihat iklan terbarunya di sini.
            </p>
          )}
        </Panel>
        <h2>Iklan terbaru</h2>
        {grid(
          live.filter((p) => p.kind === "jual" && related(p.seller, "follow")),
        )}
      </>
    );
  } else if (me && page === "profil") {
    body = (
      <div className="profile-layout">
        <AccountCard person={me} {...accountProps} />
        <section className="profile-main">
          <div className="profile-heading">
            <h1>Profil saya</h1>
            <a href={"#toko/" + me.id}>
              Lihat profil publik <ArrowUpRight />
            </a>
          </div>
          <AccountStatus me={me} mine={mine} />
          <Panel>
            <h2>Informasi pribadi</h2>
            <p>
              Kelola identitas dan kontak untuk bertransaksi di {config.brand}.
            </p>
            <form
              onSubmit={submit((d) => {
                const phone = String(d.phone)
                  .replace(/[\s()-]/g, "")
                  .replace(/^(0|\+62)/, "62");
                if (
                  me.phone &&
                  phone !== me.phone &&
                  (me.verified_at || mine.length) &&
                  !confirm(
                    "Ganti nomor WhatsApp? Verifikasi akan diulang, iklan aktif ditinjau kembali, dan promosi terkait berhenti.",
                  )
                )
                  return;
                return act("profile", d, path);
              })}
            >
              <label>
                Nama tampilan
                <span className="input-icon">
                  <UserRound />
                  <input
                    name="name"
                    maxLength={60}
                    required
                    defaultValue={me.name}
                  />
                </span>
                <small>
                  Nama dapat diubah sekali dalam tujuh hari. Hindari nomor dan
                  sebutan admin.
                </small>
              </label>
              <label>
                Nomor WhatsApp
                <span className="input-icon">
                  <Phone />
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    defaultValue={me.phone ? "+" + me.phone : ""}
                    maxLength={24}
                    placeholder="08xxxxxxxxxx"
                  />
                </span>
                <small>
                  Gunakan 08… (10–13 digit) atau +628… tanpa angka 0 setelah
                  +62.
                </small>
              </label>
              <label>
                Kecamatan
                <span className="input-icon">
                  <MapPin />
                  <select name="area" defaultValue={me.area || ""} required>
                    <option value="">Pilih kecamatan</option>
                    {options(areas)}
                  </select>
                </span>
              </label>
              <div className="hint">
                <Info />
                <small>
                  Nama dan kecamatan tampil di profil publik. Nomor dapat
                  dilihat oleh anggota terverifikasi yang membuka chat dari
                  iklan Anda. Jika nomor berubah, Anda perlu verifikasi lagi dan
                  iklan aktif akan ditinjau ulang. Promosi terkait akan
                  berhenti.
                </small>
              </div>
              <div className="save-row">
                <button className="primary">
                  <Check />
                  Simpan profil
                </button>
              </div>
            </form>
          </Panel>
          {me.phone && (
            <Panel>
              <h2>Verifikasi WhatsApp</h2>
              {me.verified_at ? (
                <>
                  <p>Nomor +{me.phone} sudah terverifikasi.</p>
                  {(id === "jual" || id === "cari" || post(id)) && (
                    <a href={post(id) ? "#barang/" + id : "#" + id}>
                      Lanjutkan →
                    </a>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Satu nomor hanya bisa terhubung ke satu akun terverifikasi.
                    Kirim kode dari <strong>+{me.phone}</strong> ke WhatsApp
                    admin untuk mengaktifkan chat, iklan, dan laporan.
                  </p>
                  {!(config.verification_ready || config.promo_phone) ? (
                    <p>
                      WhatsApp admin belum tersedia.{" "}
                      {me.role === "owner" && (
                        <a href="#admin/pengaturan">Atur nomor layanan →</a>
                      )}
                    </p>
                  ) : db.challenge && Date.parse(db.challenge.expires) > now ? (
                    <>
                      <Code
                        label="Kode verifikasi"
                        value={db.challenge.token}
                      />
                      <p>
                        Berlaku sampai{" "}
                        {new Date(db.challenge.expires).toLocaleTimeString(
                          "id-ID",
                          { hour: "2-digit", minute: "2-digit" },
                        )}
                        . Hanya kirim ke admin +{db.challenge.destination}.
                        Jangan teruskan kode milik orang lain.
                      </p>
                      <div className="actions">
                        <a
                          className="primary"
                          target="_blank"
                          rel="noreferrer"
                          href={
                            "https://wa.me/" +
                            db.challenge.destination +
                            "?text=" +
                            encodeURIComponent(
                              "Saya ingin memverifikasi nomor pengirim ini untuk akun UnLoved saya (" +
                                me.name +
                                "). Kode verifikasi " +
                                db.challenge.token,
                            )
                          }
                        >
                          Kirim lewat WhatsApp ↗
                        </a>
                        <button onClick={() => act("read", {})}>
                          Cek status
                        </button>
                      </div>
                      <p>
                        Admin mencocokkan nomor pengirim secara manual. Status
                        akan diperbarui di sini.
                      </p>
                    </>
                  ) : (
                    <>
                      <button
                        className="primary"
                        onClick={() =>
                          act(
                            "request_phone",
                            {},
                            undefined,
                            "Kode siap dikirim ke admin.",
                          )
                        }
                      >
                        Buat kode verifikasi
                      </button>
                      <p>
                        Kode berlaku 20 menit. Maksimal tiga kode per 24 jam.
                      </p>
                    </>
                  )}
                  {me.role === "owner" && (
                    <p>
                      Untuk verifikasi sendiri, nomor profil Owner harus sama
                      dengan nomor layanan. Masukkan nomor dan kode di{" "}
                      <a href="#admin/pengguna">Pengguna</a>. Untuk nomor
                      berbeda, minta admin lain memeriksa pesan.
                    </p>
                  )}
                </>
              )}
            </Panel>
          )}
          <details className="relation-panel">
            <summary>
              <Users />
              Mengikuti dan blokir{" "}
              <span className="counter">{relations.length}</span>
            </summary>
            {relations.length === 0 && (
              <p>Anda belum mengikuti atau memblokir akun.</p>
            )}
            {relations.map((r) => (
              <div className="line" key={r.kind + r.target}>
                <a href={"#toko/" + r.target}>{name(r.target)}</a>
                <small>{r.kind === "block" ? "Diblokir" : "Diikuti"}</small>
              </div>
            ))}
          </details>
        </section>
      </div>
    );
  } else if (me && ["jual", "cari", "edit"].includes(page)) {
    const edit = page === "edit" && own ? item : undefined;
    const kind = edit?.kind || page;
    const wants = kind === "cari";
    const draftId = me.id + ":" + path;
    const defaults = edit || drafts[draftId];
    const persistDraft = (values?: Record<string, string>) => {
      const all = { ...drafts };
      if (values) {
        const fields = { ...values };
        delete fields.photos;
        all[draftId] = fields;
      } else delete all[draftId];
      storeDrafts(all);
      try {
        localStorage.setItem("ul-drafts-v2", JSON.stringify(all));
      } catch {
        if (values) message("Penyimpanan browser tidak tersedia.");
      }
    };
    body =
      page === "edit" &&
      (!edit || !["pending", "revision", "active"].includes(edit.status)) ? (
        <Panel>
          Iklan tidak dapat diedit. <a href="#milik">Kembali ke Iklan saya</a>
        </Panel>
      ) : !me.phone || !me.area || !me.verified_at ? (
        <Panel>
          <h2>Lengkapi profil dahulu</h2>
          <a href={"#profil/" + page}>
            Lengkapi kecamatan dan verifikasi WhatsApp →
          </a>
        </Panel>
      ) : (
        <Panel>
          <h1>
            {edit ? "Edit iklan" : wants ? "Buat permintaan" : "Jual barang"}
          </h1>
          <p>
            {wants
              ? "Ceritakan barang yang dicari dan batas anggaranmu."
              : "Tunjukkan kondisi barang dengan jelas agar pembeli tahu apa yang akan mereka dapatkan."}
          </p>
          <form
            id="listing"
            onSubmit={submit((d) =>
              run(
                async () => {
                  const photos = wants
                    ? []
                    : await resolvePhotos(
                        me.id,
                        slots.current ??
                          (edit?.photos || []).map((existing) => ({
                            existing,
                            src: photo(existing),
                          })),
                        edit?.photos || [],
                      );
                  await api(edit ? "edit" : "post", {
                    ...d,
                    kind,
                    photos,
                    id: edit?.id,
                    revision: edit?.revision,
                    negotiable: d.negotiable === "on",
                  });
                  persistDraft();
                },
                "milik",
                "Iklan disimpan. Lihat status di bawah.",
              ),
            )}
          >
            {!wants && (
              <PhotoEditor
                original={edit?.photos || []}
                onChange={(value) => (slots.current = value)}
              />
            )}
            <h3>Detail barang</h3>
            <label>
              Nama barang
              <input
                placeholder="Misalnya kamera analog 35 mm hitam"
                name="title"
                minLength={3}
                maxLength={100}
                defaultValue={defaults?.title}
                required
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Kategori
                <select name="category" defaultValue={defaults?.category}>
                  {options(cats)}
                </select>
              </label>
              <label>
                Kondisi
                <select name="quality" defaultValue={defaults?.quality}>
                  {options(quality)}
                </select>
              </label>
              <label>
                {wants ? "Anggaran" : "Harga per unit"} (Rp)
                <input
                  name="price"
                  placeholder="150000"
                  type="number"
                  min="1"
                  max="999999999999"
                  defaultValue={defaults?.price}
                  required
                />
              </label>
              <label>
                Kecamatan
                <select name="area" defaultValue={defaults?.area || me.area}>
                  {options(areas)}
                </select>
              </label>
            </div>
            {!wants && (
              <label>
                Stok tersedia
                <input
                  name="stock"
                  type="number"
                  required
                  min="1"
                  max="999"
                  defaultValue={defaults?.stock ?? 1}
                />
              </label>
            )}
            <label className="check">
              <input
                type="checkbox"
                name="negotiable"
                defaultChecked={!!defaults?.negotiable}
              />{" "}
              Dapat dinegosiasikan
            </label>
            <label>
              Deskripsi dan kekurangan
              <textarea
                name="description"
                placeholder={
                  wants
                    ? "Contoh barang, ukuran atau model, dan kondisi yang diinginkan."
                    : "Sebutkan ukuran, kelengkapan, bagian yang aus, dan fungsi yang masih berjalan."
                }
                required
                minLength={10}
                maxLength={800}
                defaultValue={defaults?.description}
              />
            </label>
            <small>
              Iklan pertama dan perubahan judul, deskripsi, kategori atau foto
              perlu ditinjau. Perubahan harga wajar, kondisi, nego dan lokasi
              tidak mengulang masa tayang.
            </small>
            <button className="primary">
              {edit ? "Simpan perubahan" : "Ajukan iklan"}
            </button>
          </form>
          {!edit && (
            <>
              <button
                onClick={() => {
                  persistDraft(
                    Object.fromEntries(
                      new FormData(
                        document.querySelector<HTMLFormElement>("#listing")!,
                      ),
                    ) as Record<string, string>,
                  );
                  message(
                    "Draf teks tersimpan di perangkat ini. Pilih ulang foto saat mengirim.",
                  );
                }}
              >
                Simpan draf teks
              </button>
              <small> Satu draf per jenis iklan di perangkat ini.</small>
            </>
          )}
        </Panel>
      );
  } else if (me && page === "milik") {
    body = (
      <>
        <div className="line">
          <h1>Iklan saya</h1>
          <a className="sub-link" href="#aktivitas/penjualan">
            Riwayat penjualan <ArrowUpRight />
          </a>
          <a className="primary compact" href="#jual">
            <Plus />
            Jual barang
          </a>
        </div>
        {["jual", "cari"].map((k) =>
          drafts[me.id + ":" + k] ? (
            <Panel key={k}>
              <a href={"#" + k}>
                Lanjutkan draf {k} · {drafts[me.id + ":" + k].title}
              </a>
            </Panel>
          ) : null,
        )}
        {!mine.length && (
          <div className="empty">
            <h3>Belum ada iklan.</h3>
            <p>
              Lengkapi profil, lalu pasang barang dengan 2–6 foto. Admin akan
              memeriksa pengajuan pertama Anda.
            </p>
            <a href={me.verified_at ? "#jual" : "#profil/jual"}>
              {me.verified_at ? "Pasang barang pertama" : "Verifikasi profil"}{" "}
              <ArrowRight />
            </a>
          </div>
        )}
        {mine.map((p) => {
          const key = p.id,
            st = status(p);
          const button = (op: string, label: string) => (
            <button onClick={() => act(op, { id: key })}>{label}</button>
          );
          return (
            <Panel key={key}>
              <div className="line">
                {postTitle(p)}
                <b>{statuses[st]}</b>
              </div>
              <p>
                {p.kind === "jual" ? "Stok " + p.stock + " unit · " : ""}
                {p.inquiries} kontak · Batas tayang {date(p.expires)}
              </p>
              {st === "active" && when(p.expires) - now <= 259200000 && (
                <p>Segera berakhir. Perpanjang setelah masa aktif berakhir.</p>
              )}
              {st === "pending" && (
                <p>
                  Menunggu pemeriksaan admin. Kami akan memberi tahu hasilnya di
                  Notifikasi.
                </p>
              )}
              {p.feedback && <p>Catatan admin · {p.feedback}</p>}
              <div className="actions manage-actions">
                {st === "expired" && button("renew", "Perpanjang gratis")}
                {["active", "revision", "pending", "reserved"].includes(st) && (
                  <a href={"#edit/" + key}>Edit produk</a>
                )}
                {st === "active" && (
                  <>
                    {now >= when(p.bumped) + 604800000 ? (
                      button("bump", "Naikkan")
                    ) : (
                      <small>
                        Dapat dinaikkan pada{" "}
                        {date(
                          new Date(when(p.bumped) + 604800000).toISOString(),
                        )}
                      </small>
                    )}
                    {button("reserve", "Pesan 24 jam")}
                  </>
                )}
                {st === "reserved" && button("release", "Lepas pesanan")}
                {[
                  "active",
                  "reserved",
                  "expired",
                  "pending",
                  "revision",
                ].includes(st) && (
                  <button
                    onClick={() => {
                      if (confirm("Arsipkan iklan ini?"))
                        act("archive", { id: key });
                    }}
                  >
                    Arsipkan
                  </button>
                )}
              </div>
              {st === "active" && (
                <details>
                  <summary>Ubah harga</summary>
                  <form
                    onSubmit={submit((d) =>
                      act("price", { id: key, price: d.price }),
                    )}
                  >
                    <input
                      name="price"
                      type="number"
                      required
                      min={1}
                      defaultValue={p.price}
                    />
                    <button>Simpan harga</button>
                  </form>
                </details>
              )}
              <SaleControls p={p} db={db} status={st} act={act} now={now} />
              {p.kind === "jual" && (
                <SellerPromo
                  db={db}
                  post={p}
                  available={st === "active"}
                  now={now}
                  send={sendPromo}
                />
              )}
            </Panel>
          );
        })}
      </>
    );
  } else if (me && page === "notifikasi") {
    body = (
      <>
        <div className="line">
          <h1>Notifikasi</h1>
          {unread.length > 0 && (
            <button
              onClick={() =>
                act(
                  "seen",
                  { ids: unread.map((n) => n.id) },
                  undefined,
                  "Semua notifikasi di halaman ini sudah dibaca.",
                )
              }
            >
              Tandai semua dibaca
            </button>
          )}
        </div>
        <p>{unread.length} belum dibaca · 50 pemberitahuan terakhir</p>
        {!db.notices.length && (
          <Panel>
            Belum ada notifikasi. <a href="#aktivitas">Lihat aktivitas</a>
          </Panel>
        )}
        {db.notices.map((n) => (
          <section
            className={"panel notice" + (n.seen ? "" : " unread")}
            key={n.id}
          >
            <small>
              {new Date(n.created).toLocaleString("id-ID", {
                timeZone: "Asia/Jakarta",
              })}{" "}
              WIB · {n.seen ? "Dibaca" : "Baru"}
            </small>
            <p>{n.title.replace(/^Kontak baru [0-9A-F]{8}/, "Kontak baru")}</p>
            <button
              onClick={() =>
                act(
                  "seen",
                  { ids: [n.id] },
                  n.title.startsWith("Laporan sudah")
                    ? "aktivitas/laporan"
                    : /^(Pembelian |Ulasan baru)/.test(n.title)
                      ? "aktivitas/penjualan"
                      : n.route,
                  "",
                )
              }
            >
              Buka →
            </button>
          </section>
        ))}
      </>
    );
  } else if (me && page === "aktivitas") {
    const cases = id === "laporan";
    const buying = id !== "penjualan" && !cases;
    const reminders = mine.filter(
      (p) =>
        ["pending", "revision", "expired"].includes(status(p)) ||
        (p.status === "active" && when(p.expires) - now <= 259200000),
    );
    body = (
      <>
        <div className="line">
          <h1>{cases ? "Laporan saya" : "Transaksi saya"}</h1>
          <button onClick={() => act("read", {})}>Muat ulang</button>
        </div>
        <nav className="entry-tabs" aria-label="Aktivitas">
          <a href="#aktivitas" aria-current={buying ? "page" : undefined}>
            Pembelian
          </a>
          <a
            href="#aktivitas/penjualan"
            aria-current={id === "penjualan" ? "page" : undefined}
          >
            Penjualan
          </a>
          <a
            href="#aktivitas/laporan"
            aria-current={cases ? "page" : undefined}
          >
            Laporan
          </a>
        </nav>
        {cases ? (
          <>
            {" "}
            <h2>Riwayat laporan</h2>
            {!db.flags.some((f) => f.reporter === me.id) && (
              <p>
                Belum ada laporan. Buka detail barang atau kontak masuk di Iklan
                saya untuk melaporkan masalah.
              </p>
            )}
            {db.flags
              .filter((f) => f.reporter === me.id)
              .map((f) => (
                <Panel key={f.id}>
                  <Code label="Laporan" value={f.ticket} />
                  {f.sale_reference && (
                    <small>Transaksi {f.sale_reference}</small>
                  )}
                  {post(f.post) ? (
                    postTitle(post(f.post)!)
                  ) : (
                    <h3>Iklan tidak tersedia</h3>
                  )}
                  <p>
                    {f.subject && (
                      <>
                        Dilaporkan · {name(f.subject)}
                        <br />
                      </>
                    )}
                    {f.reason} · {f.decision ? "Selesai" : "Ditinjau"}
                  </p>
                  {f.resolution && <p>Keputusan admin · {f.resolution}</p>}
                </Panel>
              ))}
          </>
        ) : !buying ? (
          <>
            {reminders.length > 0 && <h2>Pengingat</h2>}
            {reminders.map((p) => (
              <p key={p.id}>
                <a href="#milik">
                  {p.title} ·{" "}
                  {status(p) === "active" || status(p) === "reserved"
                    ? "Berakhir " + date(p.expires)
                    : statuses[status(p)]}
                </a>
              </p>
            ))}
            <h2>Penjualan saya</h2>
            {!sales.some((s) => s.seller === me.id) && (
              <p>Belum ada penjualan.</p>
            )}
            {sales
              .filter((s) => s.seller === me.id)
              .map((s) => (
                <Panel key={s.id}>
                  {receipt(s)}
                  {s.reference && (
                    <Code label="Transaksi" value={s.reference} />
                  )}
                  <p>
                    {date(s.created)} ·{" "}
                    {s.buyer ? name(s.buyer) : "Di luar situs"} ·{" "}
                    {s.stars
                      ? s.stars + "/5 · " + s.review
                      : s.answer === "confirmed"
                        ? "Dikonfirmasi"
                        : s.answer === "denied"
                          ? "Disangkal"
                          : !s.buyer
                            ? "Selesai"
                            : now >= when(s.created) + 604800000
                              ? "Undangan berakhir"
                              : "Menunggu konfirmasi"}
                  </p>
                  <a href="#milik">Kelola undangan</a>
                </Panel>
              ))}
          </>
        ) : (
          <>
            {" "}
            <h2>Kontak dan undangan</h2>
            {!contacts.some((c) => c.buyer === me.id) && (
              <p>
                Belum ada kontak atau undangan pembelian.{" "}
                <a href="#home">Lihat katalog</a>
              </p>
            )}
            {contacts
              .filter((c) => c.buyer === me.id)
              .map((c) => {
                const s = sales.find(
                  (s) => s.post === c.post && s.buyer === me.id,
                );
                return (
                  <Panel key={c.post}>
                    {s ? (
                      receipt(s)
                    ) : post(c.post) ? (
                      postTitle(post(c.post)!)
                    ) : (
                      <h3>Iklan tidak tersedia</h3>
                    )}
                    {!s && !c.code && (
                      <p>
                        Kode kedaluwarsa. Buka chat dari iklan untuk meminta
                        kode baru.
                      </p>
                    )}
                    {!s && c.code && (
                      <>
                        <Code
                          label="Kode kontak"
                          value={c.code.slice(0, 8).toUpperCase()}
                        />
                        <small>
                          Belum tercatat sebagai transaksi. Kirim kode ini
                          kepada pemilik iklan melalui WhatsApp. Berlaku sampai{" "}
                          {new Date(c.valid_until).toLocaleDateString("id-ID")}.
                        </small>
                      </>
                    )}
                    {s?.reference && (
                      <Code label="Transaksi" value={s.reference} />
                    )}
                    {s && (
                      <p>
                        {s.answer === "denied"
                          ? "Disangkal · diteruskan ke admin"
                          : s.answer === "confirmed"
                            ? "Pembelian dikonfirmasi"
                            : now >= when(s.created) + 604800000
                              ? "Tidak dikonfirmasi"
                              : "Menunggu konfirmasi Anda sampai " +
                                date(
                                  new Date(
                                    when(s.created) + 604800000,
                                  ).toISOString(),
                                )}
                      </p>
                    )}
                    {s && (
                      <a href={"#ulasan/" + s.invite}>
                        {s.stars
                          ? "Lihat ulasan"
                          : s.answer === "denied"
                            ? "Disangkal"
                            : now >= when(s.created) + 604800000
                              ? "Undangan berakhir"
                              : s.answer === "confirmed"
                                ? "Tulis ulasan"
                                : "Konfirmasi dan ulasan →"}
                      </a>
                    )}
                    <ReportForm
                      id={c.post}
                      flags={db.flags}
                      myId={me.id}
                      act={act}
                    />
                  </Panel>
                );
              })}
          </>
        )}
        {buying && relations.some((r) => r.kind === "follow") && (
          <>
            <h2>Terbaru dari penjual yang diikuti</h2>
            {grid(live.filter((x) => related(x.seller, "follow")))}
          </>
        )}
      </>
    );
  } else if (me && page === "ulasan") {
    const s = selected;
    body = (
      <Panel>
        <h1>Konfirmasi pembelian</h1>
        {s && receipt(s)}
        {s?.reference && <Code label="Transaksi" value={s.reference} />}
        {!s ? (
          <>
            <p>
              Undangan ini telah diganti atau ditujukan untuk akun lain. Masuk
              dengan akun yang menghubungi penjual.
            </p>
            <button onClick={logout}>Keluar dan ganti akun</button>
          </>
        ) : s.stars ? (
          <p>
            Ulasan sudah diterima. {s.stars}/5 · {s.review}
          </p>
        ) : s.answer === "denied" ? (
          "Sanggahan sudah diteruskan."
        ) : now > when(s.created) + 604800000 ? (
          "Undangan sudah berakhir."
        ) : (
          <>
            <p>Penjual · {name(s.seller)}</p>
            {s.answer === "confirmed" ? (
              <form
                onSubmit={submit((d) =>
                  act(
                    "review",
                    { ...d, invite: id },
                    "aktivitas",
                    "Terima kasih atas ulasan Anda.",
                  ),
                )}
              >
                <select name="stars" required defaultValue="">
                  <option value="">Beri bintang</option>
                  {options(["5", "4", "3", "2", "1"])}
                </select>
                <textarea
                  name="review"
                  required
                  maxLength={600}
                  placeholder="Bagaimana pengalaman Anda?"
                />
                <button>Kirim ulasan</button>
                <a href="#aktivitas">Lewati ulasan</a>
              </form>
            ) : (
              <div className="actions">
                <p>
                  Konfirmasi hanya setelah Anda menerima barang dan
                  menyelesaikan pembayaran. Pilih “Saya tidak membeli” untuk
                  mengirim sanggahan ke admin.
                </p>
                <button
                  className="primary"
                  onClick={() => act("confirm", { invite: id })}
                >
                  Barang sudah diterima
                </button>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "Sangkal pembelian ini dan teruskan laporan ke admin?",
                      )
                    )
                      act(
                        "deny",
                        { invite: id },
                        "aktivitas/laporan",
                        "Sanggahan diteruskan ke admin.",
                      );
                  }}
                >
                  Saya tidak membeli
                </button>
              </div>
            )}
          </>
        )}
      </Panel>
    );
  } else if (page === "admin")
    body = staff ? (
      <Dashboard db={db} act={act} section={id} sendPromo={sendPromo} />
    ) : (
      <Panel>
        Halaman ini khusus Admin atau Owner. Anda masuk sebagai {me?.name}.{" "}
        <button onClick={logout}>Ganti akun</button>
      </Panel>
    );
  return (
    <>
      <SiteHeader
        searchBar={searchBar}
        me={me}
        brand={config.brand}
        {...accountProps}
        reset={reset}
        go={requireLogin}
        login={() =>
          requireLogin(
            ["login", "daftar", "sandi"].includes(page) ? back : path,
          )
        }
      />
      <main className={"view-" + page.replace(/[^a-z]/gi, "")}>
        {msg && (
          <div className="alert" role="status">
            {msg}
            <button
              className="icon-btn"
              onClick={() => message("")}
              aria-label="Tutup"
            >
              <X />
            </button>
          </div>
        )}
        {busy && <div className="alert">Memproses…</div>}
        <fieldset disabled={busy} key={path}>
          {body}
        </fieldset>
      </main>
      <footer>
        <div>
          <a className="brand" href="#home" onClick={reset}>
            <Wordmark brand={config.brand} />
          </a>
          <p>Jual beli preloved di Banyumas, Jawa Tengah.</p>
        </div>
        <nav aria-label="Jelajah">
          <strong>Jelajah</strong>
          <a onClick={reset} href="#home">
            Beranda
          </a>
          <a onClick={reset} href="#dicari">
            Dicari warga
          </a>
          <a href="#favorit">Favorit</a>
        </nav>
        <nav aria-label="Akun dan bantuan">
          <strong>Akun & bantuan</strong>
          <a href="#panduan">Cara kerja</a>
          <a href="#milik">Iklan saya</a>
          <a href="#aktivitas">Transaksi & laporan</a>
          {staff && <a href="#admin">Admin</a>}
        </nav>
      </footer>
    </>
  );
}
