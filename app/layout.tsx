import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LangProvider } from "@/components/LangProvider";

export const metadata: Metadata = {
  title: { default: "Not So Rare — rare disease trials, medicines and community", template: "%s · Not So Rare" },
  description: "Ensaios clínicos, medicamentos, centros de referência e comunidade para doenças raras · Ensayos clínicos, medicamentos y comunidad para enfermedades raras · Rare disease trials, medicines and community.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2b2870" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Fraunces:opsz,wght@9..144,600&display=swap" rel="stylesheet" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
      </head>
      <body><LangProvider>{children}</LangProvider></body>
    </html>
  );
}
