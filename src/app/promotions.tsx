/* eslint-disable @next/next/no-img-element */
import { useState, type FormEvent } from "react";
import { photo, rupiah, date, type Market, type Post } from "@/lib/market";

type Ad = Market["ads"][number];
export type SubmitAd = (
  op: string,
  data: Record<string, unknown>,
  file?: File,
) => Promise<void>;
function imageFile(form: FormData) {
  const value = form.get("image");
  return value instanceof File && value.size ? value : undefined;
}
function BannerFile({ required = false }: { required?: boolean }) {
  return (
    <label>
      Gambar banner {required ? "" : "(opsional)"}
      <input
        type="file"
        name="image"
        accept="image/jpeg,image/png,image/webp"
        required={required}
      />
      <small>
        Gunakan JPG, PNG atau WebP hingga 12 MB.{" "}
        {required
          ? "Unggah hasil desain yang disepakati."
          : "Kosongkan untuk memakai foto sampul."}
      </small>
    </label>
  );
}
function status(ad: Ad, now: number) {
  if (ad.state === "live" && Date.parse(ad.ends) <= now) return "Selesai";
  return (
    (
      {
        pending: "Menunggu pemeriksaan",
        live: "Sedang tayang",
        cancelled: "Dibatalkan",
        stopped: "Dihentikan",
        declined: "Ditolak",
      } as Record<string, string>
    )[ad.state] || ad.state
  );
}
const ref = (ad: Ad) => ad.id.slice(0, 8).toUpperCase();
function Info({ ad, now }: { ad: Ad; now: number }) {
  return (
    <>
      <h3>
        Promosi {ref(ad)} · {status(ad, now)}
      </h3>
      <p>
        {ad.days} hari · {rupiah(ad.total)}
        {ad.design ? " · Desain oleh admin" : ""}
        {ad.instagram ? " · Instagram" : ""}
      </p>
      {ad.paid_at && (
        <p>
          Pembayaran dikonfirmasi {date(ad.paid_at)}
          {ad.state === "live" ? " · Akhir tayang " + date(ad.ends) : ""}
        </p>
      )}
      {ad.note && <p>Catatan admin · {ad.note}</p>}
      {ad.ig_link && (
        <p>
          <a href={ad.ig_link} target="_blank" rel="noreferrer">
            Lihat publikasi Instagram ↗
          </a>
        </p>
      )}
    </>
  );
}
export function SellerPromo({
  post,
  db,
  now,
  available,
  send,
}: {
  post: Post;
  db: Market;
  now: number;
  available: boolean;
  send: SubmitAd;
}) {
  const [days, setDays] = useState(1),
    [design, setDesign] = useState(false),
    [ig, setIg] = useState(false);
  const { config } = db;
  const history = db.ads.filter((d) => d.post === post.id);
  const quote =
    days * config.rate +
    (design ? config.design_rate : 0) +
    (ig ? config.ig_rate : 0);
  const canApply =
    available &&
    !history.some(
      (a) =>
        a.state === "pending" ||
        (a.state === "live" && Date.parse(a.ends) > now),
    );
  const fits = Date.parse(post.expires) > now + days * 86400000;
  return (
    <>
      {canApply && (
        <details>
          <summary>Promosikan di banner</summary>
          <p>
            Banner di beranda · {rupiah(config.rate)} per hari. Admin memeriksa
            pembayaran dan materi sebelum tayang.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const file = imageFile(new FormData(e.currentTarget));
              void send(
                "promote",
                { id: post.id, days, design, instagram: ig, quote },
                file,
              );
            }}
          >
            <label>
              Durasi (hari)
              <select
                name="days"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                {[1, 3, 7].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="design"
                checked={design}
                onChange={(e) => setDesign(e.target.checked)}
              />
              Desain oleh admin · {rupiah(config.design_rate)}
            </label>
            {!design && <BannerFile />}
            {config.ig_rate > 0 && (
              <label className="check">
                <input
                  type="checkbox"
                  name="instagram"
                  checked={ig}
                  onChange={(e) => setIg(e.target.checked)}
                />
                Publikasi manual di Instagram · {rupiah(config.ig_rate)}
              </label>
            )}
            <strong>Total {rupiah(quote)}</strong>
            {!fits && (
              <p>
                Durasi ini melebihi masa aktif iklan. Pilih durasi lebih singkat
                atau perpanjang setelah berakhir.
              </p>
            )}
            <button disabled={!fits} className="primary">
              Ajukan promosi
            </button>
          </form>
        </details>
      )}
      {history.map((ad) => (
        <div className="note mt-3" key={ad.id}>
          <Info ad={ad} now={now} />
          {ad.state === "pending" && (
            <>
              {config.promo_phone ? (
                <a
                  href={
                    "https://wa.me/" +
                    config.promo_phone +
                    "?text=" +
                    encodeURIComponent(
                      "Halo Admin " +
                        config.brand +
                        ", saya ingin mengonfirmasi ketersediaan slot dan pembayaran promosi " +
                        ref(ad) +
                        " untuk " +
                        post.title +
                        " selama " +
                        ad.days +
                        " hari. Total " +
                        rupiah(ad.total) +
                        ".",
                    )
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Koordinasi pembayaran di WhatsApp ↗
                </a>
              ) : (
                <p>
                  Kontak promosi belum diatur Owner. Tunggu konfirmasi pengelola
                  sebelum membayar.
                </p>
              )}
              <p>Pastikan slot tersedia sebelum melakukan pembayaran.</p>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Batalkan pengajuan ini? Jika sudah membayar, hubungi admin dahulu.",
                    )
                  )
                    void send("cancel_promo", { id: post.id, target: ad.id });
                }}
              >
                Batalkan pengajuan
              </button>
            </>
          )}
        </div>
      ))}
    </>
  );
}

