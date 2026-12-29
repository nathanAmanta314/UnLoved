/* eslint-disable @next/next/no-img-element */
import { Code } from "./flow";
import { AdminPromo, needsReview, type SubmitAd } from "./promotions";
import { RefreshCw, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { photo, rupiah, type Market } from "@/lib/market";
export default function Dashboard({
  db,
  act,
  section,
  sendPromo,
}: {
  db: Market;
  section?: string;
  sendPromo: SubmitAd;
  act: (op: string, payload: Record<string, unknown>) => void;
}) {
  const { me, members, posts, flags, ads, sales, config } = db;
  const owner = me?.role === "owner";
  const tabs = [
    "Ringkasan",
    "Moderasi",
    "Laporan",
    "Pengguna",
    "Transaksi",
    "Promosi",
    ...(owner ? ["Pengaturan"] : []),
  ];
  const tab = tabs.find((t) => t.toLowerCase() === section) || "Ringkasan";
  const queue = posts.filter((p) => p.status === "pending");
  const open = flags.filter((f) => !f.decision);
  const [view, changeView] = useState("Terbuka");
  const [search, setSearch] = useState("");
  const [keyword, filter] = useState("");
  const query = keyword.toLocaleLowerCase("id-ID").trim();
  const has = (...values: (string | undefined | null)[]) =>
    values.join(" ").toLocaleLowerCase("id-ID").includes(query);
  const who = (id: string) =>
    members.find((m) => m.id === id)?.name || "Tidak tersedia";
  const shown = flags
    .filter(
      (f) =>
        view === "Semua" || (view === "Terbuka" ? !f.decision : !!f.decision),
    )
    .filter((f) => {
      const p = posts.find((x) => x.id === f.post);
      return [
        f.ticket,
        f.sale_reference,
        f.reason,
        f.post,
        f.subject ? who(f.subject) : "",
        p?.title,
        p ? who(p.seller) : "",
        who(f.reporter),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase());
    });
  const stats = [
    [
      "Penjual aktif",
      new Set(
        posts
          .filter((p) => p.kind === "jual" && p.display === "active")
          .map((p) => p.seller),
      ).size,
    ],
    ["Menunggu", queue.length],
    ["Kasus baru", open.length],
    ["Unit terjual", sales.reduce((sum, v) => sum + v.quantity, 0)],
    ["Dikonfirmasi", sales.filter((s) => s.answer === "confirmed").length],
    [
      "Promosi dibayar",
      rupiah(ads.reduce((s, d) => s + (d.paid_at ? d.total : 0), 0)),
    ],
  ];
  return (
    <>
      <div className="admin-heading">
        <h1>Pengelolaan</h1>
        <button
          className="icon-btn"
          aria-label="Muat ulang"
          title="Muat ulang"
          onClick={() => act("read", {})}
        >
          <RefreshCw />
        </button>
      </div>
      <nav className="admin-tabs" aria-label="Pengelolaan">
        {tabs.map((t) => (
          <button
            key={t}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => {
              location.hash =
                t === "Ringkasan" ? "admin" : "admin/" + t.toLowerCase();
            }}
          >
            {t}
            {t === "Laporan" && open.length > 0 && (
              <span className="counter">{open.length}</span>
            )}
            {t === "Moderasi" && queue.length > 0 && (
              <span className="counter">{queue.length}</span>
            )}
          </button>
        ))}
      </nav>
      {owner &&
        tab === "Ringkasan" &&
        (!config.promo_phone || !config.bank) && (
          <div className="note">
            <h3>Lengkapi pengaturan layanan</h3>
            {!config.promo_phone && (
              <p>
                Anggota perlu nomor WhatsApp admin untuk memverifikasi akun
                sebelum chat dan memasang iklan.
              </p>
            )}
            {!config.bank && (
              <p>Tambahkan rekening penerima untuk membuka pengajuan banner.</p>
            )}
            <a href="#admin/pengaturan">Buka pengaturan →</a>
          </div>
        )}
      {tab === "Ringkasan" && (
        <div className="dashboard-grid">
          {stats.map(([k, v]) => (
            <div className="panel metric" key={k}>
              <span>{k}</span>
              <h2>{v}</h2>
              {k === "Kasus baru" && (
                <a
                  href="#admin/laporan"
                  title="Periksa laporan"
                  aria-label="Periksa laporan"
                >
                  <ArrowUpRight />
                </a>
              )}
              {k === "Menunggu" && (
                <a
                  href="#admin/moderasi"
                  title="Periksa pengajuan"
                  aria-label="Periksa pengajuan"
                >
                  <ArrowUpRight />
                </a>
              )}
            </div>
          ))}
          {db.stats && (
            <section className="panel targets">
              <h3>Target 30 hari terakhir</h3>
              <div>
                <span>Penjual dengan iklan aktif atau terjual</span>
                <strong>{db.stats.sellers} / 100</strong>
              </div>
              <progress
                value={db.stats.sellers}
                max={100}
                aria-label="Target penjual"
              />
              <div>
                <span>Transaksi terkonfirmasi</span>
                <strong>{db.stats.confirmed} / 11</strong>
              </div>
              <progress
                value={db.stats.confirmed}
                max={11}
                aria-label="Target transaksi"
              />
              <small>
                Termasuk aktivitas akun uji dan konfirmasi pembeli setelah
                transaksi.
              </small>
            </section>
          )}
        </div>
      )}
      {tab === "Moderasi" && (
        <>
          <h2>Antrean verifikasi</h2>
          <p>
            Periksa pengajuan pertama, perubahan detail, dan iklan yang ditandai
            otomatis. Penjual akan menerima notifikasi keputusan.
          </p>
        </>
      )}
      {tab === "Moderasi" &&
        (queue.length ? (
          queue.map((p) => (
            <section className="panel" key={p.id}>
              <h3>
                {p.title} · {rupiah(p.price)}
              </h3>
              <p>
                <a href={"#toko/" + p.seller}>{who(p.seller)}</a> ·{" "}
                {p.kind === "jual" ? "Penjualan" : "Permintaan"} · {p.category}{" "}
                · {p.photos.length} foto ·{" "}
                {members.find((m) => m.id === p.seller)?.approved
                  ? "Penjual pernah disetujui"
                  : "Pengajuan awal / nomor berubah"}
              </p>
              <p>
                {p.area} · {p.quality} · {p.description}
              </p>
              <div className="actions">
                {p.photos.map((img) => (
                  <a
                    key={img}
                    href={photo(img)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      alt="Periksa foto"
                      className="thumb"
                      src={photo(img)}
                    />
                  </a>
                ))}
              </div>
              <small>
                Periksa kesesuaian foto, kondisi, lokasi, harga, dan potensi
                spam.
              </small>
              <div className="actions">
                <button
                  disabled={p.seller === me?.id}
                  onClick={() =>
                    act("approve", { id: p.id, revision: p.revision })
                  }
                >
                  Setujui
                </button>
                <button
                  disabled={p.seller === me?.id}
                  onClick={() => {
                    const reason = prompt("Alasan revisi (minimal 5 karakter)");
                    if (reason)
                      act("revise", { id: p.id, revision: p.revision, reason });
                  }}
                >
                  Minta revisi
                </button>
              </div>
            </section>
          ))
        ) : (
          <p>Antrean kosong.</p>
        ))}
      {tab === "Moderasi" && (
        <>
          <h2>Iklan tayang</h2>
          <input
            type="search"
            aria-label="Cari iklan tayang"
            placeholder="Cari barang atau penjual"
            value={keyword}
            onChange={(e) => filter(e.target.value)}
          />
          {posts
            .filter(
              (p) =>
                ["active", "reserved"].includes(p.display) &&
                has(p.title, who(p.seller)),
            )
            .map((p) => (
              <section className="audit-row" key={p.id}>
                <img className="thumb" alt="" src={photo(p.photos[0])} />
                <div>
                  <a href={"#barang/" + p.id}>{p.title}</a>
                  <small>
                    {who(p.seller)} · {p.area} · {rupiah(p.price)}
                  </small>
                </div>
                {p.seller === me?.id ? (
                  <small>Perlu admin lain</small>
                ) : (
                  <button
                    onClick={() => {
                      const reason = prompt(
                        "Iklan akan berhenti tayang. Tulis alasan revisi untuk penjual (minimal 5 karakter).",
                      );
                      if (reason?.trim())
                        act("revise", {
                          id: p.id,
                          revision: p.revision,
                          reason,
                        });
                    }}
                  >
                    Minta revisi
                  </button>
                )}
              </section>
            ))}
        </>
      )}
      {tab === "Transaksi" && (
        <>
          <h2>Riwayat transaksi</h2>
          <p>
            Konfirmasi pembeli dicatat di UnLoved. Pembayaran dilakukan langsung
            antara pembeli dan penjual.
          </p>
          <input
            type="search"
            aria-label="Cari transaksi"
            placeholder="Cari nomor UL, produk, atau penjual"
            value={keyword}
            onChange={(e) => filter(e.target.value)}
          />
          {!sales.some((t) =>
            has(t.reference, t.snapshot.title, who(t.seller)),
          ) && <p>Belum ada transaksi yang sesuai.</p>}
          {sales
            .filter((t) => has(t.reference, t.snapshot.title, who(t.seller)))
            .map((t) => (
              <section key={t.id} className="audit-row">
                <img
                  className="thumb"
                  alt=""
                  src={photo(t.snapshot.photo || undefined)}
                />
                <div>
                  <a href={"#barang/" + t.post}>{t.snapshot.title}</a>
                  <small>
                    {who(t.seller)} · {t.quantity} unit ·{" "}
                    {new Date(t.created).toLocaleDateString("id-ID", {
                      timeZone: "Asia/Jakarta",
                    })}
                  </small>
                  {t.reference && (
                    <Code label="Transaksi" value={t.reference} />
                  )}
                </div>
                <span>
                  {t.answer === "confirmed"
                    ? "Dikonfirmasi"
                    : t.answer === "denied"
                      ? "Disangkal"
                      : "Belum dikonfirmasi"}
                  {t.stars && " · " + t.stars + "/5"}
                </span>
              </section>
            ))}
        </>
      )}
      {tab === "Laporan" && (
        <>
          <h2>Pusat laporan</h2>
          <p>
            {open.length} laporan terbuka · {flags.length - open.length}{" "}
            selesai. Diperbarui setiap 30 detik saat halaman aktif.
          </p>
          <div className="actions">
            {["Terbuka", "Selesai", "Semua"].map((k) => (
              <button
                key={k}
                aria-pressed={view === k}
                className={view === k ? "primary" : ""}
                onClick={() => changeView(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Cari laporan"
            placeholder="Nomor LP, transaksi UL, barang, akun atau alasan"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {!shown.length && (
            <p>
              Tidak ada laporan yang cocok. Pilih Semua untuk melihat riwayat.
            </p>
          )}
          {shown.map((flag) => {
            const id = flag.post;
            const p = posts.find((p) => p.id === id);
            const subject = members.find((m) => m.id === flag.subject);
            return (
              <section className="panel mt-4" key={flag.id}>
                <Code label="Laporan" value={flag.ticket} />
                {flag.sale_reference && (
                  <p>
                    Transaksi {flag.sale_reference} ·{" "}
                    {sales.find((s) => s.reference === flag.sale_reference)
                      ?.answer === "denied"
                      ? "Disangkal"
                      : "Terkait laporan"}
                  </p>
                )}
                {p ? (
                  <div className="line">
                    <img className="thumb" src={photo(p.photos[0])} alt="" />
                    <div className="grow">
                      <a href={"#barang/" + id}>{p.title}</a>
                      <p>
                        Penjual · {who(p.seller)} · {rupiah(p.price)} · {p.area}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p>Iklan {id}</p>
                )}
                {subject && (
                  <div className="line">
                    <p>
                      Terlapor ·{" "}
                      <a href={"#toko/" + subject.id}>{subject.name}</a> ·{" "}
                      {subject.id === p?.seller
                        ? "Pemilik iklan"
                        : "Kontak pembeli"}
                    </p>
                    {subject.role === "member" &&
                      subject.id !== me?.id &&
                      flag.reporter !== me?.id &&
                      p?.seller !== me?.id &&
                      !flag.decision && (
                        <button
                          onClick={() => {
                            if (
                              confirm("Ubah akses akun " + subject.name + "?")
                            )
                              act(subject.suspended ? "restore" : "suspend", {
                                target: subject.id,
                              });
                          }}
                        >
                          {subject.suspended
                            ? "Pulihkan akun"
                            : "Tangguhkan akun"}
                        </button>
                      )}
                  </div>
                )}

                <div className="note" key={flag.id}>
                  <small>
                    {new Date(flag.created).toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                    })}{" "}
                    WIB · Pelapor {who(flag.reporter)}
                  </small>
                  <p className="whitespace-pre-wrap">{flag.reason}</p>
                  {flag.decision && (
                    <>
                      <strong>
                        {flag.decision === "hide" ? "Disembunyikan" : "Ditutup"}{" "}
                        · {who(flag.moderator || "")}
                      </strong>
                      <p>{flag.resolution}</p>
                    </>
                  )}
                </div>
                {!flag.decision &&
                  view !== "Selesai" &&
                  (p?.seller === me?.id ||
                  flag.reporter === me?.id ||
                  flag.subject === me?.id ? (
                    <p>Perlu ditangani pengelola lain.</p>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        const action = String(data.get("decision"));
                        if (confirm("Simpan keputusan untuk laporan ini?"))
                          act(action, {
                            id,
                            flag: flag.id,
                            resolution: String(data.get("resolution")),
                          });
                      }}
                    >
                      <label>
                        Tindakan
                        <select name="decision">
                          <option value="dismiss">
                            Tutup tanpa menyembunyikan
                          </option>
                          {p?.status !== "sold" &&
                            flag.subject === p?.seller && (
                              <option value="hide">Sembunyikan iklan</option>
                            )}
                        </select>
                      </label>
                      <label>
                        Catatan untuk pelapor
                        <textarea
                          required
                          minLength={5}
                          maxLength={300}
                          name="resolution"
                          placeholder="Jelaskan hasil pemeriksaan tanpa membagikan data pribadi."
                        />
                      </label>
                      <button className="primary">Proses 1 laporan</button>
                    </form>
                  ))}
              </section>
            );
          })}
        </>
      )}
      {tab === "Pengguna" && (
        <>
          <h2>Pengguna dan akses</h2>
          <p>
            Anggota dapat membeli dan menjual. Hanya Owner yang dapat mengangkat
            admin. Cocokkan ID akun terlebih dahulu.
          </p>
          <form
            className="panel"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "verify_phone",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <h3>Verifikasi WhatsApp</h3>
            <p>
              Buka info kontak pengirim di WhatsApp admin. Salin nomor pengirim
              langsung dari sana dan kode dari pesan terbaru. Abaikan pesan
              terusan, tangkapan layar, atau nomor yang ditulis dalam pesan.
            </p>
            <label>
              Nomor pengirim
              <input
                name="phone"
                required
                type="tel"
                maxLength={24}
                placeholder="08… atau +628…"
              />
            </label>
            <label>
              Kode verifikasi WhatsApp
              <input
                name="token"
                required
                minLength={16}
                maxLength={16}
                pattern="[A-Fa-f0-9]{16}"
                placeholder="16 karakter dari pesan"
              />
            </label>
            <button className="primary">Verifikasi pengirim</button>
          </form>
          <input
            type="search"
            placeholder="Cari nama atau ID akun"
            aria-label="Cari pengguna"
            value={keyword}
            onChange={(e) => filter(e.target.value)}
          />
        </>
      )}
      {tab === "Pengguna" &&
        members
          .filter((m) => has(m.name, m.id))
          .map((m) => (
            <section className="panel" key={m.id}>
              <h3>
                {m.name} ·{" "}
                {m.role === "owner"
                  ? "Owner"
                  : m.role === "admin"
                    ? "Admin"
                    : "Anggota"}
                {m.suspended ? " · Ditangguhkan" : ""}
              </h3>
              <p>
                {m.area || "Kecamatan belum diisi"} ·{" "}
                {m.approved ? "Iklan disetujui" : "Belum ada persetujuan"} ·{" "}
                {m.verified
                  ? "WhatsApp terverifikasi"
                  : "WhatsApp belum diverifikasi"}
              </p>
              <small>ID {m.id}</small>
              <div className="actions">
                {m.role === "member" && (
                  <button
                    onClick={() => {
                      if (confirm("Ubah akses akun ini?"))
                        act(m.suspended ? "restore" : "suspend", {
                          target: m.id,
                        });
                    }}
                  >
                    {m.suspended ? "Pulihkan" : "Tangguhkan"}
                  </button>
                )}
                {owner && m.role !== "owner" && !m.suspended && (
                  <button
                    onClick={() => {
                      if (confirm("Ubah hak pengelolaan akun ini?"))
                        act(m.role === "admin" ? "member" : "admin", {
                          target: m.id,
                        });
                    }}
                  >
                    {m.role === "admin" ? "Cabut admin" : "Jadikan admin"}
                  </button>
                )}
              </div>
            </section>
          ))}
      {tab === "Promosi" &&
        (ads.length ? (
          [...ads]
            .sort((a, b) => Number(needsReview(b)) - Number(needsReview(a)))
            .map((ad) => (
              <AdminPromo db={db} ad={ad} send={sendPromo} key={ad.id} />
            ))
        ) : (
          <p>Belum ada pengajuan.</p>
        ))}
      {tab === "Pengaturan" && owner && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            act("settings", Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          <label>
            Nama platform
            <input
              name="brand"
              required
              minLength={2}
              maxLength={30}
              defaultValue={config.brand}
            />
          </label>
          <label>
            Harga banner per hari
            <input
              name="rate"
              type="number"
              min={1}
              max={10000000}
              defaultValue={config.rate}
            />
          </label>
          <label>
            WhatsApp admin untuk verifikasi
            <input
              type="tel"
              name="promo_phone"
              defaultValue={config.promo_phone || ""}
              placeholder="08…"
            />
            <small>
              Gunakan nomor khusus layanan. Anggota akan mengirim kode
              verifikasi ke sini. Perubahan nomor membatalkan kode yang belum
              digunakan.
            </small>
          </label>
          <h3>Transfer bank untuk banner</h3>
          <p>
            Isi ketiga kolom untuk mengaktifkan pengajuan. Perubahan berlaku
            untuk tagihan baru. Cocokkan pembayaran melalui mutasi bank.
          </p>
          <label>
            Nama bank
            <input
              name="bank"
              minLength={2}
              maxLength={40}
              defaultValue={config.bank || ""}
            />
          </label>
          <label>
            Nomor rekening
            <input
              name="account_no"
              inputMode="numeric"
              pattern="[0-9]{6,24}"
              maxLength={24}
              defaultValue={config.account_no || ""}
            />
          </label>
          <label>
            Nama pemilik rekening
            <input
              name="beneficiary"
              minLength={2}
              maxLength={80}
              defaultValue={config.beneficiary || ""}
            />
          </label>
          <label>
            Biaya jasa desain (Rp)
            <input
              name="design_rate"
              min={0}
              max={10000000}
              type="number"
              defaultValue={config.design_rate}
              required
            />
          </label>
          <label>
            Biaya tambahan Instagram (Rp)
            <input
              name="ig_rate"
              min={0}
              max={10000000}
              type="number"
              defaultValue={config.ig_rate}
              required
            />
            <small>
              Isi 0 untuk menonaktifkan paket Instagram. Admin memublikasikan
              secara manual.
            </small>
          </label>
          <button>Simpan</button>
        </form>
      )}
    </>
  );
}
