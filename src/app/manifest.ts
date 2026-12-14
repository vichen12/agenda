import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Agenda",
    short_name: "Agenda",
    description: "Tu agenda: hablale, organizate y mirá todo junto.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#faf8f5",
    lang: "es-AR",
    icons: [
      { src: "/icons/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Dictar", url: "/?voz=1", icons: [{ src: "/icons/icono-192.png", sizes: "192x192" }] },
      { name: "Organizar", url: "/organizar" },
    ],
  };
}
