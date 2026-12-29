import { Code } from "./flow";
import { useState } from "react";
import { type Market, type Post, date, rupiah } from "@/lib/market";

type Act = (
  op: string,
  payload: Record<string, unknown>,
  target?: string,
  success?: string,
) => Promise<void>;
type Sale = Market["sales"][number];
export function SaleControls({
  p,
  db,
  status,
  act,
  now,
}: {
  p: Post;
  db: Market;
  status: string;
  act: Act;
  now: number;
}) {
  const [copy, setCopy] = useState("");
  const [externalId, external] = useState<string | null>(null);
  const sold = db.sales.filter((s) => s.post === p.id);
  const leads = db.contacts.filter((c) => c.post === p.id);
  const blocked = (buyer: string) =>
    db.relations.some((r) => r.kind === "block" && r.target === buyer);
  const member = (buyer: string) => db.members.find((m) => m.id === buyer);
  const label = (buyer: string) => member(buyer)?.name || "Anggota";
  const form = (sale?: Sale) => (
    <details key={sale?.invite || String(p.revision)}>
      <summary>{sale ? "Koreksi undangan" : "Tandai terjual"}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const quantity = Number(data.get("quantity") || 1);
          const outside = data.get("channel") === "outside";
          void act(
            sale ? "correct" : "sold",
            {
              id: p.id,
              sale: sale?.id,
              previous_invite: sale?.invite,
              revision: p.revision,
              quantity,
              external: outside,
              code: outside ? null : String(data.get("code")).trim(),
            },
            "milik",
            sale
              ? "Undangan lama sudah dicabut."
              : quantity === p.stock
                ? "Stok habis. Iklan keluar dari katalog."
                : "Penjualan dicatat. Sisa stok " +
                  (p.stock - quantity) +
                  " unit.",
          );
        }}
      >
        <label>
          Asal pembeli
          <select
            name="channel"
            value={externalId === (sale?.id || "new") ? "outside" : "inside"}
            onChange={(e) =>
              external(e.target.value === "outside" ? sale?.id || "new" : null)
            }
          >
            <option value="inside">Chat dari UnLoved</option>
            <option value="outside">Terjual di luar situs</option>
          </select>
        </label>
        {externalId !== (sale?.id || "new") ? (
          <>
            <label>
              Kode kontak dari WhatsApp
              <input
                name="code"
                placeholder="8 karakter"
                pattern="[a-fA-F0-9]{8}"
                required
                maxLength={8}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <small>
              Salin kode kontak dari pesan pembeli untuk iklan ini. Jika
              pesannya diubah, minta pembeli membuka Transaksi. Satu kode untuk
              semua unit dalam satu pembelian.
            </small>
          </>
        ) : (
          <small>
            Stok akan diperbarui tanpa mengundang akun untuk memberi ulasan.
          </small>
        )}
        {!sale && (
          <label>
            Jumlah terjual (tersedia {p.stock})
            <input
              name="quantity"
              type="number"
              min={1}
              max={p.stock}
              defaultValue={1}
              required
            />
          </label>
        )}
        <label className="check">
          <input type="checkbox" required />
          {sale
            ? "Cabut undangan sebelumnya"
            : "Pembeli sudah menerima barang dan saya sudah menerima uang."}
        </label>
        <button className="primary">Konfirmasi</button>
      </form>
    </details>
  );
  return (
    <>
      {leads.length > 0 && (
        <details>
          <summary>Kontak masuk ({leads.length})</summary>
          {leads.map((c) => (
            <div className="note" key={c.buyer}>
              <a href={"#toko/" + c.buyer}>{label(c.buyer)}</a>
              <div className="actions">
                <button onClick={() => act("block", { target: c.buyer })}>
                  {blocked(c.buyer) ? "Buka blokir" : "Blokir di UnLoved"}
                </button>
                <small>
                  Untuk menghentikan pesan di WhatsApp, blokir juga melalui
                  WhatsApp.
                </small>
              </div>
              <details>
                <summary>Laporkan kontak</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(
                      "report",
                      {
                        id: p.id,
                        target: c.buyer,
                        reason:
                          "Kontak pembeli · " +
                          new FormData(e.currentTarget).get("reason"),
                      },
                      "aktivitas/laporan",
                      "Laporan dikirim untuk ditinjau admin.",
                    );
                  }}
                >
                  <label>
                    Jelaskan kejadian
                    <textarea
                      name="reason"
                      required
                      minLength={5}
                      maxLength={550}
                    />
                  </label>
                  <button>Kirim laporan</button>
                </form>
              </details>
            </div>
          ))}
        </details>
      )}
      {p.kind === "jual" && ["active", "reserved"].includes(status) && form()}
      {sold.map((s) => {
        const until = Date.parse(s.created) + 604800000;
        const expired = now >= until;
        const link = () => location.origin + "/#ulasan/" + s.invite;
        return (
          <div className="note" key={s.id}>
            <strong>
              {s.snapshot.title} · {s.quantity} unit
            </strong>
            <p>
              {s.buyer ? label(s.buyer) : "Terjual di luar situs"} ·{" "}
              {rupiah(s.snapshot.price)} per unit
            </p>
            {s.reference && <Code label="Transaksi" value={s.reference} />}
            {s.buyer && (
              <p>
                {s.stars
                  ? "Diulas " + s.stars + "/5"
                  : s.answer === "confirmed"
                    ? "Dikonfirmasi"
                    : s.answer === "denied"
                      ? "Disangkal"
                      : expired
                        ? "Undangan kedaluwarsa"
                        : "Menunggu konfirmasi"}
              </p>
            )}
            {s.buyer && !s.stars && s.answer !== "denied" && !expired && (
              <>
                <small>
                  Undangan berlaku hingga {date(new Date(until).toISOString())}
                </small>
                <div className="actions">
                  <button
                    onClick={async () => {
                      const draft =
                        "Transaksi " +
                        s.reference +
                        ". Terima kasih sudah membeli " +
                        s.snapshot.title +
                        " (" +
                        s.quantity +
                        " unit). Silakan konfirmasi penerimaan dan beri ulasan di " +
                        link();
                      try {
                        await navigator.clipboard.writeText(draft);
                        setCopy(s.invite);
                      } catch {
                        prompt("Salin pesan untuk pembeli", draft);
                      }
                    }}
                  >
                    {copy === s.invite
                      ? "Pesan disalin"
                      : "Salin undangan ulasan"}
                  </button>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href={
                      "https://wa.me/?text=" +
                      encodeURIComponent(
                        "Transaksi " +
                          s.reference +
                          ". Terima kasih sudah membeli " +
                          s.snapshot.title +
                          ". Silakan konfirmasi dan beri ulasan di " +
                          link(),
                      )
                    }
                  >
                    Bagikan lewat WhatsApp
                  </a>
                </div>
              </>
            )}
            {s.buyer && !s.answer && form(s)}
          </div>
        );
      })}
    </>
  );
}
