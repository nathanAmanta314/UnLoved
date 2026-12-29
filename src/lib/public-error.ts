// The RPC raises explicit user-facing validation messages with PostgreSQL P0001.
export function publicError(error: { code?: string; message: string }) {
  if (error.code === "P0001") return error.message;
  if (error.code === "42501" || error.code === "PGRST301")
    return "Sesi tidak berlaku. Silakan masuk kembali.";
  if (error.code === "23505")
    return "Data sudah tercatat. Muat ulang untuk memeriksa statusnya.";
  if (/^(22|23)/.test(error.code || ""))
    return "Periksa kelengkapan dan format isian.";
  return "Layanan sedang tidak dapat dihubungi. Periksa koneksi lalu coba lagi.";
}
