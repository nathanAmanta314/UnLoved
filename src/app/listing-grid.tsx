/* eslint-disable @next/next/no-img-element */
import { useState, type ReactNode } from "react";
import { ArrowRight, MapPin, Package } from "lucide-react";
import { type Post, photo, rupiah, statuses } from "@/lib/market";
import { isExample } from "@/lib/catalog";

function Cover({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="photo-missing">Foto belum tersedia</span>;
  return (
    <img
      alt=""
      loading="lazy"
      src={src}
      ref={(node) => {
        // A broken server-rendered image can finish loading before hydration.
        if (node?.complete && !node.naturalWidth) setFailed(true);
      }}
      onError={() => setFailed(true)}
    />
  );
}

export function ListingGrid({
  rows,
  remember,
  name,
  status,
  favorite,
  emptyTitle,
  emptyArt,
  emptyTip,
  onReset,
  emptyLink,
}: {
  rows: Post[];
  remember: () => void;
  name: (id: string) => string;
  status: (p: Post) => string;
  favorite: (p: Post) => ReactNode;
  emptyTitle: string;
  emptyArt: "search" | "lying" | "megaphone";
  emptyTip?: string;
  onReset?: () => void;
  emptyLink?: { href: string; title: string };
}) {
  return rows.length ? (
    <div className="products">
      {rows.map((p) => (
        <article key={p.id} className="card">
          <a
            href={"#barang/" + p.id}
            onClick={(e) => {
              if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                remember();
              }
            }}
          >
            <div className={"card-photo" + (!p.photos.length ? " wanted" : "")}>
              <Cover key={p.photos[0]} src={photo(p.photos[0])} />
              {isExample(p) ? (
                <span className="stock-badge">Contoh</span>
              ) : status(p) !== "active" ? (
                <span className="stock-badge">{statuses[status(p)]}</span>
              ) : (
                <span className="condition">{p.quality}</span>
              )}
            </div>
            <div className="info">
              <strong>
                {p.price === 0 ? "Gratis" : rupiah(p.price)}
                {p.negotiable && !!p.price && p.kind === "jual" && (
                  <em>Nego</em>
                )}
              </strong>
              <h3>{p.title}</h3>
              <small>
                <span className="place">
                  <MapPin /> {p.area}
                </span>
                {(isExample(p) || status(p) !== "active") && (
                  <span>{p.quality}</span>
                )}
                {p.kind === "jual" && p.stock > 1 && (
                  <span className="place">
                    <Package />
                    {p.stock} unit
                  </span>
                )}
              </small>
              {p.kind === "cari" && <small>Dicari oleh {name(p.seller)}</small>}
            </div>
          </a>
          {favorite(p)}
        </article>
      ))}
    </div>
  ) : (
    <div className="empty catalog-empty">
      <img
        src={"/mascot/" + (onReset ? "search" : emptyArt) + ".png"}
        width={148}
        height={148}
        alt=""
      />
      <h3>{emptyTitle}</h3>
      {emptyTip && <p>{emptyTip}</p>}
      {onReset ? (
        <div className="empty-actions">
          <button onClick={onReset}>Reset filter</button>
          {emptyLink && <a href={emptyLink.href}>{emptyLink.title}</a>}
        </div>
      ) : (
        <a href={emptyLink?.href || "#home"}>
          {emptyLink?.title || "Jelajahi katalog"} <ArrowRight />
        </a>
      )}
    </div>
  );
}
