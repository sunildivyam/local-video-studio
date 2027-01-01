import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { StudioNav } from "@/components/studio-nav";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Local Video Studio — Automated Render & YouTube Queue",
  description:
    "Local-first, zero-database Remotion rendering studio and automated YouTube scheduling pipeline driven by JSON manifests.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${notoDevanagari.variable} dark`}
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <div className="min-h-screen flex flex-col">
          <StudioNav />
          <main className="flex-1 mx-auto w-full max-w-[1440px] px-5 sm:px-8 py-6 sm:py-8">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
