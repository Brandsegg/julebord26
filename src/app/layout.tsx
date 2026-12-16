import type { Metadata, Viewport } from "next";
import { Bowlby_One, Rubik } from "next/font/google";
import { SoundUnlocker } from "@/components/SoundUnlocker";
import "./globals.css";

const bowlby = Bowlby_One({ weight: "400", subsets: ["latin"], variable: "--font-bowlby", display: "swap" });
const rubik = Rubik({ subsets: ["latin"], variable: "--font-rubik", display: "swap" });

export const metadata: Metadata = {
  title: "Christmas Party 2026",
  description: "Secret Santa roulette and the great aquavit tasting.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0d090b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bowlby.variable} ${rubik.variable}`}>
      <body className="antialiased">
        <SoundUnlocker />
        {children}
      </body>
    </html>
  );
}
