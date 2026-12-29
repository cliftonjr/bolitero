import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bolitero — Cuaderno de Banca",
  description:
    "Plataforma SaaS B2B para registro y control operativo de sorteos y jugadas sin custodia de fondos ni liquidación automática.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#0F5132",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#F6F4EF] text-[#1C1B18] antialiased">
        {children}
      </body>
    </html>
  );
}
