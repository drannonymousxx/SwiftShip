import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import type { ReactNode } from "react";

import "./globals.css";
import "./tower.css";
import "./reference-layout.css";

export const metadata: Metadata = {
  title: "SwiftShip Control Tower",
  description: "Logistics revenue assurance and operational intelligence.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
