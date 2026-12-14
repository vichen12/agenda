import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Agenda",
    short_name: "Agenda",
    description: "Tu agenda: hablale, organizate y mirá todo junto.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    categories: ["productivity"],
    background_color: "#fbfbfd",
    theme_color: "#fbfbfd",
    lang: "es-AR",
    icons: [
      { src: "/icons/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hablar con Claude", url: "/asistente?hablar=1", icons: [{ src: "/icons/icono-192.png", sizes: "192x192" }] },
      { name: "Organizar", url: "/organizar", icons: [{ src: "/icons/icono-192.png", sizes: "192x192" }] },
    ],
  };
}
