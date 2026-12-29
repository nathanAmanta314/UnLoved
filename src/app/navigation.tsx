/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { useEffect, useState, useRef } from "react";
import {
  Bell,
  Heart,
  House,
  Search,
  Plus,
  Package,
  Users,
  UserRound,
  ShoppingBag,
  Flag,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  LogOut,
  X,
  Expand,
  Menu,
  type LucideIcon,
} from "lucide-react";
import { photo, type Member, type Post } from "@/lib/market";

export function Avatar({ person }: { person: Member }) {
  const [failed, fail] = useState(false);
  return (
    <span className="avatar">
      {person.avatar && !failed ? (
        <img
          src={person.avatar}
          onError={() => fail(true)}
          referrerPolicy="no-referrer"
          alt=""
        />
      ) : (
        person.name
          .replace(/[^\p{L}\p{N}\s]/gu, "")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
type LinkItem = [string, string, LucideIcon, number?];
type AccountProps = {
  person: Member;
  page: string;
  logout: () => void;
  pending: number;
  reports: number;
  unread: number;
};
export function AccountLinks({
  person,
  page,
  logout,
  pending,
  reports,
  unread,
}: AccountProps) {
  const links: LinkItem[] = [
    ["profil", "Profil saya", UserRound],
    ["milik", "Iklan saya", Package],
    ["aktivitas", "Transaksi", ShoppingBag, pending],
    ["favorit", "Favorit", Heart],
    ["mengikuti", "Mengikuti", Users],
    ["notifikasi", "Notifikasi", Bell, unread],
  ];
  links.push(["aktivitas/laporan", "Laporan saya", Flag]);
  if (["admin", "owner"].includes(person.role))
    links.push(
      ["admin", "Admin", ShieldCheck],
      ["admin/laporan", "Laporan masuk", Flag, reports],
    );
  return (
    <nav className="account-links" aria-label="Menu akun">
      {links.map(([url, title, Icon, badge]) => (
        <a
          key={url}
          href={"#" + url}
          aria-current={page === url ? "page" : undefined}
        >
          <Icon />
          {title}
          {!!badge && <span className="counter">{badge}</span>}
        </a>
      ))}
      <button type="button" onClick={logout}>
        <LogOut />
        Keluar
      </button>
    </nav>
  );
}
type HeaderProps = Omit<AccountProps, "person"> & {
  savedCount: number;
  searchBar: React.ReactNode;
  me: Member | null;
  brand: string;
  reset: () => void;
  go: (page: string) => void;
  login: () => void;
};
export function Wordmark({ brand }: { brand: string }) {
  return (
    <>
      <Image src="/Logo-no-text.webp" width={44} height={44} alt="" />
      <span>
        {brand === "UnLoved" ? (
          <>
            Un<b>Loved</b>
          </>
        ) : (
          brand
        )}
      </span>
    </>
  );
}
export function SiteHeader({
  me,
  page,
  brand,
  reset,
  savedCount,
  searchBar,
  go,
  login,
  ...props
}: HeaderProps) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => {
      if (menu.current) menu.current.open = false;
    };
    const outside = (e: Event) => {
      if (!menu.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menu.current?.open) {
        close();
        menu.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", close);
    };
  }, []);
  const mark = (url: string) => (page === url ? "page" : undefined);
  const sell = () => go("jual");
  return (
    <>
      <header className="topbar">
        <div className="shell">
          <a
            className="brand"
            href="#home"
            aria-label={brand + " · Beranda"}
            onClick={() => {
              reset();
              window.scrollTo(0, 0);
            }}
          >
            <Wordmark brand={brand} />
          </a>
          {searchBar}
          <nav className="top-links" aria-label="Utama">
            <a href="#dicari" aria-current={mark("dicari")} onClick={reset}>
              Dicari
            </a>
            {me && (
              <a href="#milik" aria-current={mark("milik")}>
                Iklan saya
              </a>
            )}
          </nav>
          <div className="utilities">
            <a
              href="#favorit"
              className="icon-btn saved-link"
              aria-label={
                savedCount ? "Favorit, " + savedCount + " tersimpan" : "Favorit"
              }
              title="Favorit"
              aria-current={mark("favorit")}
            >
              <Heart />
              {savedCount > 0 && (
                <span aria-hidden="true">
                  {savedCount > 99 ? "99+" : savedCount}
                </span>
              )}
            </a>
            {me && (
              <a
                className="icon-btn"
                href="#notifikasi"
                aria-label={"Notifikasi, " + props.unread + " belum dibaca"}
                title="Notifikasi"
                aria-current={mark("notifikasi")}
              >
                <Bell />
                {props.unread > 0 && <span className="unread-dot" />}
              </a>
            )}
            <span className="separator" />
            {me ? (
              <details className="user-menu" ref={menu}>
                <summary aria-label="Menu akun" title={me.name}>
                  <Avatar person={me} />
                  <ChevronDown />
                  <Menu className="mobile-menu" />
                  {(props.pending > 0 || props.reports > 0) && (
                    <span className="unread-dot" />
                  )}
                </summary>
                <div
                  className="menu-list"
                  onClick={() => {
                    if (menu.current) menu.current.open = false;
                  }}
                >
                  <strong>{me.name}</strong>
                  <AccountLinks person={me} page={page} {...props} />
                </div>
              </details>
            ) : (
              <button className="login-btn" onClick={login}>
                Masuk
              </button>
            )}

            <button className="primary sell-btn" onClick={sell}>
              <Plus size={18} />
              {me ? "Jual" : "Jual barang"}
            </button>
          </div>
        </div>
      </header>
      <nav className="dock" aria-label="Navigasi ponsel">
        <a
          href="#home"
          onClick={() => {
            reset();
            window.scrollTo(0, 0);
          }}
          aria-current={mark("home")}
        >
          <House />
          Beranda
        </a>
        <a href="#dicari" onClick={reset} aria-current={mark("dicari")}>
          <Search />
          Dicari
        </a>
        <button onClick={sell} aria-label="Jual barang">
          <span>
            <Plus />
          </span>
          Jual
        </button>
        <a href="#milik" aria-current={mark("milik")}>
          <Package />
          Iklan saya
        </a>
        <a href="#profil" aria-current={mark("profil")}>
          <UserRound />
          Akun
        </a>
      </nav>
    </>
  );
}

export function AccountCard(props: AccountProps) {
  const { person } = props;
  return (
    <aside className="account-card">
      <div className="account-person">
        <Avatar person={person} />
        <div>
          <h3>{person.name}</h3>
          <small>
            {person.role === "owner"
              ? "Owner"
              : person.role === "admin"
                ? "Admin"
                : "Pembeli & penjual"}
            {person.area && <> · {person.area}</>}
          </small>
        </div>
        <button
          className="mobile-logout"
          onClick={props.logout}
          aria-label="Keluar"
          title="Keluar"
        >
          <LogOut />
        </button>
      </div>
      <AccountLinks {...props} />
    </aside>
  );
}

export function Gallery({ item }: { item: Post }) {
  const [index, select] = useState(0);
  const zoom = useRef<HTMLDialogElement>(null);
  const n = item.photos.length;
  const images = item.photos;
  const current = Math.min(index, Math.max(0, n - 1));
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const step = (direction: number) => select((current + n + direction) % n);
  const missing = unavailable.includes(images[current]);
  const failed = (key: string) =>
    setUnavailable((list) => (list.includes(key) ? list : [...list, key]));
  const controls = n > 1 && (
    <>
      <button
        className="gallery-prev"
        type="button"
        aria-label="Foto sebelumnya"
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        className="gallery-next"
        type="button"
        aria-label="Foto berikutnya"
        onClick={() => step(1)}
      >
        <ChevronRight />
      </button>
      <span className="image-count" aria-live="polite" aria-atomic="true">
        {current + 1} / {n}
      </span>
    </>
  );
  if (!n)
    return (
      <div className="gallery request-art">
        <img alt="Barang dicari" src="/mascot/megaphone.png" />
      </div>
    );
  return (
    <div
      className="gallery"
      role="group"
      aria-label="Galeri foto"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
      onTouchStart={(e) => {
        swiped.current = false;
        const touch = e.touches[0];
        start.current =
          n > 1 && e.touches.length === 1
            ? { x: touch.clientX, y: touch.clientY }
            : null;
      }}
      onTouchCancel={() => {
        start.current = null;
      }}
      onTouchEnd={(e) => {
        if (!start.current) return;
        const touch = e.changedTouches[0];
        const dx = touch.clientX - start.current.x;
        const dy = touch.clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          swiped.current = true;
          step(dx < 0 ? 1 : -1);
        }
      }}
      onClickCapture={(e) => {
        if (swiped.current && e.detail > 0) {
          e.preventDefault();
          e.stopPropagation();
        }
        swiped.current = false;
      }}
      onPointerDown={() => {
        swiped.current = false;
      }}
    >
      <div className="main-photo">
        {missing ? (
          <p className="photo-missing" role="status">
            Foto ini tidak dapat dimuat.
          </p>
        ) : (
          <button
            className="zoom"
            aria-label="Perbesar foto"
            onClick={() => zoom.current?.showModal()}
          >
            <img
              alt={item.title}
              src={photo(images[current])}
              onError={() => failed(images[current])}
            />
            <span>
              <Expand size={17} />
            </span>
          </button>
        )}
        {controls}
      </div>
      {n > 1 && (
        <div className="thumbnails">
          {images.map((key, i) => (
            <button
              onClick={() => select(i)}
              key={key}
              aria-label={"Foto " + (i + 1)}
              aria-pressed={current === i}
            >
              {unavailable.includes(key) ? (
                <span>Foto {i + 1}</span>
              ) : (
                <img alt="" src={photo(key)} onError={() => failed(key)} />
              )}
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={zoom}
        aria-label="Foto barang"
        className="lightbox"
        onClick={(e) => {
          if (e.target === zoom.current) zoom.current.close();
        }}
      >
        <button
          className="close"
          aria-label="Tutup foto"
          onClick={() => zoom.current?.close()}
        >
          <X />
        </button>
        {missing ? (
          <p className="note">Foto ini tidak dapat dimuat.</p>
        ) : (
          <img
            alt={item.title}
            src={photo(images[current])}
            onError={() => failed(images[current])}
          />
        )}
        {controls}
      </dialog>
    </div>
  );
}
