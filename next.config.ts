import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // web-push usa módulos de Node: que no los empaquete.
  serverExternalPackages: ["web-push"],
  experimental: {
    // Volver a una sección ya vista es instantáneo: el navegador reusa lo que trajo hace menos de
    // 2 minutos. Lo que cargás o cambiás refresca todo igual (las acciones revalidan).
    staleTimes: { dynamic: 120, static: 300 },
  },
  async rewrites() {
    // Por si el servidor no entrega carpetas que empiezan con punto.
    return { beforeFiles: [{ source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" }] };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
        ],
      },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
