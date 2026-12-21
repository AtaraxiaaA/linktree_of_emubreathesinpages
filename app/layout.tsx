import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Onest } from "next/font/google";
import "./globals.css";

const display = Bagel_Fat_One({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Onest({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = { title: "Links" };
export const viewport: Viewport = { themeColor: "#2b1a12" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
