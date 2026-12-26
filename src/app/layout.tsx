import "./globals.css";
import "./storefront.css";
import { GeistSans } from "geist/font/sans";
export const metadata = {
  title: "UnLoved • Preloved Banyumas",
  description: "Cari dan jual barang pribadi di sekitar Banyumas.",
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
