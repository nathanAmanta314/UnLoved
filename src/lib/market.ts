import { publicError } from "./public-error";
export async function browserClient() {
  const { createClient } = await import("./supabase/client");
  return createClient();
}
export type Member = {
  id: string;
  name: string;
  role: string;
  phone: string;
  verified_at?: string | null;
  verified?: boolean;
  avatar: string;
  area: string;
  suspended: boolean;
  approved: boolean;
  followers: number;
};
export type Post = {
  id: string;
  contactable?: boolean;
  seller: string;
  kind: string;
  title: string;
  description: string;
  price: number;
  category: string;
  area: string;
  photos: string[];
  quality: string;
  negotiable: boolean;
  status: string;
  display: string;
  revision: number;
  feedback: string;
  expires: string;
  reserved: string | null;
  bumped: string;
  inquiries: number;
  stock: number;
};
export type Sale = {
  reference: string | null;
  id: string;
  seller: string;
  quantity: number;
  snapshot: Pick<Post, "title" | "price" | "quality" | "category" | "area"> & {
    photo: string | null;
  };
  post: string;
  buyer: string;
  invite: string;
  answer: string;
  stars: number;
  review: string;
  reviewed_at: string | null;
  created: string;
};
export type Market = {
  challenge?: { token: string; expires: string; destination: string } | null;
  notices: {
    id: string;
    title: string;
    route: string;
    created: string;
    seen: boolean;
  }[];
  favorites: string[];
  stats: { sellers: number; confirmed: number } | null;
  me: Member | null;
  members: Member[];
  posts: Post[];
  contacts: {
    post: string;
    buyer: string;
    code?: string;
    valid_until: string;
  }[];
  sales: Sale[];
  relations: { target: string; kind: string }[];
  ads: {
    id: string;
    post: string;
    state: string;
    total: number;
    days: number;
    ends: string;
    design: boolean;
    image: string | null;
    instagram: boolean;
    ig_link: string | null;
    note: string | null;
    paid_at: string;
    bank?: string;
    account_no?: string;
    beneficiary?: string;
    due_at?: string;
    claimed_at?: string;
    reviewed_at?: string;
  }[];
  flags: {
    ticket: string;
    sale_reference: string | null;
    id: string;
    reporter: string;
    subject: string | null;
    post: string;
    reason: string;
    decision: string | null;
    created: string;
    resolved_at: string | null;
    resolution: string | null;
    moderator: string | null;
  }[];
  config: {
    brand: string;
    rate: number;
    design_rate: number;
    ig_rate: number;
    promo_phone?: string;
    bank?: string;
    account_no?: string;
    beneficiary?: string;
    verification_ready?: boolean;
    payment_ready?: boolean;
  };
};
export const api = async <T = unknown>(
  op: string,
  data: Record<string, unknown> = {},
) => {
  const { data: answer, error } = await (
    await browserClient()
  ).rpc("unloved_v2", {
    op,
    data,
  });
  if (error) throw Error(publicError(error));
  if (answer?.error) throw Error(answer.error);
  return answer as T;
};
export const rupiah = (v: number) => "Rp" + v.toLocaleString("id-ID");
export const date = (d: string) =>
  new Date(d).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
export const photo = (key?: string) =>
  !key
    ? "/mascot/search.png"
    : key.startsWith("https://images.unsplash.com/photo-")
      ? "/sample-" + key.split("photo-")[1].split("?")[0] + ".jpg"
      : process.env.NEXT_PUBLIC_SUPABASE_URL +
        "/storage/v1/object/public/unloved-v2/" +
        key;
export const cats = [
  "Elektronik",
  "Fashion",
  "Furnitur",
  "Rumah Tangga",
  "Buku",
  "Hobi",
  "Olahraga",
  "Otomotif",
  "Gaming",
  "Lainnya",
];
export const quality = [
  "Baru",
  "Seperti Baru",
  "Sangat Baik",
  "Layak Pakai",
  "Perlu Diperbaiki",
];
export const statuses: Record<string, string> = {
  active: "Tersedia",
  expired: "Kedaluwarsa",
  reserved: "Dipesan",
  sold: "Terjual",
  pending: "Menunggu",
  hidden: "Disembunyikan",
  revision: "Perlu revisi",
  archived: "Diarsipkan",
};
// Preserve a successful upload while the seller fixes form errors or retries a batch.
const uploaded = new WeakMap<File, { owner: string; key: string }>();
async function webp(file: File) {
  if (
    !file.size ||
    file.size > 12_000_000 ||
    !/^image\/(webp|png|jpeg)$/.test(file.type)
  )
    throw Error("Gunakan JPG, PNG, atau WebP hingga 12 MB per foto.");
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const prefix = String.fromCharCode(...header);
  const signature =
    (file.type === "image/png" && prefix.startsWith("\x89PNG\r\n\x1a\n")) ||
    (file.type === "image/jpeg" && prefix.startsWith("\xff\xd8\xff")) ||
    (file.type === "image/webp" &&
      prefix.startsWith("RIFF") &&
      prefix.slice(8) === "WEBP");
  if (!signature) throw Error("Isi berkas tidak sesuai dengan format foto.");
  const img = await createImageBitmap(file).catch(() => {
    throw Error("Foto tidak dapat dibaca. Pilih gambar lain.");
  });
  const canvas = document.createElement("canvas");
  try {
    if (
      img.width * img.height > 48000000 ||
      Math.max(img.width, img.height) > 12000
    )
      throw Error(
        "Resolusi terlalu tinggi. Pilih foto hingga 48 megapiksel dengan sisi maksimal 12.000 piksel.",
      );
    const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Browser tidak dapat memproses foto.");
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
  } finally {
    img.close();
  }
  for (const quality of [0.82, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/webp", quality),
    );
    if (blob?.type === "image/webp" && blob.size > 0 && blob.size <= 1048576)
      return blob;
  }
  throw Error("Foto terlalu besar setelah kompresi. Pilih foto lain.");
}
export async function uploadFiles(id: string, files: File[]) {
  if (files.length < 1 || files.length > 6)
    throw Error("Pilih maksimal enam gambar.");
  const prepared: { file: File; blob: Blob }[] = [];
  const signatures = new Set<string>();
  for (const file of files) {
    const blob = await webp(file);
    const digest = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
      ),
    ).join(".");
    if (signatures.has(digest))
      throw Error("Ada dua foto yang sama. Pilih foto berbeda.");
    signatures.add(digest);
    prepared.push({ file, blob });
  }
  const keys: string[] = [];
  for (const { file, blob } of prepared) {
    const existing = uploaded.get(file);
    if (existing?.owner === id) {
      keys.push(existing.key);
      continue;
    }
    const key = id + "/" + crypto.randomUUID() + ".webp";
    const { error } = await (await browserClient()).storage
      .from("unloved-v2")
      .upload(key, blob, { contentType: "image/webp" });
    if (error)
      throw Error(
        "Unggahan gagal. Periksa verifikasi akun, koneksi, dan batas 36 foto per 24 jam.",
      );
    uploaded.set(file, { owner: id, key });
    keys.push(key);
  }
  return keys;
}
