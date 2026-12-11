import type { Metadata, Viewport } from "next";
import { Caveat, Geist_Mono, Inter } from "next/font/google";
import { ThemeScript } from "@/components/ThemeScript";
import "./globals.css";
import { Tracker } from "@/components/analytics/Tracker";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Handwritten margin notes
// Only used further down the page, so it isn't preloaded ahead of the hero
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["500"], preload: false });


export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Portfolio",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} ${geistMono.variable} ${caveat.variable} antialiased`}
    >
      <body className="min-h-dvh">
        <ThemeScript />
        {children}
        <Tracker />
      </body>
    </html>
  );
}
