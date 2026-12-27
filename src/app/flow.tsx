import { useState } from "react";
import { Check, Copy, Flag, ArrowUpRight } from "lucide-react";
import type { Member, Market, Post } from "@/lib/market";

export function Code({ label, value }: { label: string; value: string }) {
  const [copied, set] = useState(false);
  if (!value) return null;
  return (
    <div className="reference">
      <small>{label}</small>
      <code>{value}</code>
      <button
        type="button"
        aria-label={"Salin " + label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set(true);
            setTimeout(() => set(false), 1800);
          } catch {
            prompt("Salin " + label, value);
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Disalin" : "Salin"}
      </button>
    </div>
  );
}

export function ReportForm({
  id,
  myId,
  flags,
  act,
}: {
  id: string;
  myId: string;
  flags: Market["flags"];
  act: (
    op: string,
    data: Record<string, unknown>,
    target?: string,
    success?: string,
  ) => void;
}) {
  const open = flags.find(
    (f) => f.post === id && f.reporter === myId && !f.decision,
  );
  if (open)
    return (
      <p>
        <a href="#aktivitas/laporan">
          Laporan {open.ticket} sedang ditinjau <ArrowUpRight />
        </a>
      </p>
    );
  return (
    <details className="report-form">
      <summary>
        <Flag /> Laporkan masalah
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const reason = String(d.get("reason")).trim();
          if (reason.length < 5) {
            const field = e.currentTarget.elements.namedItem(
              "reason",
            ) as HTMLTextAreaElement;
            field.setCustomValidity(
              "Jelaskan masalah dalam minimal 5 karakter.",
            );
            field.reportValidity();
            return;
          }
          act(
            "report",
            { id, reason: d.get("object") + " · " + reason },
            "aktivitas/laporan",
            "Laporan diterima. Simpan nomor laporan untuk memantau hasilnya.",
          );
        }}
      >
        <label>
          Masalah yang dilaporkan
          <select name="object">
            {[
              "Barang tidak sesuai",
              "Dugaan penipuan",
              "Spam atau iklan ganda",
              "Akun penjual",
              "Nomor WhatsApp",
              "Ulasan",
              "Lainnya",
            ].map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Kronologi
          <textarea
            name="reason"
            required
            minLength={5}
            maxLength={540}
            onInput={(e) => e.currentTarget.setCustomValidity("")}
            placeholder="Apa yang terjadi dan kapan?"
          />
        </label>
        <small>
          Admin akan memeriksa iklan dan riwayat di UnLoved. Simpan bukti chat
          Anda. Jangan tulis kata sandi, OTP, atau data perbankan.
        </small>
        <button className="primary">Kirim laporan</button>
      </form>
    </details>
  );
}

export function AccountStatus({ me, mine }: { me: Member; mine: Post[] }) {
  const complete = !!(me.phone && me.area && me.verified_at);
  const approval = me.approved
    ? "Pengajuan disetujui"
    : mine.some((p) => p.status === "revision")
      ? "Perlu revisi"
      : mine.some((p) => p.status === "pending")
        ? "Menunggu admin"
        : "Iklan pertama ditinjau admin";
  return (
    <div className="account-status">
      <div>
        <small>Akun</small>
        <span>
          <Check /> Sudah masuk
        </span>
      </div>
      <div>
        <small>Profil transaksi</small>
        <span>
          {complete ? "WhatsApp terverifikasi" : "Verifikasi di bawah"}
        </span>
      </div>
      <a href="#milik">
        <small>
          Penjual <ArrowUpRight />
        </small>
        <span>{approval}</span>
      </a>
    </div>
  );
}
