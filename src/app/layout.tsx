import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

// La letra de Kinora.
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  title: "Agenda",
  description: "Tu agenda: hablale, organizate y mirá todo junto.",
  applicationName: "Agenda",
  appleWebApp: { capable: true, title: "Agenda", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icono-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbfbfd",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={outfit.variable}>
      <body>{children}</body>
    </html>
  );
}
