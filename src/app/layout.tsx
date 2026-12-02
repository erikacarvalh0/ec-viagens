import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "@/design-system/styles.css";
import "./globals.scss";

const inter = Inter({
  subsets: ["latin"],
  variable: "--ec-font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "vamos juntas",
  description: "Organize encontros, viagens e memórias.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
