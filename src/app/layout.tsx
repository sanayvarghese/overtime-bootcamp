import type { Metadata, Viewport } from "next";
import { Manrope, Sora } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
  display: "swap",
});

export const metadata: Metadata = {
  title: "OVERTIME 2026 | Articon AI Bootcamp",
  description:
    "Event management platform for OVERTIME 2026 — Articon, RSET Kochi.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#fbfaff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${manrope.variable} ${sora.variable}`}
    >
      <body className="min-h-screen bg-[#fbfaff] text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