export function AdminPromo({
  db,
  ad,
  send,
}: {
  db: Market;
  ad: Ad;
  send: SubmitAd;
}) {
  const post = db.posts.find((p) => p.id === ad.post);
  const now = new Date().getTime();
  if (!post) return null;
  const data = { id: post.id, target: ad.id };
  const publish = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      confirm("Dana sudah masuk, materi sudah sesuai, dan banner siap tayang?")
    )
      void send("publish", data, imageFile(new FormData(e.currentTarget)));
  };
  return (
    <section className="panel">
      <div className="line">
        <a href={"#barang/" + post.id}>{post.title}</a>
        <a href={"#toko/" + post.seller}>
          {db.members.find((m) => m.id === post.seller)?.name}
        </a>
      </div>
      <Info ad={ad} now={now} />
      <a
        href={photo(ad.image || post.photos[0])}
        target="_blank"
        rel="noreferrer"
      >
        <img
          className="max-h-44 rounded-xl"
          src={photo(ad.image || post.photos[0])}
          alt={
            ad.design && !ad.image
              ? "Foto produk untuk desain"
              : "Pratinjau banner"
          }
        />
      </a>
      {ad.state === "pending" &&
        (db.me?.id === post.seller ? (
          <p>Perlu pemeriksaan pengelola lain.</p>
        ) : (
          <>
            <form onSubmit={publish}>
              {ad.design && <BannerFile required />}
              <button className="primary">Dana cocok, tayangkan</button>
            </form>
            <details>
              <summary>Tolak pengajuan</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send("decline", {
                    ...data,
                    note: new FormData(e.currentTarget).get("note"),
                  });
                }}
              >
                <label>
                  Alasan untuk penjual
                  <textarea
                    name="note"
                    minLength={5}
                    maxLength={300}
                    required
                  />
                </label>
                <button>Tolak promosi</button>
              </form>
            </details>
          </>
        ))}
      {ad.instagram && ad.state === "live" && Date.parse(ad.ends) > now && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send("record_ig", {
              ...data,
              link: new FormData(e.currentTarget).get("link"),
            });
          }}
        >
          <label>
            Tautan setelah publikasi manual di Instagram
            <input
              name="link"
              defaultValue={ad.ig_link || ""}
              type="url"
              required
              placeholder="https://www.instagram.com/p/…"
            />
          </label>
          <button>Simpan tautan publikasi</button>
        </form>
      )}
    </section>
  );
}
