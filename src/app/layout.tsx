import type { Metadata, Viewport } from "next";
import { Pixelify_Sans, Silkscreen, VT323 } from "next/font/google";
import "./globals.css";

// logo / labels + numbers / body text
const logo = Pixelify_Sans({ subsets: ["latin"], weight: ["700"], variable: "--font-logo", display: "swap" });
const label = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-label", display: "swap" });
const body = VT323({ subsets: ["latin"], weight: ["400"], variable: "--font-pixel", display: "swap" });

export const metadata: Metadata = {
  title: "Nidion",
  description: "7 questions about Nidhi. The rarer the answer, the deeper you sink.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4f417f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${logo.variable} ${label.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
