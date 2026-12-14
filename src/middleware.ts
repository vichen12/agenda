// Refresca la sesión de Supabase y manda al login a quien no la tiene.
// Las rutas de API que entran por token propio (Claude, widget, avisos) quedan afuera.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { clavePublica, supabaseUrl, usuarioPermitido } from "@/lib/env";

const PUBLICAS = ["/login", "/auth", "/api/mcp", "/api/widget", "/api/calendario", "/api/cron", "/.well-known", "/api/assetlinks", "/descargas", "/manifest.webmanifest", "/sw.js"];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(supabaseUrl(), clavePublica(), {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of lista) res.cookies.set(name, value, options);
      },
    },
  });
  // getClaims verifica el JWT con la clave pública del proyecto (sin ir al servidor de Supabase en
  // cada pedido); si hace falta, renueva la sesión.
  const { data } = await sb.auth.getClaims();
  const usuario = data?.claims ? { email: data.claims.email as string | undefined } : null;
  const ruta = req.nextUrl.pathname;
  if (usuario && !usuarioPermitido(usuario.email)) {
    await sb.auth.signOut();
    if (ruta.startsWith("/api/")) return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "?sin-acceso=1";
    const r = NextResponse.redirect(url);
    for (const c of res.cookies.getAll()) r.cookies.set(c);
    return r;
  }
  if (!usuario && !PUBLICAS.some((p) => ruta.startsWith(p))) {
    if (ruta.startsWith("/api/")) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|.*\\.(?:png|svg|ico|webp)$).*)"],
};
