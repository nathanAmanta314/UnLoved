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
export const needsReview = (ad: Ad) =>
  ad.state === "stopped" && !!ad.claimed_at && !ad.paid_at && !ad.reviewed_at;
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
      {needsReview(ad) && (
        <p>
          <strong>Transfer perlu diperiksa.</strong> Promosi terhenti. Jangan
          transfer lagi. Hasil pemeriksaan akan muncul di sini.
        </p>
      )}
      {ad.reviewed_at && (
        <p>Pemeriksaan selesai pada {date(ad.reviewed_at)}.</p>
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
  const fits = Date.parse(post.expires) > now + days * 86400000 + 3600000;
  const ready = !!(config.payment_ready || config.bank) && !!db.me?.verified_at;
  return (
    <>
      {canApply &&
        !ready &&
        (db.me?.verified_at ? (
          <p>Rekening promosi belum diatur. Jangan transfer.</p>
        ) : (
          <a href="#profil">Verifikasi WhatsApp untuk promosi →</a>
        ))}
      {canApply && ready && (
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
              {ad.claimed_at ? (
                <p>
                  Menunggu pemeriksaan mutasi bank. Simpan bukti transfer dan
                  jangan bayar lagi.
                </p>
              ) : ad.due_at && Date.parse(ad.due_at) > now && ad.account_no ? (
                <>
                  <p>
                    Transfer tepat <strong>{rupiah(ad.total)}</strong> ke
                    rekening berikut sebelum{" "}
                    {new Date(ad.due_at).toLocaleString("id-ID")}.
                  </p>
                  <p>
                    <strong>
                      {ad.bank} · {ad.account_no}
                    </strong>
                    <br />
                    a.n. {ad.beneficiary}
                  </p>
                  <p>
                    Tulis {ref(ad)} di berita transfer. Abaikan permintaan
                    transfer ke rekening lain. Jangan unggah bukti transfer ke
                    katalog.
                  </p>
                  <button
                    className="primary"
                    onClick={() => {
                      if (
                        confirm(
                          "Sudah transfer sesuai tagihan ini? Admin akan memeriksa mutasi.",
                        )
                      )
                        void send("claim_payment", {
                          id: post.id,
                          target: ad.id,
                          due_at: ad.due_at,
                        });
                    }}
                  >
                    Saya sudah transfer
                  </button>
                </>
              ) : (
                <p>
                  {ad.due_at
                    ? "Tagihan kedaluwarsa. Hubungi admin jika sudah transfer."
                    : "Menunggu tagihan admin."}{" "}
                  Jangan transfer sebelum tagihan aktif.
                </p>
              )}
              {!ad.claimed_at && (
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
              )}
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
      void send(
        "publish",
        { ...data, ...Object.fromEntries(new FormData(e.currentTarget)) },
        imageFile(new FormData(e.currentTarget)),
      );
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
      {needsReview(ad) &&
        (db.me?.id === post.seller ? (
          <p>Perlu pemeriksaan pengelola lain.</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const note = new FormData(e.currentTarget).get("note");
              if (
                confirm(
                  "Sudah mencocokkan mutasi dan menyelesaikan tindak lanjut dengan penjual?",
                )
              )
                void send("review_stopped", { ...data, note });
            }}
          >
            <p>
              Cek mutasi {ad.bank} · {ad.account_no} · {ad.beneficiary} untuk
              laporan {new Date(ad.claimed_at!).toLocaleString("id-ID")}.
              Selesaikan tindak lanjut dengan penjual sebelum menutup kasus.
              Aplikasi tidak mengirim uang.
            </p>
            <label>
              Hasil untuk penjual, tanpa data rekening
              <textarea name="note" minLength={5} maxLength={300} required />
            </label>
            <button>Simpan hasil pemeriksaan</button>
          </form>
        ))}
      {ad.state === "pending" &&
        (db.me?.id === post.seller ? (
          <p>Perlu pemeriksaan pengelola lain.</p>
        ) : (
          <>
            {ad.claimed_at ? (
              <form onSubmit={publish}>
                <h3>Cocokkan mutasi bank</h3>
                <p>
                  {ad.bank} · {ad.account_no} · {ad.beneficiary}. Pastikan dana
                  masuk untuk promosi {ref(ad)}. Periksa catatan bank secara
                  langsung.
                </p>
                <label>
                  Nominal masuk (Rp)
                  <input type="number" name="received" min={1} required />
                </label>
                <label>
                  Referensi transaksi bank
                  <input
                    name="transfer_ref"
                    required
                    minLength={6}
                    maxLength={64}
                  />
                </label>
                {ad.design && <BannerFile required />}
                <button className="primary">Dana cocok, tayangkan</button>
              </form>
            ) : ad.due_at && Date.parse(ad.due_at) > now ? (
              <p>
                Menunggu transfer penjual. Batas waktu{" "}
                {new Date(ad.due_at).toLocaleString("id-ID")}.
              </p>
            ) : (
              <>
                <p>
                  Pastikan materi sesuai dan slot tersedia. Tagihan berlaku satu
                  jam.
                </p>
                <button
                  className="primary"
                  onClick={() => void send("issue_invoice", data)}
                >
                  Terbitkan tagihan
                </button>
              </>
            )}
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
