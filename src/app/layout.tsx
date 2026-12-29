import "./globals.css";
import "./storefront.css";
import "./catalog.css";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
export const metadata: Metadata = {
  ...(siteUrl && { metadataBase: new URL(siteUrl) }),
  openGraph: { locale: "id_ID", type: "website", siteName: "UnLoved" },
  title: "UnLoved · Jual Beli Barang Bekas di Banyumas",
  description:
    "Cari barang bekas berdasarkan kecamatan, pasang iklan, dan hubungi penjual di Banyumas lewat WhatsApp.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={GeistSans.className}>
      <body>{children}</body>
    </html>
  );
}
